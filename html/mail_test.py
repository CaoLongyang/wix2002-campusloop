"""Send one real test message and print exactly what happened.

    python mail_test.py you@gmail.com

Reads the same mail.config.json (or CAMPUSLOOP_SMTP_* environment variables)
that server.py uses, so a success here means the sign-in code will arrive too.

Every failure mode prints a sentence you can act on:
  * no configuration        -> nothing to authenticate with
  * connection refused/timeout -> the network or the firewall blocks SMTP
  * authentication failed   -> wrong password, or a normal password instead of
                               an app password
  * sender rejected         -> the From address is not allowed to send through
                               that account
"""

import smtplib
import sys
from email.message import EmailMessage

from server import MAIL, STUDENT_DOMAIN  # same config loader, one source of truth


def explain(exc):
    text = f"{type(exc).__name__}: {exc}"
    low = str(exc).lower()
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        return (
            f"{text}\n\n"
            "  The server rejected the login. Two usual causes:\n"
            "   1. A normal mailbox password was used. Gmail, QQ Mail, 163 and\n"
            "      Outlook all require an *app password* / 授权码, generated in\n"
            "      the mailbox settings with two-step verification switched on.\n"
            "   2. The account has two-step verification off, so app passwords\n"
            "      are not available yet."
        )
    if isinstance(exc, smtplib.SMTPSenderRefused):
        return f"{text}\n\n  The From address is not allowed on this account. Set \"from\" to the same address as \"user\"."
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return f"{text}\n\n  The recipient was refused. Check the address."
    if "timed out" in low or isinstance(exc, TimeoutError):
        return f"{text}\n\n  Nothing answered. Port 587 may be blocked by the network — try port 465 with \"tls\": true and see the README."
    if isinstance(exc, ConnectionRefusedError):
        return f"{text}\n\n  The connection was refused. Check host and port."
    if isinstance(exc, smtplib.SMTPServerDisconnected):
        return f"{text}\n\n  The server hung up. Often means STARTTLS is required but \"tls\" is false, or the port is wrong."
    return text


def main():
    if len(sys.argv) < 2:
        print("usage: python mail_test.py <address-to-send-to>")
        return 2

    to_addr = sys.argv[1].strip()
    if "@" not in to_addr:
        print(f"that does not look like an address: {to_addr}")
        return 2

    print("config")
    print(f"  host     {MAIL.get('host') or '(not set)'}")
    print(f"  port     {MAIL.get('port')}")
    print(f"  tls      {MAIL.get('tls')}")
    print(f"  user     {MAIL.get('user') or '(not set)'}")
    print(f"  from     {MAIL.get('from')}")
    print(f"  password {'set, ' + str(len(MAIL.get('password') or '')) + ' chars' if MAIL.get('password') else '(not set)'}")
    print(f"  enabled  {MAIL.get('enabled')}")
    print()

    if not MAIL.get("enabled"):
        print("Nothing to do: no SMTP account is configured.")
        print()
        print("  Copy mail.config.example.json to mail.config.json and fill it in,")
        print("  or set CAMPUSLOOP_SMTP_HOST / _USER / _PASSWORD.")
        print("  Until then the sign-in code is shown on the page instead.")
        return 1

    msg = EmailMessage()
    msg["Subject"] = "CampusLoop mail test"
    msg["From"] = MAIL["from"]
    msg["To"] = to_addr
    msg.set_content(
        "If you are reading this, CampusLoop can send mail.\n\n"
        "The six-digit sign-in code will arrive the same way.\n"
    )

    print(f"connecting to {MAIL['host']}:{MAIL['port']} ...")
    try:
        if MAIL.get("tls") is False:
            server = smtplib.SMTP(MAIL["host"], MAIL["port"], timeout=20)
            server.ehlo()
        else:
            server = smtplib.SMTP(MAIL["host"], MAIL["port"], timeout=20)
            server.ehlo()
            server.starttls()
            server.ehlo()
        with server:
            print("  connected, logging in ...")
            server.login(MAIL["user"], MAIL["password"])
            print("  logged in, sending ...")
            server.send_message(msg)
        print()
        print(f"SENT. Check {to_addr} (and the spam folder).")
        return 0
    except Exception as exc:                      # noqa: BLE001
        print()
        print("FAILED to send.")
        print(explain(exc))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
