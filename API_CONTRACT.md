# MentorFlow — backend contract

The front end (`dist/`) is a static site. All data access goes through
[`dist/js/api.js`](dist/js/api.js). Today it uses `localStorage`; to connect the
backend, replace the bodies of its functions with `fetch()` calls to the FastAPI
service below. Nothing else in the UI needs to change.

## Tables (Supabase / Postgres)

All ids are `uuid` (default `gen_random_uuid()`), all tables have `created_at timestamptz default now()` and `updated_at timestamptz`.

| Table | Columns |
|---|---|
| `programmes` | `name`, `cohort`, `start_date date`, `weeks int` (8), `frequency text`, `session_minutes int` (60), `practice_target int` (2), `at_risk_days int` (14), `automations jsonb` (`{at_risk, reminders, pulse}`), `lead_id → profiles.id` |
| `profiles` | `id = auth.users.id`, `programme_id`, `name`, `email` (unique), `role` (`lead`\|`mentor`\|`mentee`), `focus`, `goal`, `recording_consent bool`, `status` (`active`\|`paused`\|`completed`), `joined date` |
| `matches` | `mentor_id → profiles ON DELETE CASCADE`, `mentee_id → profiles ON DELETE CASCADE` (unique), `start_date date` |
| `sessions` | `match_id → matches ON DELETE CASCADE`, `week int`, `date date`, `time time`, `title`, `location`, `status` (`scheduled`\|`completed`), `agenda_done int[]`, `notes`, `commitment` |
| `assessments` | `participant_id → profiles ON DELETE CASCADE`, `stage` (`baseline`\|`midpoint`\|`final`), `date`, `scores jsonb` (`purpose, structure, content, voice, presence, confidence, timing` — each 1–5), `notes`, `assessor_id → profiles`; unique `(participant_id, stage)` |
| `practice_logs` | `participant_id → profiles ON DELETE CASCADE`, `date`, `kind`, `minutes int`, `anxiety int` (1–10), `fillers int`, `recording_url`, `reflection` |
| `resources` | `title`, `kind`, `week int null`, `url`, `description` |

> In the front end, participants are called `participants` and the lead lives on `programme.lead`. In Supabase, both are rows in `profiles`. The API can return them in the current shape.

## Who can do what (enforce with Row Level Security)

| | Lead | Mentor | Mentee |
|---|---|---|---|
| Programme settings, participants, matches, resources | read/write | read | read (resources) |
| Sessions | all | own matches: read/write | own: read; may edit `commitment` only |
| Assessments | all | own mentees: read/write | own: read |
| Practice logs | all | own mentees: read/write | own: read/write |

## Endpoints (FastAPI)

Auth: Supabase Auth (email + password or magic link). The browser sends the
Supabase access token as `Authorization: Bearer <jwt>`; FastAPI verifies it and
queries Supabase as that user so RLS applies.

```
GET    /me                         → { id, name, email, role }
GET    /bootstrap                  → { programme, participants, matches, sessions, assessments, practice_logs, resources }  (scoped to the user)
PATCH  /programme                  → programme
POST   /{table}                    → created row        table ∈ participants|matches|sessions|assessments|practice_logs|resources
PATCH  /{table}/{id}               → updated row
DELETE /{table}/{id}               → 204
```

`/bootstrap` matches `api.loadAll()`. The generic table routes match `api.insert / update / remove`.

## Things the backend adds that the front end can't do alone

- Real sign-in, password reset and invitations (the "Need access?" path).
- Session reminders 24 hours before a session and the weekly practice nudge. The settings toggles already exist.
- Recording uploads (Supabase Storage). Today the app stores only a link.
- Shared data across devices. Each browser currently keeps its own copy.
