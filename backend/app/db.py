"""Database access with plain SQLAlchemy over a standard DATABASE_URL.

Nothing here is Supabase-specific, so moving to another Postgres host means
changing DATABASE_URL only. The schema itself lives in supabase/migrations/.
"""

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.engine import Connection

from .config import get_settings


@lru_cache
def get_engine() -> Engine:
    return create_engine(get_settings().database_url, pool_pre_ping=True, pool_size=5)


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency: one transaction per request."""
    with get_engine().begin() as conn:
        yield conn
