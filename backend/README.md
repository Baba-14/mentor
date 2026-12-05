# MentorFlow backend (FastAPI)

Server-side jobs the browser can't do safely. The app's everyday data goes
straight to Supabase; this service handles:

| What | How |
|---|---|
| Invites | `POST /invite`: creates the person's login and emails a set-password link (or returns it for you to share) |
| Session reminders | `python -m app.jobs.reminders`: emails mentor and mentee the day before each session |
| Weekly practice nudge | `python -m app.jobs.reminders --nudge`: mentees below their practice target |
| Backups | `python -m app.jobs.backup`: `pg_dump` into `backups/`, keeps 8 |

See `../ROADMAP.md` for why it's split this way and how to move off Supabase later.

## Set up (once)

1. Install [uv](https://docs.astral.sh/uv/) if needed, then:
   ```sh
   cd backend
   uv sync
   cp .env.example .env
   ```
2. Fill in `backend/.env` (never commit it):
   - `DATABASE_URL`: Supabase → **Connect** → **Session pooler**. Change the start to
     `postgresql+psycopg://` and put your database password in place of `[YOUR-PASSWORD]`.
   - `SUPABASE_SECRET_KEY`: Supabase → **Project Settings → API Keys → Secret keys**.
   - Email (optional): `SMTP_USER` = your Gmail address, `SMTP_PASSWORD` = a Gmail **App Password**
     (Google Account → Security → 2-Step Verification → App passwords). Without email, invites give you
     a link to share and reminders are only printed.

## Run

```sh
cd backend
uv run uvicorn app.main:app --port 8001        # API, docs at http://localhost:8001/docs
uv run python -m app.jobs.reminders --dry-run  # preview tomorrow's reminders
uv run python -m app.jobs.backup               # back up now
uv run pytest                                  # tests (needs local PostgreSQL)
```

The app calls the API at `API_URL` in `dist/js/config.js` (`http://localhost:8001`).
Invites work from the hosted site too while the API is running on your computer;
Chrome may ask once to allow access to devices on your local network.

## Run the jobs automatically (macOS)

`crontab -e` and add (adjust the path):

```
# Reminders every day at 08:00; on Mondays the same run also sends the practice nudge
0 8 * * 0,2-6  cd "/Volumes/Baba Disk/website project/my mentor/mentorflow-app/backend" && /usr/local/bin/uv run python -m app.jobs.reminders >> ../backups/jobs.log 2>&1
0 8 * * 1      cd "/Volumes/Baba Disk/website project/my mentor/mentorflow-app/backend" && /usr/local/bin/uv run python -m app.jobs.reminders --nudge >> ../backups/jobs.log 2>&1
# Backup every Sunday at 09:00
0 9 * * 0      cd "/Volumes/Baba Disk/website project/my mentor/mentorflow-app/backend" && /usr/local/bin/uv run python -m app.jobs.backup >> ../backups/jobs.log 2>&1
```

Jobs only run while the computer is on and awake. Hosting the backend removes that limit.

## Rules for this code

- It connects as a database admin, so **database access rules (RLS) don't apply**.
  Every endpoint must check permissions with `app/permissions.py`.
- Only `app/identity.py` knows logins come from Supabase, and only `app/mailer.py` knows
  about Resend. Swap providers there.
