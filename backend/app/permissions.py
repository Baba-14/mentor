"""Who is calling, and what they may do.

The backend connects to Postgres as an admin role, so database access rules (RLS)
do NOT apply here. Every endpoint must check permissions with these helpers.
The rules mirror the table in API_CONTRACT.md.
"""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, HTTPException
from sqlalchemy import text
from sqlalchemy.engine import Connection

from .db import get_conn
from .identity import AuthError, verify_token


@dataclass(frozen=True)
class Caller:
    id: str  # profile id
    user_id: str
    name: str
    email: str
    role: str  # lead | mentor | mentee
    programme_id: str | None


def get_user_id(authorization: Annotated[str | None, Header()] = None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in first")
    try:
        return verify_token(authorization.split(" ", 1)[1])
    except AuthError as e:
        raise HTTPException(401, str(e)) from e


def current_caller(
    user_id: Annotated[str, Depends(get_user_id)],
    conn: Annotated[Connection, Depends(get_conn)],
) -> Caller:
    row = conn.execute(
        text("select id, user_id, name, email, role, programme_id from profiles where user_id = :u"),
        {"u": user_id},
    ).mappings().first()
    if not row:
        raise HTTPException(403, "This account isn’t part of the programme")
    return Caller(**{k: (str(v) if v is not None and k in ("id", "user_id", "programme_id") else v)
                     for k, v in row.items()})


def require_lead(caller: Annotated[Caller, Depends(current_caller)]) -> Caller:
    if caller.role != "lead":
        raise HTTPException(403, "Only the programme lead can do this")
    return caller
