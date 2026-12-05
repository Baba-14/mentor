import app.mailer as mailer
from app.config import get_settings


class FakeSMTP:
    sent = []

    def __init__(self, host, port, timeout):
        self.host, self.port = host, port

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def starttls(self):
        self.tls = True

    def login(self, user, password):
        self.user = user

    def send_message(self, m):
        FakeSMTP.sent.append((self, m))


def test_not_configured_sends_nothing():
    assert mailer.enabled() is False
    assert mailer.send(mailer.Email(to="a@x.com", subject="s", text="t")) is False


def test_gmail_smtp(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "smtp_host", "smtp.gmail.com")
    monkeypatch.setattr(s, "smtp_user", "me@gmail.com")
    monkeypatch.setattr(s, "smtp_password", "app-pass")
    monkeypatch.setattr(mailer.smtplib, "SMTP", FakeSMTP)
    FakeSMTP.sent.clear()
    assert mailer.enabled()
    assert mailer.send(mailer.Email(to="ann@x.com", subject="Hi", text="Hello", link="https://l.test", link_label="Go"))
    smtp, m = FakeSMTP.sent[0]
    assert smtp.tls and smtp.user == "me@gmail.com" and smtp.port == 587
    assert m["From"] == "MentorFlow <me@gmail.com>" and m["To"] == "ann@x.com"
    assert "https://l.test" in m.get_body(("plain",)).get_content()
