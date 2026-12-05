# MentorFlow roadmap

## Architecture (now)

```
Browser (dist/)  ──►  Supabase   data, sign-in, access rules (RLS)
       │
       └────────►  FastAPI      jobs the browser can't do safely:
                   (Python)     invites, emails, reminders, file processing
```

- The browser reads and saves data directly in Supabase. This needs no server of our own.
- FastAPI handles anything that needs a secret key or must run without anyone having the app open.
- FastAPI runs on the lead's computer for now. It gets hosted later.

## Ground rules, so leaving Supabase stays easy

1. **One swap point in the browser.** Every data call goes through `dist/js/api.js`. Screens never call Supabase.
2. **Use Supabase only for Postgres, Auth and Storage.** No Edge Functions, Realtime, database webhooks or `pg_cron`. Server logic goes in FastAPI.
3. **FastAPI connects with a standard `DATABASE_URL`** using SQLAlchemy, not the Supabase Python client for data.
4. **FastAPI checks Supabase sign-ins as standard JWTs** (JWKS). Another auth provider can replace it later.
5. **Schema changes are files in the repo** (`supabase/migrations/`, Alembic once FastAPI owns the schema). Never only in the dashboard.
6. **Access rules are written down in plain language** (`API_CONTRACT.md`) and covered by tests. Moving them from SQL to Python later is then mechanical.
7. **Files use the S3-compatible API**, so Storage can move to S3, R2 or similar.
8. **Secrets live only in `.env`**, which git ignores. The browser only ever gets the publishable key.

### Migrating off Supabase later
1. Host FastAPI.
2. Point `api.js` at FastAPI instead of Supabase. Move the RLS rules into Python checks, reusing the same tests.
3. `pg_dump` the database into the new Postgres and change `DATABASE_URL`.
4. Move users (Supabase can export the password hashes) or switch the auth provider behind the FastAPI `/auth/*` endpoints.

## Checklist

### A. Get the app running for a pilot
- [x] Supabase project, tables, access rules
- [x] App connected to Supabase (sign-in, shared data); demo still at `?demo`
- [x] Commit and push (with the email placeholder back in `setup_lead.sql`)
- [x] Create the lead login in Supabase and sign in
- [x] Front end online at https://mentor-alpha-green.vercel.app (Vercel, deploys on push to `main`)
- [ ] Supabase → Auth → URL Configuration: Site URL + Redirect URLs set to that address
- [ ] Email sending: custom SMTP (e.g. Resend, free tier). Supabase's built-in mailer won't email people outside the project team
- [ ] Add 1 test mentor and 1 test mentee and try every screen as each
- [ ] Backups: free Supabase has no downloadable backups, so run a weekly `pg_dump` (script to come)
- [ ] Keep the project awake: free Supabase projects pause after 7 days without activity

### B. FastAPI (runs locally for now)
- [x] `backend/` scaffold: settings from `.env`, SQLAlchemy, JWT check, tests
- [x] `POST /invite` + “Send invite” button in the app (emails the link, or shows it to share)
- [x] Reminder script: email the day before each session, plus the weekly practice nudge
- [x] Backup script (`pg_dump`). Running it weekly also keeps the free project awake
- [ ] Fill in `backend/.env` and schedule the jobs (see `backend/README.md`)

### C. Later
- [ ] Host FastAPI (Render, Railway, Fly.io) so reminders run when the computer is off
- [ ] Recording uploads (Storage via S3 API)
- [ ] Optional: move all data calls through FastAPI (step 2 of the migration above)
