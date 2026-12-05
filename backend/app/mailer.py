"""Email adapter. Swap providers here only.

Order: SMTP (SMTP_HOST set, e.g. Gmail with an App Password) → Resend
(RESEND_API_KEY set) → not configured, in which case nothing is sent and the
caller shows or prints the message instead.
"""

import smtplib
from dataclasses import dataclass
from email.message import EmailMessage
from html import escape

import httpx

from .config import get_settings


@dataclass
class Email:
    to: str
    subject: str
    text: str
    link: str | None = None
    link_label: str = "Open MentorFlow"


def enabled() -> bool:
    s = get_settings()
    return bool((s.smtp_host and s.smtp_user and s.smtp_password) or s.resend_api_key)


def _plain(msg: Email) -> str:
    return msg.text + (f"\n\n{msg.link_label}: {msg.link}" if msg.link else "")


def _html(msg: Email) -> str:
    body = "".join(f"<p>{escape(line)}</p>" for line in msg.text.split("\n") if line.strip())
    if msg.link:
        body += (f'<p><a href="{escape(msg.link)}" style="display:inline-block;padding:10px 18px;'
                 f'background:#1f4d3a;color:#fff;border-radius:999px;text-decoration:none">'
                 f"{escape(msg.link_label)}</a></p>")
    return f'<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">{body}</div>'


def _send_smtp(msg: Email) -> None:
    s = get_settings()
    m = EmailMessage()
    m["From"], m["To"], m["Subject"] = s.sender, msg.to, msg.subject
    m.set_content(_plain(msg))
    m.add_alternative(_html(msg), subtype="html")
    if s.smtp_port == 465:
        with smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=20) as smtp:
            smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(m)
    else:
        with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20) as smtp:
            smtp.starttls()
            smtp.login(s.smtp_user, s.smtp_password)
            smtp.send_message(m)


def _send_resend(msg: Email) -> None:
    s = get_settings()
    r = httpx.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {s.resend_api_key}"},
        json={"from": s.sender, "to": [msg.to], "subject": msg.subject, "text": _plain(msg), "html": _html(msg)},
        timeout=15,
    )
    r.raise_for_status()


def send(msg: Email) -> bool:
    """Send one email. Returns True if sent, False if email isn't configured."""
    s = get_settings()
    if s.smtp_host and s.smtp_user and s.smtp_password:
        _send_smtp(msg)
        return True
    if s.resend_api_key:
        _send_resend(msg)
        return True
    return False
