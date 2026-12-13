"""Interactive SMTP setup: writes mail.config.json and offers a test send.

    python setup_mail.py

Why this exists: server.py can only send real mail if it has credentials,
and credentials belong to you, not to the code. This walks through the four
fields it needs, writes them to mail.config.json (never to the source tree),
and then sends one test message so you find out immediately whether the
password was an app password or just the mailbox password.

Nothing here is uploaded anywhere — the file sits next to server.py.
"""

import getpass
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / "mail.config.json"

PRESETS = {
    "1": ("Gmail", "smtp.gmail.com", 587,
          "Use an App Password: myaccount.google.com -> Security -> 2-Step Verification -> App passwords"),
    "2": ("QQ Mail", "smtp.qq.com", 587,
          "Use 授权码: mail.qq.com -> Settings -> Account -> enable SMTP -> generate 授权码"),
    "3": ("163 Mail", "smtp.163.com", 465,
          "Use 客户端授权密码: mail.163.com -> Settings -> POP3/SMTP/IMAP -> 授权密码"),
    "4": ("Outlook / Office 365", "smtp.office365.com", 587,
          "Modern auth may block plain SMTP; an app password works if your tenant allows it"),
}


def ask(prompt, default=""):
    shown = f"{prompt}" + (f" [{default}]" if default else "")
    raw = input(shown + ": ").strip()
    return raw or default


def main():
    print()
    print("CampusLoop — email setup")
    print("=" * 46)
    print("Which mailbox will send the sign-in codes?")
    for key, (name, host, port, hint) in PRESETS.items():
        print(f"  {key}. {name}  ({host}:{port})")
    print("  5. Something else")
    print()

    choice = ask("Choice", "1")
    if choice in PRESETS:
        name, host, port, hint = PRESETS[choice]
        print()
        print(f"  {name}: {hint}")
    else:
        name = "Custom"
        host = ask("SMTP host")
        port = int(ask("Port", "587"))

    print()
    user = ask("Mailbox address (also the From address)")
    if not user:
        print("No address given — nothing written.")
        return 1

    print()
    print("The password is your *app password* / 授权码, not your normal login.")
    password = getpass.getpass("App password (typing stays hidden): ").strip()
    if not password:
        print("No password given — nothing written.")
        return 1

    tls = port != 465
    cfg = {
        "host": host,
        "port": port,
        "tls": tls,
        "user": user,
        "password": password,
        "from": f"CampusLoop <{user}>",
    }
    CONFIG.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    print()
    print(f"Wrote {CONFIG}")
    print("  (keep it out of git — it holds a password)")

    print()
    if ask("Send a test message now? (y/n)", "y").lower().startswith("y"):
        to_addr = ask("Send to", user)
        print()
        os.execv(sys.executable, [sys.executable, str(ROOT / "mail_test.py"), to_addr])

    print()
    print("Next: python serve.ps1  (or restart server.py) and the code is mailed for real.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
