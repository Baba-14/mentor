import time
import uuid

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from sqlalchemy import text

import app.identity as identity
import app.main
from conftest import bearer


def test_health(client, db):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["ok"] is True


def test_me_requires_sign_in(client, seed):
    assert client.get("/me").status_code == 401


def test_me_rejects_login_without_profile(client, seed):
    assert client.get("/me", headers=bearer(str(uuid.uuid4()))).status_code == 403


def test_me_returns_role(client, seed):
    r = client.get("/me", headers=bearer(seed["u_lead"]))
    assert r.json()["role"] == "lead"


# ---------- /invite ----------

@pytest.fixture
def fake_invite(monkeypatch, db):
    """Stand-in for Supabase: creating the login inserts into auth.users, like the real thing."""
    calls = []

    def create(email, redirect_to):
        calls.append((email, redirect_to))
        with db.begin() as c:
            c.execute(text("insert into auth.users (email) values (:e)"), {"e": email})
        return f"https://auth.test/verify?email={email}", True

    monkeypatch.setattr(app.main, "create_invite_link", create)
    return calls


def test_only_lead_can_invite(client, seed, fake_invite):
    r = client.post("/invite", json={"profile_id": seed["bob"]}, headers=bearer(seed["u_mentor"]))
    assert r.status_code == 403
    assert fake_invite == []


def test_invite_returns_link_when_email_not_configured(client, seed, fake_invite, db):
    r = client.post("/invite", json={"profile_id": seed["bob"]}, headers=bearer(seed["u_lead"]))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["sent"] is False and body["link"].startswith("https://auth.test/")
    assert fake_invite == [("bob@x.com", "https://app.test")]
    # The new login is linked to Bob's profile by the database trigger.
    with db.connect() as c:
        assert c.execute(text("select user_id is not null from profiles where id = :i"), {"i": seed["bob"]}).scalar()


def test_cannot_invite_someone_from_another_programme(client, seed, fake_invite):
    r = client.post("/invite", json={"profile_id": seed["other"]}, headers=bearer(seed["u_lead"]))
    assert r.status_code == 404
    assert fake_invite == []


def test_cannot_invite_the_lead(client, seed, fake_invite):
    r = client.post("/invite", json={"profile_id": seed["lead"]}, headers=bearer(seed["u_lead"]))
    assert r.status_code == 400


def test_invite_hides_link_when_email_was_sent(client, seed, fake_invite, monkeypatch):
    monkeypatch.setattr(app.main.mailer, "send", lambda msg: True)
    r = client.post("/invite", json={"profile_id": seed["bob"]}, headers=bearer(seed["u_lead"]))
    assert r.json()["sent"] is True and r.json()["link"] is None


# ---------- Real token verification ----------

class _Key:
    def __init__(self, key):
        self.key = key


@pytest.fixture
def signing_key(monkeypatch):
    private = ec.generate_private_key(ec.SECP256R1())
    jwks = type("J", (), {"get_signing_key_from_jwt": lambda self, t: _Key(private.public_key())})()
    monkeypatch.setattr(identity, "_jwks_client", lambda: jwks)
    return private


def _token(key, **over):
    claims = {"sub": "user-1", "aud": "authenticated", "iss": "https://example.supabase.co/auth/v1",
              "exp": int(time.time()) + 600, **over}
    return jwt.encode(claims, key, algorithm="ES256")


def test_verify_token_accepts_valid(signing_key):
    assert identity.verify_token(_token(signing_key)) == "user-1"


@pytest.mark.parametrize("over", [
    {"exp": int(time.time()) - 10},                 # expired
    {"aud": "anon"},                                 # wrong audience
    {"iss": "https://evil.example/auth/v1"},         # wrong issuer
])
def test_verify_token_rejects_bad(signing_key, over):
    with pytest.raises(identity.AuthError):
        identity.verify_token(_token(signing_key, **over))


def test_verify_token_rejects_other_key(signing_key):
    other = ec.generate_private_key(ec.SECP256R1())
    with pytest.raises(identity.AuthError):
        identity.verify_token(_token(other))


def test_invite_falls_back_to_link_when_email_fails(client, seed, fake_invite, monkeypatch):
    def boom(msg):
        raise OSError("535 bad credentials")
    monkeypatch.setattr(app.main.mailer, "send", boom)
    r = client.post("/invite", json={"profile_id": seed["bob"]}, headers=bearer(seed["u_lead"]))
    body = r.json()
    assert r.status_code == 200 and body["sent"] is False
    assert body["link"] and "couldn’t be sent" in body["email_error"]
