"""Daily reminders and the weekly practice nudge.

  uv run python -m app.jobs.reminders            # session reminders for tomorrow
  uv run python -m app.jobs.reminders --nudge    # also: weekly practice nudge
  uv run python -m app.jobs.reminders --dry-run  # print, don't send

Without RESEND_API_KEY nothing is emailed; the messages are printed instead.
Both are switched off when the programme's "reminders" automation is off.
"""

import argparse
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import text
from sqlalchemy.engine import Connection

from .. import mailer
from ..config import get_settings
from ..db import get_engine


def _first(name: str) -> str:
    return (name or "").split()[0] if name else "there"


def reminders_enabled(conn: Connection) -> bool:
    autos = conn.execute(text("select automations from programmes order by created_at limit 1")).scalar()
    return bool((autos or {}).get("reminders", True))


def session_reminders(conn: Connection, today: date) -> list[mailer.Email]:
    """One email to the mentor and one to the mentee for every session tomorrow."""
    rows = conn.execute(text("""
        select s.week, s.title, s.time, s.location,
               mr.name as mentor_name, mr.email as mentor_email,
               me.name as mentee_name, me.email as mentee_email
          from sessions s
          join matches m   on m.id = s.match_id
          join profiles mr on mr.id = m.mentor_id
          join profiles me on me.id = m.mentee_id
         where s.date = :d and s.status = 'scheduled'
           and mr.status = 'active' and me.status = 'active'
         order by s.time nulls last
    """), {"d": today + timedelta(days=1)}).mappings().all()

    app_url = get_settings().app_url
    out = []
    for r in rows:
        when = f"tomorrow at {r['time'].strftime('%H:%M')}" if r["time"] else "tomorrow"
        what = f"Week {r['week']} · {r['title']}" if r["week"] else (r["title"] or "your session")
        for name, email, other in ((r["mentor_name"], r["mentor_email"], r["mentee_name"]),
                                   (r["mentee_name"], r["mentee_email"], r["mentor_name"])):
            out.append(mailer.Email(
                to=email,
                subject=f"Reminder: session with {_first(other)} {when}",
                text=f"Hi {_first(name)},\nYou have a mentoring session with {other} {when}: {what}.",
                link=r["location"] or f"{app_url}/#sessions",
                link_label="Join the session" if r["location"] else "Open MentorFlow",
            ))
    return out


def practice_nudges(conn: Connection, today: date) -> list[mailer.Email]:
    """Mentees with a mentor who logged fewer practice sessions than the target in the last 7 days."""
    rows = conn.execute(text("""
        select p.name, p.email, g.practice_target as target,
               (select count(*) from practice_logs l
                 where l.participant_id = p.id and l.date > :since) as done
          from profiles p
          join programmes g on g.id = p.programme_id
          join matches m on m.mentee_id = p.id
         where p.role = 'mentee' and p.status = 'active'
    """), {"since": today - timedelta(days=7)}).mappings().all()

    app_url = get_settings().app_url
    out = []
    for r in rows:
        if r["done"] >= r["target"]:
            continue
        left = r["target"] - r["done"]
        out.append(mailer.Email(
            to=r["email"],
            subject="Your practice this week",
            text=(f"Hi {_first(r['name'])},\n"
                  f"You've logged {r['done']} of {r['target']} practice sessions this week. "
                  f"{left} more short session{'s' if left != 1 else ''} will keep your progress going."),
            link=f"{app_url}/#practice",
            link_label="Log practice",
        ))
    return out


def run(conn: Connection, today: date, nudge: bool, dry_run: bool) -> list[mailer.Email]:
    if not reminders_enabled(conn):
        print("Reminders are switched off for this programme.")
        return []
    emails = session_reminders(conn, today) + (practice_nudges(conn, today) if nudge else [])
    for e in emails:
        sent = False if dry_run else mailer.send(e)
        print(f"{'SENT ' if sent else 'DRAFT'}  {e.to:<32} {e.subject}")
    if not emails:
        print("Nothing to send today.")
    elif not mailer.enabled() and not dry_run:
        print("\nEmail isn't set up (RESEND_API_KEY), so nothing was sent.")
    return emails


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--nudge", action="store_true", help="also send the weekly practice nudge")
    ap.add_argument("--dry-run", action="store_true", help="print emails without sending")
    args = ap.parse_args()
    today = datetime.now(ZoneInfo(get_settings().timezone)).date()
    with get_engine().connect() as conn:
        run(conn, today, nudge=args.nudge, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
