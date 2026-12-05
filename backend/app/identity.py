"""Identity provider adapter: the ONLY module that knows logins come from Supabase Auth.

To switch providers later, reimplement these two functions:
  - verify_token(token)         -> user id (str) of the signed-in person
  - create_invite_link(email)   -> a link that lets the person set a password
"""

import logging
from functools import lru_cache

import httpx
import jwt

from .config import get_settings

log = logging.getLogger(__name__)


class AuthError(Exception):
    pass


class InviteError(Exception):
    pass


@lru_cache
def _jwks_client() -> jwt.PyJWKClient:
    url = f"{get_settings().supabase_url}/auth/v1/.well-known/jwks.json"
    return jwt.PyJWKClient(url, cache_keys=True, lifespan=3600)


def verify_token(token: str) -> str:
    """Verify a Supabase access token (standard ES256/RS256 JWT) and return its user id."""
    try:
        key = _jwks_client().get_signing_key_from_jwt(token).key
        claims = jwt.decode(
            token,
            key,
            algorithms=["ES256", "RS256"],
            audience="authenticated",
            issuer=f"{get_settings().supabase_url}/auth/v1",
        )
    except jwt.PyJWTError as e:
        log.info("Rejected token: %s", e)
        raise AuthError("Invalid or expired sign-in. Sign in again.") from e
    sub = claims.get("sub")
    if not sub:
        raise AuthError("Sign-in token has no user")
    return sub


def _admin_headers() -> dict[str, str]:
    key = get_settings().supabase_secret_key
    if not key:
        raise InviteError("SUPABASE_SECRET_KEY is not set in backend/.env")
    headers = {"apikey": key, "Content-Type": "application/json"}
    if key.startswith("eyJ"):  # legacy service_role JWT
        headers["Authorization"] = f"Bearer {key}"
    return headers


def create_invite_link(email: str, redirect_to: str) -> tuple[str, bool]:
    """Create the login (if needed) and return (set-password link, is_new_login).

    New person → 'invite' link. Login already exists → 'recovery' link, which
    lets them set a new password the same way.
    """
    s = get_settings()
    url = f"{s.supabase_url}/auth/v1/admin/generate_link"
    with httpx.Client(timeout=15) as client:
        for link_type in ("invite", "recovery"):
            r = client.post(url, headers=_admin_headers(),
                            json={"type": link_type, "email": email, "redirect_to": redirect_to})
            if r.status_code < 300:
                data = r.json()
                link = data.get("action_link") or data.get("properties", {}).get("action_link")
                if not link:
                    raise InviteError("Supabase did not return a link")
                return link, link_type == "invite"
            already = "already" in r.text.lower() or r.status_code == 422
            if link_type == "invite" and already:
                continue
            raise InviteError(f"Supabase refused the invite ({r.status_code}): {r.text[:200]}")
    raise InviteError("Could not create a link")
