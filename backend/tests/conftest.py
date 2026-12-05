"""Test setup: a throwaway local Postgres with the real migrations applied.

Needs `initdb` and `pg_ctl` on PATH (Homebrew postgresql). A minimal stand-in
for Supabase's auth schema is created first so the migrations run unchanged.
"""

import os
import shutil
import socket
import subprocess
import tempfile
import uuid
from pathlib import Path

import pytest

# Test settings, set before any app module is imported (never reads backend/.env values
# for these keys, because real environment variables take precedence).
os.environ.update(DATABASE_URL="postgresql+psycopg://placeholder/db", SUPABASE_URL="https://example.supabase.co",
                  SUPABASE_SECRET_KEY="test", RESEND_API_KEY="", APP_URL="https://app.test",
                  CORS_ORIGINS="https://app.test")

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = sorted((ROOT / "supabase" / "migrations").glob("*.sql"))

AUTH_STUB = """
create role authenticated nologin; create role anon nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
"""


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session", autouse=True)
def postgres():
    if not shutil.which("initdb"):
        pytest.skip("initdb not found; install PostgreSQL to run tests")
    tmp = Path(tempfile.mkdtemp(prefix="mf-pg-"))
    port = _free_port()
    env = {**os.environ, "LANG": "C", "LC_ALL": "C"}
    subprocess.run(["initdb", "-D", tmp / "data", "-U", "postgres", "-A", "trust", "--locale=C", "-E", "UTF8"],
                   check=True, capture_output=True, env=env)
    subprocess.run(["pg_ctl", "-D", tmp / "data", "-o", f"-p {port} -k {tmp} -c listen_addresses=''",
                    "-l", tmp / "log", "-w", "start"], check=True, capture_output=True, env=env)
    url = f"postgresql+psycopg://postgres@/postgres?host={tmp}&port={port}"

    # Point the app at the test database before anything reads settings.
    os.environ["DATABASE_URL"] = url
    from app.config import get_settings
    from app.db import get_engine
    get_settings.cache_clear()
    get_engine.cache_clear()

    psql = ["psql", "-h", str(tmp), "-p", str(port), "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-X"]
    subprocess.run([*psql, "-c", AUTH_STUB], check=True, capture_output=True, env=env)
    for m in MIGRATIONS:
        subprocess.run([*psql, "-f", m], check=True, capture_output=True, env=env)
    yield url
    get_engine().dispose()
    subprocess.run(["pg_ctl", "-D", tmp / "data", "-m", "fast", "stop"], capture_output=True, env=env)
    shutil.rmtree(tmp, ignore_errors=True)


@pytest.fixture
def db():
    """Fresh data for each test."""
    from sqlalchemy import text

    from app.db import get_engine
    with get_engine().begin() as c:
        c.execute(text("truncate programmes, profiles, matches, sessions, assessments, practice_logs, "
                       "resources, auth.users cascade"))
    yield get_engine()


@pytest.fixture
def seed(db):
    """Lead, a mentor with one matched mentee, an unmatched mentee, and a second programme."""
    from sqlalchemy import text
    ids = {k: str(uuid.uuid4()) for k in
           ["prog", "prog2", "lead", "mentor", "ann", "bob", "other", "u_lead", "u_mentor", "u_ann", "match"]}
    with db.begin() as c:
        for u, email in [("u_lead", "lead@x.com"), ("u_mentor", "mo@x.com"), ("u_ann", "ann@x.com")]:
            c.execute(text("insert into auth.users (id, email) values (:i, :e)"), {"i": ids[u], "e": email})
        c.execute(text("insert into programmes (id, name, practice_target) values (:a, 'Prog', 2), (:b, 'Other', 2)"),
                  {"a": ids["prog"], "b": ids["prog2"]})
        for key, name, email, role, prog in [
            ("lead", "Lee Lead", "lead@x.com", "lead", "prog"),
            ("mentor", "Mo Mentor", "mo@x.com", "mentor", "prog"),
            ("ann", "Ann Mentee", "ann@x.com", "mentee", "prog"),
            ("bob", "Bob Mentee", "bob@x.com", "mentee", "prog"),
            ("other", "Ola Other", "ola@x.com", "mentee", "prog2"),
        ]:
            c.execute(text("insert into profiles (id, programme_id, name, email, role) values (:i, :p, :n, :e, :r)"),
                      {"i": ids[key], "p": ids[prog], "n": name, "e": email, "r": role})
        c.execute(text("update programmes set lead_id = :l where id = :p"), {"l": ids["lead"], "p": ids["prog"]})
        c.execute(text("insert into matches (id, mentor_id, mentee_id) values (:m, :mr, :me)"),
                  {"m": ids["match"], "mr": ids["mentor"], "me": ids["ann"]})
    return ids


@pytest.fixture
def client(monkeypatch):
    """API client where the bearer token is simply the auth user id."""
    from fastapi.testclient import TestClient

    from app import permissions
    from app.main import app as api
    monkeypatch.setattr(permissions, "verify_token", lambda token: token)
    return TestClient(api)


def bearer(user_id: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {user_id}"}
