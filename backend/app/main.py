"""MentorFlow API — server-side jobs the browser can't do safely.

Run locally:  uv run uvicorn app.main:app --reload --port 8001
Docs:         http://localhost:8001/docs
"""

import logging
from typing import Annotated
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.engine import Connection

from . import mailer
from .config import get_settings
from .db import get_conn
from .identity import InviteError, create_invite_link
from .permissions import Caller, current_caller, require_lead

log = logging.getLogger(__name__)

app = FastAPI(title="MentorFlow API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_list,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
    # Lets the hosted site (https://…vercel.app) call this API while it runs on localhost.
    allow_private_network=True,
)


@app.get("/health")
def health(conn: Annotated[Connection, Depends(get_conn)]):
    conn.execute(text("select 1"))
    return {"ok": True, "email": mailer.enabled()}


@app.get("/me")
def me(caller: Annotated[Caller, Depends(current_caller)]):
    return {"id": caller.id, "name": caller.name, "email": caller.email, "role": caller.role}


class InviteIn(BaseModel):
    profile_id: UUID


class InviteOut(BaseModel):
    email: str
    sent: bool
    new_login: bool
    link: str | None = None  # returned only when no email was sent, so the lead can share it
    email_error: str | None = None


@app.post("/invite", response_model=InviteOut)
def invite(
    body: InviteIn,
    lead: Annotated[Caller, Depends(require_lead)],
    conn: Annotated[Connection, Depends(get_conn)],
):
    person = conn.execute(
        text("select id, name, email, role from profiles where id = :id and programme_id = :p"),
        {"id": str(body.profile_id), "p": lead.programme_id},
    ).mappings().first()
    if not person:
        raise HTTPException(404, "That person isn’t in your programme")
    if person["role"] == "lead":
        raise HTTPException(400, "Use “Forgot password?” to reset your own password")

    s = get_settings()
    try:
        link, new_login = create_invite_link(person["email"], s.app_url)
    except InviteError as e:
        raise HTTPException(502, str(e)) from e

    programme = conn.execute(text("select name from programmes where id = :p"), {"p": lead.programme_id}).scalar()
    role = "mentor" if person["role"] == "mentor" else "mentee"
    message = mailer.Email(
        to=person["email"],
        subject=f"You’re invited to {programme}",
        text=(f"Hi {person['name'].split()[0]},\n"
              f"{lead.name} has added you as a {role} in {programme} on MentorFlow.\n"
              "Use the button below to choose your password. The link works once; "
              f"if it has expired, ask {lead.name.split()[0]} to send a new one."),
        link=link,
        link_label="Set your password",
    )
    try:
        sent, error = mailer.send(message), None
    except Exception as e:  # bad SMTP password, provider down… still give the lead the link
        log.warning("Invite email to %s failed: %s", person["email"], e)
        sent, error = False, "The email couldn’t be sent. Check the email settings in backend/.env."
    return InviteOut(email=person["email"], sent=sent, new_login=new_login,
                     link=None if sent else link, email_error=error)
