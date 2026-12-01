"""Sends password reset emails through SMTP when configured. Without SMTP the reset flow
reports that email is not configured rather than pretending to send."""
from __future__ import annotations

import smtplib
from email.message import EmailMessage

from ..config import get_settings

_sent: list[EmailMessage] = []  # tests read this when SMTP_HOST=memory


def send(to: str, subject: str, body: str) -> None:
    s = get_settings()
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.smtp_from, to, subject
    msg.set_content(body)
    if s.smtp_host == "memory":
        _sent.append(msg)
        return
    with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15) as smtp:
        smtp.starttls()
        if s.smtp_user:
            smtp.login(s.smtp_user, s.smtp_password)
        smtp.send_message(msg)
