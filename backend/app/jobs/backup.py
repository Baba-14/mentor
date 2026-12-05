"""Back up the programme data with pg_dump.

  uv run python -m app.jobs.backup

Writes backups/mentorflow-YYYY-MM-DD.dump (ignored by git, it contains personal
data) and keeps the newest 8. Restore into any Postgres with:
  pg_restore --no-owner --clean --if-exists -d <DATABASE_URL> backups/<file>.dump

Running it also counts as activity, which stops a free Supabase project pausing.
"""

import os
import subprocess
import sys
from datetime import date
from pathlib import Path

from sqlalchemy.engine import make_url

from ..config import BACKEND_DIR, get_settings

BACKUP_DIR = BACKEND_DIR.parent / "backups"
KEEP = 8


def main() -> None:
    url = make_url(get_settings().database_url).set(drivername="postgresql")
    env = {**os.environ, "PGPASSWORD": url.password or ""}
    conninfo = url.set(password=None).render_as_string(hide_password=False)

    BACKUP_DIR.mkdir(exist_ok=True)
    out = BACKUP_DIR / f"mentorflow-{date.today().isoformat()}.dump"
    cmd = ["pg_dump", "--format=custom", "--no-owner", "--no-privileges", "--schema=public",
           f"--file={out}", conninfo]
    result = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr.strip(), file=sys.stderr)
        sys.exit("Backup failed.")

    old = sorted(BACKUP_DIR.glob("mentorflow-*.dump"))[:-KEEP]
    for f in old:
        f.unlink()
    print(f"Saved {out.relative_to(BACKEND_DIR.parent)} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
