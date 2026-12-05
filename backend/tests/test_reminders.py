from datetime import date, timedelta

from sqlalchemy import text

from app.jobs import reminders

TODAY = date(2026, 12, 7)


def add_session(db, match_id, day, status="scheduled", time="10:00", location=""):
    with db.begin() as c:
        c.execute(text("insert into sessions (match_id, week, title, date, time, status, location) "
                       "values (:m, 3, 'Openings', :d, :t, :s, :l)"),
                  {"m": match_id, "d": day, "t": time, "s": status, "l": location})


def add_logs(db, who, days_ago):
    with db.begin() as c:
        for d in days_ago:
            c.execute(text("insert into practice_logs (participant_id, date, minutes) values (:p, :d, 15)"),
                      {"p": who, "d": TODAY - timedelta(days=d)})


def test_reminds_mentor_and_mentee_for_tomorrow(db, seed):
    add_session(db, seed["match"], TODAY + timedelta(days=1), location="https://meet.test/x")
    add_session(db, seed["match"], TODAY + timedelta(days=2))            # not tomorrow
    add_session(db, seed["match"], TODAY + timedelta(days=1), "completed")  # already done
    with db.connect() as c:
        emails = reminders.session_reminders(c, TODAY)
    assert sorted(e.to for e in emails) == ["ann@x.com", "mo@x.com"]
    assert all("tomorrow at 10:00" in e.subject for e in emails)
    assert all(e.link == "https://meet.test/x" for e in emails)


def test_no_reminder_when_someone_is_paused(db, seed):
    add_session(db, seed["match"], TODAY + timedelta(days=1))
    with db.begin() as c:
        c.execute(text("update profiles set status = 'paused' where id = :i"), {"i": seed["ann"]})
    with db.connect() as c:
        assert reminders.session_reminders(c, TODAY) == []


def test_nudge_only_matched_mentees_below_target(db, seed):
    add_logs(db, seed["ann"], [1, 9])   # one this week, one older → 1 of 2
    with db.connect() as c:
        emails = reminders.practice_nudges(c, TODAY)
    assert [e.to for e in emails] == ["ann@x.com"]   # Bob has no mentor yet → not nudged
    assert "1 of 2" in emails[0].text


def test_no_nudge_when_target_met(db, seed):
    add_logs(db, seed["ann"], [1, 3])
    with db.connect() as c:
        assert reminders.practice_nudges(c, TODAY) == []


def test_switched_off_sends_nothing(db, seed, capsys):
    add_session(db, seed["match"], TODAY + timedelta(days=1))
    with db.begin() as c:
        c.execute(text("""update programmes set automations = automations || '{"reminders": false}'"""))
    with db.connect() as c:
        assert reminders.run(c, TODAY, nudge=True, dry_run=True) == []
    assert "switched off" in capsys.readouterr().out
