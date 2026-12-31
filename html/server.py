"""CampusLoop local server.

Serves the prototype in ./prototype and adds the one thing a static file
server cannot do: sending the six-digit sign-in code by email.

    python server.py                 # http://localhost:8000
    python server.py 8000            # explicit port

Mail is optional. With no configuration the code is printed in this console
and also echoed to the page, which keeps the prototype usable offline. To
send real mail, copy ``mail.config.example.json`` to ``mail.config.json`` and
fill in an SMTP account (for UM students a Gmail app password usually works):

    { "host": "smtp.gmail.com", "port": 587, "tls": true,
      "user": "you@gmail.com", "password": "app-password",
      "from": "CampusLoop <you@gmail.com>" }

Environment variables with the same names (CAMPUSLOOP_SMTP_HOST, ...) win over
the file, which is handy for a one-off run:

    $env:CAMPUSLOOP_SMTP_USER="you@gmail.com"; python server.py
"""

import base64
import hashlib
import json
import os
import random
import smtplib
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WEB_ROOT = ROOT / "prototype"

# Both files can be pointed elsewhere so the tests never touch the real ones.
CONFIG_PATH = Path(os.environ.get("CAMPUSLOOP_MAIL_CONFIG") or ROOT / "mail.config.json")
WORLD_PATH = Path(os.environ.get("CAMPUSLOOP_DATA") or ROOT / "data.json")
WORLD_LOCK = threading.Lock()

# Optional: keep the world in Postgres instead of data.json. Free hosts wipe the
# disk whenever they sleep or redeploy; a database outlives both. Without
# DATABASE_URL nothing changes and data.json is used as before.
DATABASE_URL = (os.environ.get("DATABASE_URL") or "").strip()
DB_RECHECK = 30             # seconds before asking the database for a newer rev
WORLD_CACHE = {"loaded": False, "rev": 0, "data": None, "checked": 0.0}

CODE_TTL = 10 * 60          # seconds
MAX_TRIES = 5
RESEND_GAP = 20             # seconds between sends for the same address
STUDENT_DOMAIN = "@siswa.um.edu.my"

# email -> {"code": "123456", "at": 1699..., "sent_at": 1699..., "tries": 0}
CODES = {}


def load_mail_config():
    cfg = {}
    if CONFIG_PATH.exists():
        try:
            cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        except Exception as exc:                      # noqa: BLE001
            print(f"[mail] could not read {CONFIG_PATH.name}: {exc}")
            cfg = {}
    env = {
        "host": os.environ.get("CAMPUSLOOP_SMTP_HOST"),
        "port": os.environ.get("CAMPUSLOOP_SMTP_PORT"),
        "user": os.environ.get("CAMPUSLOOP_SMTP_USER"),
        "password": os.environ.get("CAMPUSLOOP_SMTP_PASSWORD"),
        "sender": os.environ.get("CAMPUSLOOP_SMTP_FROM"),
        "tls": os.environ.get("CAMPUSLOOP_SMTP_TLS"),
        "google_client_id": os.environ.get("CAMPUSLOOP_GOOGLE_CLIENT_ID"),
        "public_url": os.environ.get("CAMPUSLOOP_PUBLIC_URL"),
    }
    for key, value in env.items():
        if value:
            cfg[key] = value
    if cfg.get("port"):
        cfg["port"] = int(cfg["port"])
    else:
        cfg["port"] = 587
    if isinstance(cfg.get("tls"), str):
        cfg["tls"] = cfg["tls"].lower() not in ("0", "false", "no")
    if cfg.get("tls") is None:
        cfg["tls"] = True
    cfg["enabled"] = bool(cfg.get("host") and cfg.get("user") and cfg.get("password"))
    cfg["from"] = cfg.get("from") or cfg.get("sender") or cfg.get("user") or "campusloop@localhost"
    return cfg


MAIL = load_mail_config()


def _config_mtime():
    """When the file was last written, or None when there is no file."""
    try:
        return CONFIG_PATH.stat().st_mtime
    except OSError:
        return None


MAIL_MTIME = _config_mtime()

# The last delivery verdict: {"ok": None | True | False, "error": "..."}
MAIL_STATE = {"ok": None, "error": ""}


def refresh_mail(force=False):
    """Pick up mail.config.json again if it changed on disk.

    Someone will edit that file in Notepad and expect the next send to use it.
    Reloading on a changed mtime means no restart and no lost session; changing
    the mailbox also clears the old failure so the next attempt is judged fresh.
    """
    global MAIL_MTIME, MAIL_STATE
    mtime = _config_mtime()
    if not force and mtime == MAIL_MTIME:
        return MAIL
    fresh = load_mail_config()
    MAIL.clear()
    MAIL.update(fresh)
    MAIL_MTIME = mtime
    MAIL_STATE = {"ok": None, "error": ""}
    return MAIL


def mail_usable():
    """A configured mailbox that already failed must not promise delivery."""
    return bool(MAIL["enabled"]) and MAIL_STATE["ok"] is not False


SETUP_HTML = r"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>CampusLoop - sign-in delivery</title>
<style>
  :root { --paper:#F4EFE6; --card:#FFFCF6; --ink:#16201C; --soft:#3D4A44;
          --rule:#D8CFC0; --loop:#D64F2A; --moss:#1F4A3D; --ok:#2E7D5B; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--paper); color:var(--ink);
         font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif; }
  .wrap { max-width:560px; margin:0 auto; padding:56px 22px 80px; }
  h1 { font-family:Georgia,serif; font-size:30px; line-height:1.15; margin:0 0 8px; }
  h1 em { color:var(--loop); font-style:italic; }
  .sub { color:var(--soft); margin:0 0 26px; font-size:14px; }
  .card { background:var(--card); border:1px solid var(--rule); border-radius:10px;
          padding:22px; }
  label { display:block; font-size:11px; text-transform:uppercase;
          letter-spacing:.09em; color:var(--soft); margin:0 0 6px; }
  input, select { width:100%; padding:10px 12px; font:inherit; color:inherit;
          background:#fff; border:1px solid var(--rule); border-radius:6px; }
  input:focus, select:focus { outline:2px solid rgba(214,79,42,.35); outline-offset:1px; }
  .row { margin-bottom:16px; }
  .two { display:grid; grid-template-columns:1fr 120px; gap:12px; }
  .hint { font-size:12px; color:var(--soft); margin-top:6px; }
  button { width:100%; padding:13px; font:inherit; font-weight:600; color:#fff;
           background:var(--loop); border:0; border-radius:6px; cursor:pointer; }
  button:disabled { opacity:.6; cursor:default; }
  button.check { width:auto; margin-top:8px; padding:7px 14px; font-size:12.5px;
                 font-weight:600; color:var(--loop); background:#fff;
                 border:1px solid var(--rule); border-radius:6px; }
  button.check:hover { background:#F6F0E6; }
  #gcheckNote.bad { color:#8A3A16; }
  #gcheckNote.ok { color:var(--ok); }
  .note { margin-top:18px; padding:11px 13px; border-radius:6px; font-size:13px;
          border-left:3px solid var(--rule); background:#EDE5D8; display:none; }
  .note.show { display:block; }
  .note.ok { background:#E3F0E8; border-left-color:var(--ok); }
  .note.bad { background:#F8EBD2; border-left-color:#C47A12; color:#5C3D14; }
  .foot { margin-top:26px; font-size:12.5px; color:var(--soft); }
  .sep { margin:26px 0 18px; border-top:1px dashed var(--rule); padding-top:16px;
         font-size:12px; text-transform:uppercase; letter-spacing:.09em; color:var(--soft); }
  code { font-family:ui-monospace,Menlo,Consolas,monospace; font-size:12px;
         background:#EDE5D8; padding:1px 5px; border-radius:4px; }
</style></head>
<body><div class="wrap">
  <h1>Give CampusLoop a <em>delivery route</em></h1>
  <p class="sub">This page runs on your own machine only. Whatever you type is written to
     <code>mail.config.json</code> next to <code>server.py</code> and never leaves it.</p>

  <div class="card">
    <div class="row">
      <label for="preset">Mailbox</label>
      <select id="preset">
        <option value="smtp.gmail.com|587">Gmail</option>
        <option value="smtp.qq.com|587">QQ Mail</option>
        <option value="smtp.163.com|465">163 Mail</option>
        <option value="smtp.office365.com|587">Outlook / Office 365</option>
        <option value="">Something else</option>
      </select>
      <div class="hint" id="presetHint">Gmail needs an App Password: myaccount.google.com, Security, 2-Step Verification, App passwords.</div>
    </div>

    <div class="row two">
      <div><label for="host">SMTP host</label><input id="host" value="smtp.gmail.com"></div>
      <div><label for="port">Port</label><input id="port" value="587" inputmode="numeric"></div>
    </div>

    <div class="row">
      <label for="user">Mailbox address (also the sender)</label>
      <input id="user" placeholder="you@gmail.com" autocomplete="username">
    </div>

    <div class="row">
      <label for="password">App password / authorisation code</label>
      <input id="password" type="password" autocomplete="off">
      <div class="hint">Not your normal login password - Gmail, QQ, 163 and Outlook all refuse that.</div>
    </div>

    <div class="row">
      <label for="copy_to">Also send every code to (optional)</label>
      <input id="copy_to" placeholder="you@gmail.com - leave empty for none">
      <div class="hint">Useful while the student inbox cannot be read. Empty this before sharing the project.</div>
    </div>

    <div class="row">
      <label for="test_to">Send the test message to</label>
      <input id="test_to" placeholder="leave empty to send to the mailbox above">
    </div>

    <div class="sep">Or skip mail altogether</div>
    <div class="row">
      <label for="ntfy">Push codes to a phone (optional)</label>
      <input id="ntfy" placeholder="my-campusloop-topic   (ntfy.sh, no account needed)">
      <div class="hint">Pick any secret word. Open https://ntfy.sh/&lt;that word&gt; on the phone,
        or install the ntfy app and subscribe to it. Codes arrive there as a notification,
        and they still appear in this console.</div>
    </div>

    <div class="sep">Google sign-in (optional)</div>
    <div class="row">
      <label for="gclient">OAuth client ID</label>
      <input id="gclient" placeholder="1234567890-abc.apps.googleusercontent.com">
      <button type="button" id="gcheck" class="check">Check with Google</button>
      <div class="hint" id="gcheckNote">From Google Cloud Console: APIs &amp; Services, Credentials,
        OAuth client ID, type "Web application", then add http://localhost:8000 as an authorised
        JavaScript origin. Empty means the login page offers no Google button. A single wrong
        character makes Google answer "The OAuth client was not found" at the popup, so press
        Check before saving.</div>
    </div>

    <div class="row">
      <label for="gdomains">Mailbox domains allowed to sign in</label>
      <input id="gdomains" placeholder="siswa.um.edu.my">
      <div class="hint">Comma separated. The product rule is UM students only, so leaving it
        empty means @siswa.um.edu.my and a personal Gmail is refused.</div>
    </div>

    <div class="row">
      <label for="gorigins">JavaScript origins you registered with Google</label>
      <input id="gorigins" placeholder="http://localhost:8000, http://127.0.0.1:8000">
      <div class="hint">The exact origins typed into the Cloud Console, comma separated. Google
        matches them character for character, so a tunnel address will not be on the list and the
        login page hides its button there instead of failing with origin_mismatch. Leave it empty
        to let the page ask Google.</div>
    </div>

    <button id="save">Save and send a test</button>
    <div class="note" id="note"></div>
  </div>

  <p class="foot">After this works, open the app and sign in - the amber
    "this server cannot send email" box will be gone.</p>
</div>
<script>
  const $ = (id) => document.getElementById(id);
  const HINTS = {
    'smtp.gmail.com|587': 'Gmail needs an App Password: myaccount.google.com, Security, 2-Step Verification, App passwords.',
    'smtp.qq.com|587': 'QQ Mail: Settings, Account, turn on SMTP, generate an authorisation code.',
    'smtp.163.com|465': '163 Mail: Settings, POP3/SMTP/IMAP, turn on SMTP, generate a client password.',
    'smtp.office365.com|587': 'Outlook may block plain SMTP; an app password works if the tenant allows it.',
    '|': 'Ask your provider for the SMTP host and port, usually 587 with STARTTLS.',
  };

  $('preset').addEventListener('change', (e) => {
    const v = e.target.value;
    $('presetHint').textContent = HINTS[v] || HINTS['|'];
    if (!v) return;
    const [host, port] = v.split('|');
    $('host').value = host;
    $('port').value = port;
  });

  /* Google answers "The OAuth client was not found" at the sign-in popup when
     one character of the ID is wrong, and that happens after the student has
     already clicked. Asking now turns a confusing popup into one sentence. */
  $('gcheck').addEventListener('click', async () => {
    const note = $('gcheckNote');
    const cid = $('gclient').value.trim();
    if (!cid) { note.className = 'hint'; note.textContent = 'Nothing to check yet.'; return; }
    note.className = 'hint';
    note.textContent = 'Asking Google...';
    try {
      const res = await fetch('/api/google/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: cid }),
      });
      const out = await res.json();
      if (out.known === true) {
        note.className = 'hint ok';
        note.textContent = 'Google knows this client ID. ' + (out.note || '');
      } else if (out.known === false) {
        note.className = 'hint bad';
        note.textContent = 'Google does not recognise this client ID. ' + (out.note || '');
      } else {
        note.className = 'hint';
        note.textContent = out.note || 'Could not reach Google to check.';
      }
    } catch (err) {
      note.className = 'hint';
      note.textContent = 'Could not reach the server to check.';
    }
  });

  $('save').addEventListener('click', async () => {
    const note = $('note');
    const body = {
      host: $('host').value.trim(),
      port: Number($('port').value) || 587,
      user: $('user').value.trim(),
      password: $('password').value,
      copy_to: $('copy_to').value.trim(),
      ntfy: $('ntfy').value.trim(),
      test_to: $('test_to').value.trim(),
      google_client_id: $('gclient').value.trim(),
      google_domains: $('gdomains').value.trim(),
      google_origins: $('gorigins').value.trim(),
    };
    /* a Google client id on its own is a complete route: the button proves the
       address and no code is mailed at all */
    if (!body.google_client_id && !body.ntfy && !(body.user && body.password)) {
      note.className = 'note bad show';
      note.textContent = 'Give a mailbox with its app password, an ntfy topic, or a Google client ID.';
      return;
    }
    $('save').disabled = true;
    note.className = 'note show';
    note.textContent = 'Saving and testing the route...';
    try {
      const res = await fetch('/setup-mail', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const out = await res.json();
      note.className = 'note show ' + (out.sent ? 'ok' : 'bad');
      note.textContent = out.msg || (out.sent ? 'Saved.' : 'Saved, but the test failed.');
      if (out.sent) $('password').value = '';
    } catch (err) {
      note.className = 'note bad show';
      note.textContent = 'Could not reach the server: ' + err.message;
    }
    $('save').disabled = false;
  });
</script>
</body></html>
"""


def _login(server):
    """Log in, keeping the server's own refusal reason.

    smtplib retries every advertised mechanism and, when a provider answers 535
    and then hangs up (QQ Mail does exactly that), the useful "535 Login fail"
    is replaced by a bare disconnect. One AUTH PLAIN round first keeps the code.
    """
    token = base64.b64encode(
        f"\0{MAIL['user']}\0{MAIL['password']}".encode("utf-8")
    ).decode("ascii")
    code, resp = server.docmd("AUTH", "PLAIN " + token)
    if code in (235, 503):
        return
    if code in (530, 534, 535):
        text = resp.decode("utf-8", "replace") if isinstance(resp, bytes) else str(resp)
        # some servers advertise PLAIN and only accept LOGIN; try once more
        try:
            server.login(MAIL["user"], MAIL["password"])
            return
        except smtplib.SMTPAuthenticationError as second:
            raise smtplib.SMTPAuthenticationError(second.smtp_code, second.smtp_error)
        except Exception:                             # noqa: BLE001
            raise smtplib.SMTPAuthenticationError(code, text)
    server.login(MAIL["user"], MAIL["password"])


def _deliver(msg):
    """Open one SMTP session, log in, hand over a ready message.

    Records the outcome so /api/health can be honest: a configured-but-broken
    mailbox must not keep telling the login screen that mail is on its way.
    """
    global MAIL_STATE
    refresh_mail()
    if not MAIL["enabled"]:
        raise RuntimeError("no mailbox configured")
    try:
        if MAIL.get("tls") is False:
            server = smtplib.SMTP(MAIL["host"], MAIL["port"], timeout=15)
        else:
            server = smtplib.SMTP(MAIL["host"], MAIL["port"], timeout=15)
            server.starttls()
        with server:
            _login(server)
            server.send_message(msg)
        MAIL_STATE = {"ok": True, "error": ""}
    except Exception as exc:                          # noqa: BLE001
        MAIL_STATE = {"ok": False, "error": explain_mail_error(exc)}
        raise


def send_mail(to_addr, code):
    """Return True when the mail left the machine.

    A "copy_to" address in the config gets the same code as well: while the
    student mailbox itself is what is being tested, the person testing may
    only have their own inbox open.
    """
    refresh_mail()
    if not MAIL["enabled"]:
        return False
    msg = EmailMessage()
    msg["Subject"] = f"CampusLoop code: {code}"
    msg["From"] = MAIL["from"]
    msg["To"] = to_addr
    msg.set_content(
        f"Your CampusLoop sign-in code is {code}.\n\n"
        f"It expires in {CODE_TTL // 60} minutes. If you did not ask for it, "
        "ignore this message - nobody can sign in without the code.\n"
    )
    try:
        _deliver(msg)
    except Exception as exc:                          # noqa: BLE001
        print(f"[mail] send failed: {exc}")
        return False
    copy_to = str(MAIL.get("copy_to") or "").strip()
    if copy_to and copy_to.lower() != to_addr.lower():
        copy = EmailMessage()
        copy["Subject"] = f"CampusLoop code for {to_addr}: {code}"
        copy["From"] = MAIL["from"]
        copy["To"] = copy_to
        copy.set_content(
            f"Copy of the code sent to {to_addr}: {code}.\n\n"
            "This copy exists because copy_to is set in mail.config.json. "
            "Remove that line before showing the project to anyone else.\n"
        )
        try:
            _deliver(copy)
        except Exception as exc:                      # noqa: BLE001
            print(f"[mail] copy failed: {exc}")
    return True


def send_test(to_addr):
    """Send one plain message so a wrong password is found now, not at sign-in."""
    refresh_mail()
    if not MAIL["enabled"]:
        raise RuntimeError("no mailbox configured")
    msg = EmailMessage()
    msg["Subject"] = "CampusLoop mail test"
    msg["From"] = MAIL["from"]
    msg["To"] = to_addr
    msg.set_content(
        "If you are reading this, CampusLoop can send mail.\n\n"
        "The six-digit sign-in code will arrive the same way.\n"
    )
    _deliver(msg)


def explain_mail_error(exc):
    """Turn an smtplib exception into a sentence someone can act on."""
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        host = str(MAIL.get("host") or "")
        detail = ""
        try:
            detail = (
                exc.smtp_error.decode("utf-8", "replace")
                if isinstance(exc.smtp_error, bytes)
                else str(exc.smtp_error)
            )
        except Exception:                             # noqa: BLE001
            detail = ""
        if "qq.com" in host:
            return (
                "QQ Mail refused the login. Turn on SMTP in QQ Mail (Settings -> Account -> "
                "POP3/IMAP/SMTP service) and use the 16-letter authorisation code it generates "
                "- the normal QQ password is always rejected. "
                + (f"Server said: {detail}" if detail else "")
            ).strip()
        if "163.com" in host:
            return (
                "163 Mail refused the login. Use the client authorisation password from "
                "Settings -> POP3/SMTP/IMAP, not the normal password. "
                + (f"Server said: {detail}" if detail else "")
            ).strip()
        return (
            "The mailbox rejected the login. Use an app password / authorisation code, not the "
            "normal password (Gmail, QQ Mail, 163 and Outlook all require one, and two-step "
            "verification must be on)."
            + (f" Server said: {detail}" if detail else "")
        ).strip()
    if isinstance(exc, smtplib.SMTPSenderRefused):
        return 'The From address is not allowed on this account - set it to the same address as "user".'
    if isinstance(exc, smtplib.SMTPRecipientsRefused):
        return "The recipient was refused. Check the address."
    if isinstance(exc, TimeoutError) or "timed out" in str(exc).lower():
        return "Nothing answered. Port 587 may be blocked; try 465 with TLS on."
    if isinstance(exc, ConnectionRefusedError):
        return "The connection was refused. Check the host and the port."
    if isinstance(exc, smtplib.SMTPServerDisconnected):
        return (
            "The mailbox hung up during login. That usually means the account is not allowed to "
            "sign in from a mail app - for a Google Workspace address an admin can block SMTP, and "
            "a normal password never works. Try an app password, or use a personal mailbox as the sender."
        )
    return f"{type(exc).__name__}: {exc}"


def write_mail_config(cfg):
    """Persist the config, then reload it in place so every caller sees it."""
    global MAIL_MTIME, MAIL_STATE
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")
    fresh = load_mail_config()
    MAIL.clear()
    MAIL.update(fresh)
    MAIL_MTIME = _config_mtime()
    MAIL_STATE = {"ok": None, "error": ""}
    return MAIL


def mail_public():
    """The config with the password reduced to a yes/no, for the API to print."""
    refresh_mail()
    return {
        "enabled": bool(MAIL["enabled"]),
        "host": MAIL.get("host") or "",
        "port": MAIL.get("port"),
        "tls": MAIL.get("tls"),
        "user": MAIL.get("user") or "",
        "from": MAIL.get("from") or "",
        "password_set": bool(MAIL.get("password")),
        "ntfy": ntfy_target(),
        "path": str(CONFIG_PATH),
    }


def ntfy_target():
    """The push topic, if one is configured.

    ntfy has no accounts and no passwords: a topic name is the whole
    credential, which is why it works when a mailbox refuses an app password.
    """
    refresh_mail()
    raw = str(MAIL.get("ntfy") or "").strip()
    if not raw:
        return ""
    if "://" not in raw:
        raw = "https://ntfy.sh/" + raw.lstrip("/")
    return raw


def push_code(to_addr, code):
    """Deliver the code to the phone. True when the topic accepted it."""
    url = ntfy_target()
    if not url:
        return False
    body = (
        f"{code} is your CampusLoop sign-in code for {to_addr}. "
        f"It expires in {CODE_TTL // 60} minutes."
    )
    req = urllib.request.Request(
        url,
        data=body.encode("utf-8"),
        method="POST",
        headers={"Title": "CampusLoop code", "Tags": "key", "Priority": "high"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return 200 <= resp.status < 300
    except Exception as exc:                          # noqa: BLE001
        print(f"[push] failed: {exc}")
        return False


def _read_world_file():
    """Return (rev, data). rev 0 with data None means nobody has posted yet."""
    with WORLD_LOCK:
        if not WORLD_PATH.exists():
            return (0, None)
        try:
            stored = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
            return (int(stored.get("rev") or 0), stored.get("data"))
        except Exception as exc:                      # noqa: BLE001
            print(f"[world] unreadable {WORLD_PATH.name}: {exc}")
            return None


def _write_world_file(data):
    """Bump the revision and replace the file in one step.

    Written to a temp file first: a half-written data.json would take the whole
    site down, and a browser can be saving at any moment.
    """
    with WORLD_LOCK:
        rev = 0
        if WORLD_PATH.exists():
            try:
                rev = int(json.loads(WORLD_PATH.read_text(encoding="utf-8")).get("rev") or 0)
            except Exception:                         # noqa: BLE001
                rev = 0
        rev += 1
        payload = {"rev": rev, "at": int(time.time()), "data": data}
        tmp = WORLD_PATH.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload), encoding="utf-8")
        os.replace(tmp, WORLD_PATH)
        return rev


class WorldUnavailable(Exception):
    """The database did not answer, so nobody knows what the world holds."""


def _db_connect():
    import psycopg                                    # only needed with DATABASE_URL

    return psycopg.connect(DATABASE_URL, connect_timeout=10)


def init_world_db():
    """Create the one-row table the world lives in, and load what it holds."""
    with _db_connect() as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS campusloop_world ("
            " id integer PRIMARY KEY CHECK (id = 1),"
            " rev bigint NOT NULL,"
            " at bigint NOT NULL,"
            " data text NOT NULL)"
        )
    with WORLD_LOCK:
        _refresh_world_cache()


def _refresh_world_cache():
    """Reload from the database if it moved on. Caller holds WORLD_LOCK.

    Every open page polls every few seconds, so the answer is kept in memory and
    only the revision number is checked, at most once per DB_RECHECK.
    """
    with _db_connect() as conn:
        row = conn.execute("SELECT rev FROM campusloop_world WHERE id = 1").fetchone()
        rev = int(row[0]) if row else 0
        if not WORLD_CACHE["loaded"] or rev != WORLD_CACHE["rev"]:
            row = conn.execute("SELECT rev, data FROM campusloop_world WHERE id = 1").fetchone()
            rev, data = (int(row[0]), json.loads(row[1])) if row else (0, None)
            WORLD_CACHE.update(rev=rev, data=data)
        WORLD_CACHE.update(loaded=True, checked=time.time())


def _read_world_db():
    with WORLD_LOCK:
        if not WORLD_CACHE["loaded"] or time.time() - WORLD_CACHE["checked"] > DB_RECHECK:
            try:
                _refresh_world_cache()
            except Exception as exc:                  # noqa: BLE001
                print(f"[world] database read failed: {type(exc).__name__}")
                # Never answer "empty" here: the first browser to see an empty
                # world seeds it, which would overwrite everyone's listings.
                if not WORLD_CACHE["loaded"]:
                    raise WorldUnavailable() from exc
                WORLD_CACHE["checked"] = time.time()
        return (WORLD_CACHE["rev"], WORLD_CACHE["data"])


def _write_world_db(data):
    with WORLD_LOCK:
        try:
            with _db_connect() as conn:
                row = conn.execute(
                    "INSERT INTO campusloop_world (id, rev, at, data) VALUES (1, 1, %s, %s)"
                    " ON CONFLICT (id) DO UPDATE SET rev = campusloop_world.rev + 1,"
                    " at = EXCLUDED.at, data = EXCLUDED.data RETURNING rev",
                    (int(time.time()), json.dumps(data)),
                ).fetchone()
        except Exception as exc:                      # noqa: BLE001
            print(f"[world] database write failed: {type(exc).__name__}")
            raise WorldUnavailable() from exc
        WORLD_CACHE.update(loaded=True, rev=int(row[0]), data=data, checked=time.time())
        return WORLD_CACHE["rev"]


def read_world():
    """Return (rev, data) from the database if one is configured, else the file."""
    return _read_world_db() if DATABASE_URL else _read_world_file()


def write_world(data):
    """Save the world and return its new revision."""
    return _write_world_db(data) if DATABASE_URL else _write_world_file(data)


def clean_email(raw):
    email = str(raw or "").strip().lower()
    if not email.endswith(STUDENT_DOMAIN):
        return None
    local = email[: -len(STUDENT_DOMAIN)]
    if not local or "@" in local:
        return None
    allowed = set("abcdefghijklmnopqrstuvwxyz0123456789._%+-")
    if any(ch not in allowed for ch in local):
        return None
    return email


# -- Google sign-in ----------------------------------------------------------
#
# The page never gets to say who signed in: it sends the ID token Google handed
# it and this process checks the RS256 signature against Google's published
# keys. Only the standard library is available here, so the PKCS#1 v1.5 check
# is done with plain integer arithmetic (pow) rather than a crypto package.

GOOGLE_JWKS_URL = (
    os.environ.get("CAMPUSLOOP_GOOGLE_JWKS") or "https://www.googleapis.com/oauth2/v3/certs"
)
GOOGLE_ISSUERS = ("accounts.google.com", "https://accounts.google.com")
GOOGLE_TOKEN_URL = (
    os.environ.get("CAMPUSLOOP_GOOGLE_TOKEN") or "https://oauth2.googleapis.com/token"
)
GOOGLE_JWKS = {"keys": [], "at": 0.0}
GOOGLE_CHECKED = {"id": "", "known": None, "note": "", "at": 0.0}
GOOGLE_CHECK_TTL = 3600
GOOGLE_JWKS_LOCK = threading.Lock()
GOOGLE_JWKS_TTL = 3600

GOOGLE_DOMAINS_DEFAULT = ["@siswa.um.edu.my"]


def google_domains():
    """Which mailbox domains Google sign-in accepts.

    The product rule is "UM students only", so the default is the siswa
    domain. A config list widens it for a demo, and the page says so rather
    than silently pretending a personal Gmail is a campus account.
    """
    refresh_mail()
    raw = MAIL.get("google_domains")
    if isinstance(raw, list) and raw:
        cleaned = [str(d).strip().lower() for d in raw if str(d).strip()]
        if cleaned:
            return cleaned
    return list(GOOGLE_DOMAINS_DEFAULT)


def google_domain_ok(email):
    """True when the address belongs to one of the allowed domains."""
    at = email.rfind("@")
    if at < 0:
        return False
    domain = email[at + 1:]
    for allowed in google_domains():
        if allowed.startswith("@"):
            if domain == allowed[1:]:
                return True
        elif domain == allowed:
            return True
    return False


def google_client_id():
    """The OAuth client id, if one is configured."""
    refresh_mail()
    return str(MAIL.get("google_client_id") or "").strip()


def _client_check_verdict(status, payload):
    """Read Google's answer to a probe at the token endpoint.

    A real client id gets as far as "invalid_grant" (the dummy code is the
    problem). An unknown one stops earlier with invalid_client and the words
    "not found", which is the only reply that means the id itself is wrong.
    """
    if not isinstance(payload, dict):
        return (None, "")
    error = str(payload.get("error") or "")
    text = str(payload.get("error_description") or "")
    if error == "invalid_client" and "not found" in text.lower():
        return (False, "Check the ID for a typo - one wrong character is enough.")
    if error in ("invalid_client", "unauthorized_client"):
        return (True, "Google knows this client ID, but refused the probe.")
    return (True, "")


def google_client_check(client_id):
    """Ask Google whether a client id exists, so a typo is caught on save.

    Uses the token endpoint with a throwaway code: a real client answers
    invalid_grant, an unknown one answers invalid_client. Returns
    (known, note); known is None when the check could not be made at all.
    """
    if not client_id:
        return (None, "")
    body = urllib.parse.urlencode({
        "client_id": client_id,
        "client_secret": "not-a-real-secret",
        "code": "campusloop-client-check",
        "grant_type": "authorization_code",
        "redirect_uri": "http://localhost",
    }).encode("utf-8")
    req = urllib.request.Request(
        GOOGLE_TOKEN_URL,
        data=body,
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "CampusLoop/1.0",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return _client_check_verdict(resp.status, json.loads(resp.read().decode("utf-8")))
    except urllib.error.HTTPError as exc:
        try:
            payload = json.loads(exc.read().decode("utf-8"))
        except Exception:                                # noqa: BLE001
            return (None, "Google answered %s, which says nothing about the ID." % exc.code)
        return _client_check_verdict(exc.code, payload)
    except Exception as exc:                             # noqa: BLE001
        print(f"[google] client id check skipped: {exc}")
        return (None, "")


def google_client_known():
    """The cached verdict for the configured id, fetched at most hourly.

    The login page needs this before drawing anything: a client id Google has
    never heard of turns the button into a popup that says "The OAuth client
    was not found", which looks like the app's own bug to whoever clicks it.
    """
    client_id = google_client_id()
    if not client_id:
        return (None, "")
    with GOOGLE_JWKS_LOCK:
        fresh = time.time() - GOOGLE_CHECKED["at"] < GOOGLE_CHECK_TTL
        if GOOGLE_CHECKED["id"] == client_id and GOOGLE_CHECKED["known"] is not None and fresh:
            return (GOOGLE_CHECKED["known"], GOOGLE_CHECKED["note"])
    known, note = google_client_check(client_id)
    with GOOGLE_JWKS_LOCK:
        GOOGLE_CHECKED["id"] = client_id
        GOOGLE_CHECKED["known"] = known
        GOOGLE_CHECKED["note"] = note
        GOOGLE_CHECKED["at"] = time.time()
    return (known, note)


def google_origins():
    """The JavaScript origins Google will accept the button from.

    Google matches these exactly, and only the ones typed into the Cloud
    Console are allowed. A tunnel address is not among them, so the page must
    know this list before it draws a button that would fail with
    origin_mismatch. An empty list means "do not guess" and the page falls
    back to asking Google (which is what happens on file:// setup).
    """
    refresh_mail()
    raw = MAIL.get("google_origins")
    if isinstance(raw, list):
        return [str(o).strip().rstrip("/").lower() for o in raw if str(o).strip()]
    return []


def google_jwks(force=False):
    """Google's signing keys, cached for an hour."""
    with GOOGLE_JWKS_LOCK:
        fresh = time.time() - GOOGLE_JWKS["at"] < GOOGLE_JWKS_TTL
        if GOOGLE_JWKS["keys"] and fresh and not force:
            return GOOGLE_JWKS["keys"]
        try:
            req = urllib.request.Request(
                GOOGLE_JWKS_URL, headers={"User-Agent": "CampusLoop/1.0"}
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            keys = [k for k in payload.get("keys", []) if k.get("kty") == "RSA"]
            GOOGLE_JWKS["keys"] = keys
            GOOGLE_JWKS["at"] = time.time()
            return keys
        except Exception as exc:                      # noqa: BLE001
            print(f"[google] could not fetch signing keys: {exc}")
            return GOOGLE_JWKS["keys"]


def _b64url(raw):
    """Decode base64url without padding, as JWT uses it."""
    pad = "=" * (-len(raw) % 4)
    return base64.urlsafe_b64decode(raw + pad)


def _b64url_int(raw):
    return int.from_bytes(_b64url(raw), "big")


def _rs256_ok(signing_input, signature, jwk):
    """Verify PKCS#1 v1.5 SHA-256 with raw modexp - no third-party crypto."""
    n = _b64url_int(jwk["n"])
    e = _b64url_int(jwk["e"])
    k = (n.bit_length() + 7) // 8
    if len(signature) != k:
        return False
    sig = int.from_bytes(signature, "big")
    if sig >= n:
        return False
    digest_info = bytes.fromhex("3031300d060960864801650304020105000420") + hashlib.sha256(
        signing_input
    ).digest()
    padded = b"\x00\x01" + b"\xff" * (k - len(digest_info) - 3) + b"\x00" + digest_info
    return pow(sig, e, n) == int.from_bytes(padded, "big")


def verify_google_id_token(token):
    """Return (payload, error). payload is None when the token is not trusted."""
    client_id = google_client_id()
    if not client_id:
        return (None, "Google sign-in is not configured")
    if not isinstance(token, str) or token.count(".") != 2:
        return (None, "That is not a Google token")
    head_b64, body_b64, sig_b64 = token.split(".")
    try:
        head = json.loads(_b64url(head_b64).decode("utf-8"))
        body = json.loads(_b64url(body_b64).decode("utf-8"))
        signature = _b64url(sig_b64)
    except Exception:                                 # noqa: BLE001
        return (None, "That is not a readable Google token")
    if head.get("alg") != "RS256":
        return (None, "Unsupported token algorithm")
    signing_input = f"{head_b64}.{body_b64}".encode("ascii")
    keys = [k for k in google_jwks() if k.get("kid") == head.get("kid")]
    if not keys:
        # a kid can be new: Google rotates the set, so ask once more
        keys = [k for k in google_jwks(force=True) if k.get("kid") == head.get("kid")]
    if not any(_rs256_ok(signing_input, signature, k) for k in keys):
        return (None, "Google signature did not verify")
    if body.get("iss") not in GOOGLE_ISSUERS:
        return (None, "Token came from the wrong issuer")
    aud = body.get("aud")
    if isinstance(aud, list):
        if client_id not in aud:
            return (None, "Token was minted for another app")
        # with several audiences Google names the one that asked for the token;
        # if it is there it has to be us, or a token minted for a sibling app
        # that merely lists us as an audience would be accepted
        azp = body.get("azp")
        if azp and azp != client_id:
            return (None, "Token was minted for another app")
    elif aud != client_id:
        return (None, "Token was minted for another app")
    exp = body.get("exp")
    if not isinstance(exp, (int, float)) or time.time() > exp + 60:
        return (None, "That Google token has expired")
    email = str(body.get("email") or "").strip().lower()
    if not email or "@" not in email:
        return (None, "Google did not return an address")
    if body.get("email_verified") in (False, "false", 0) or body.get("email_verified") is None:
        return (None, "Google says that address is not verified")
    if not google_domain_ok(email):
        allowed = " or ".join(google_domains())
        return (None, f"{email} is not a campus mailbox - CampusLoop accepts {allowed}")
    return (
        {
            "email": email,
            "name": str(body.get("name") or "").strip(),
            "picture": str(body.get("picture") or "").strip(),
            "sub": str(body.get("sub") or ""),
        },
        "",
    )


def google_public(demo=False):
    """What the login page needs to offer the button (never the secret).

    `demo` says whether the stand-in doorway may be drawn. It is only true on
    this machine and only while no real client ID exists, so the page can hide
    a button that /api/google/simulate would refuse anyway.
    """
    client_id = google_client_id()
    known, note = google_client_known()
    return {
        "enabled": bool(client_id),
        "client_id": client_id,
        "domains": google_domains(),
        "demo": bool(demo and not client_id),
        "origins": google_origins(),
        "known": known,
        "note": note,
    }


class Handler(SimpleHTTPRequestHandler):
    server_version = "CampusLoop/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    # quieter console: one line per API call, no per-file noise
    def log_message(self, fmt, *args):
        if "/api/" in (self.path or ""):
            print(f"[api] {self.command} {self.path} -> {args[1] if len(args) > 1 else ''}")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def _body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return {}
        if not length:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:                             # noqa: BLE001
            return {}

    def do_OPTIONS(self):                             # noqa: N802
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.end_headers()

    def _own_origins(self):
        """Origins that may drive the setup endpoints.

        Localhost on any port, plus an explicit public_url for a tunnel. The
        port is not pinned because the tests start throwaway servers on random
        ports and a browser always sends the Origin it is really on.
        """
        refresh_mail()
        allowed = set()
        extra = str(MAIL.get("public_url") or "").strip().rstrip("/").lower()
        if extra:
            allowed.add(extra)
        return allowed

    def _is_local(self):
        """Mail setup writes a password to disk, so only this machine may ask.

        The socket address alone is not enough once the site sits behind a
        tunnel: cloudflared dials in from 127.0.0.1, so a stranger on the
        internet would look exactly like the person at the keyboard. Any
        forwarding header means the request came through something, and a
        foreign Origin means another site is driving the browser, so both are
        treated as remote.
        """
        addr = (self.client_address[0] or "").replace("::ffff:", "")
        if addr not in ("127.0.0.1", "::1"):
            return False
        for name in ("cf-connecting-ip", "cf-ray", "x-forwarded-for", "x-real-ip",
                     "forwarded", "x-forwarded-host"):
            if self.headers.get(name):
                return False
        origin = str(self.headers.get("Origin") or "").strip().lower().rstrip("/")
        if origin:
            if origin in self._own_origins():
                return True
            host = origin.split("://", 1)[-1].split("/", 1)[0]
            name = host.rsplit(":", 1)[0] if not host.startswith("[") else host.split("]")[0] + "]"
            return name in ("localhost", "127.0.0.1", "[::1]")
        return True

    def _setup_page(self):
        body = SETUP_HTML.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):                                 # noqa: N802
        path = (self.path or "").split("?")[0].rstrip("/")

        if path == "/api/health":
            refresh_mail()
            # The topic name is the whole credential, so it is only handed to
            # this machine: on the public tunnel anyone could read every code.
            local = self._is_local()
            return self._json({
                "ok": True,
                "mail": mail_usable(),
                "mail_error": MAIL_STATE["error"],
                "push": bool(ntfy_target()),
                "push_url": ntfy_target() if local else "",
                "google": bool(google_client_id()),
            })

        if path == "/api/mail":
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            return self._json({"ok": True, "mail": mail_public(), "error": MAIL_STATE["error"]})

        if path == "/api/google":
            return self._json({"ok": True, "google": google_public(demo=self._is_local())})

        if path == "/api/world":
            try:
                rev, data = read_world()
            except WorldUnavailable:
                return self._json({"ok": False, "msg": "database unavailable"}, 503)
            # A poll says which revision it already holds. When nothing changed,
            # answer without the data: resending every photo burns bandwidth.
            query = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path or "").query)
            if data is not None and query.get("rev", [""])[0] == str(rev):
                return self._json({"ok": True, "rev": rev})
            return self._json({"ok": True, "rev": rev, "data": data})

        if path == "/setup-mail":
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            return self._setup_page()

        super().do_GET()

    def do_POST(self):                                # noqa: N802
        path = (self.path or "").split("?")[0].rstrip("/")

        if path == "/api/world":
            data = self._body().get("data")
            if not isinstance(data, dict):
                return self._json({"ok": False, "msg": "expected a data object"}, 400)
            try:
                rev = write_world(data)
            except WorldUnavailable:
                return self._json({"ok": False, "msg": "database unavailable"}, 503)
            return self._json({"ok": True, "rev": rev})

        if path == "/setup-mail":
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            data = self._body()
            host = str(data.get("host") or "").strip()
            user = str(data.get("user") or "").strip()
            password = str(data.get("password") or "")
            topic = str(data.get("ntfy") or "").strip()
            try:
                port = int(data.get("port") or 587)
            except (TypeError, ValueError):
                port = 587
            # a topic alone is a complete delivery route; drop a half-filled mailbox
            if topic and not (host and user and password):
                host, user, password = "", "", ""
            google_only = bool(str(data.get("google_client_id") or "").strip())
            if not topic and not google_only and not (host and user and password):
                return self._json({
                    "ok": False,
                    "msg": "Give a mailbox with its app password, an ntfy topic, or a Google client ID",
                }, 400)

            cfg = {}
            google_check = {"known": None, "note": ""}
            if CONFIG_PATH.exists():
                try:
                    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
                except Exception:                     # noqa: BLE001
                    cfg = {}
            if host and user and password:
                cfg.update({
                    "host": host,
                    "port": port,
                    "tls": port != 465,
                    "user": user,
                    "password": password,
                    "from": str(data.get("from") or "").strip() or f"CampusLoop <{user}>",
                })
            else:
                for key in ("host", "port", "tls", "user", "password", "from"):
                    cfg.pop(key, None)
            if "ntfy" in data:
                if topic:
                    cfg["ntfy"] = topic
                else:
                    cfg.pop("ntfy", None)
            if "copy_to" in data:
                copy_to = str(data.get("copy_to") or "").strip()
                if copy_to:
                    cfg["copy_to"] = copy_to
                else:
                    cfg.pop("copy_to", None)
            if "google_client_id" in data:
                gid = str(data.get("google_client_id") or "").strip()
                if gid:
                    cfg["google_client_id"] = gid
                else:
                    cfg.pop("google_client_id", None)
                if gid:
                    known, why_not = google_client_check(gid)
                    google_check["known"] = known
                    google_check["note"] = why_not
                    print(f"[google] client id check: {known} {why_not}".strip())
            if "google_domains" in data:
                raw = str(data.get("google_domains") or "")
                parts = [d.strip().lower() for d in raw.replace(";", ",").split(",")]
                parts = [d for d in parts if d]
                if parts:
                    cfg["google_domains"] = parts
                else:
                    cfg.pop("google_domains", None)
            if "google_origins" in data:
                raw = str(data.get("google_origins") or "")
                parts = [o.strip().rstrip("/").lower() for o in raw.replace(";", ",").split(",")]
                parts = [o for o in parts if o]
                if parts:
                    cfg["google_origins"] = parts
                else:
                    cfg.pop("google_origins", None)
            write_mail_config(cfg)

            result = {"ok": True, "mail": dict(MAIL), "sent": False, "msg": "",
                      "google_known": google_check["known"]}
            result["mail"].pop("password", None)
            to_addr = str(data.get("test_to") or "").strip() or user
            if not MAIL["enabled"] and not ntfy_target():
                result["msg"] = "Saved. No mailbox and no push topic, so sign-in codes appear on screen."
                if google_client_id():
                    result["msg"] += " Google sign-in is configured."
                if google_check["note"]:
                    result["msg"] += " " + google_check["note"]
                return self._json(result)
            if not MAIL["enabled"] and ntfy_target():
                if push_code(to_addr or "you", "123456"):
                    result["sent"] = True
                    result["msg"] = (
                        "Saved. A test code went to the ntfy topic - check the phone or https://ntfy.sh/"
                        + ntfy_target().rsplit("/", 1)[-1]
                    )
                else:
                    result["msg"] = "Saved, but the ntfy topic did not accept the test."
                if google_check["note"]:
                    result["msg"] += " " + google_check["note"]
                return self._json(result)
            try:
                send_test(to_addr)
                result["sent"] = True
                result["msg"] = f"Saved. A test message is on its way to {to_addr}."
            except Exception as exc:                  # noqa: BLE001
                result["msg"] = "Saved, but the test message failed. " + explain_mail_error(exc)
                print(f"[mail] test failed: {exc}")
            if google_check["note"]:
                result["msg"] += " " + google_check["note"]
            return self._json(result)

        if path == "/api/mail/test":
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            refresh_mail()
            if not MAIL["enabled"]:
                return self._json({
                    "ok": False,
                    "msg": f"No mailbox configured. Put host, user and password in {CONFIG_PATH.name}.",
                    "mail": mail_public(),
                }, 400)
            to_addr = str(self._body().get("to") or "").strip() or MAIL["user"]
            try:
                send_test(to_addr)
                print(f"[mail] test message sent to {to_addr}")
                return self._json({
                    "ok": True,
                    "sent": True,
                    "to": to_addr,
                    "msg": f"Sent. Check {to_addr} (and the spam folder).",
                    "mail": mail_public(),
                })
            except Exception as exc:                  # noqa: BLE001
                print(f"[mail] test failed: {exc}")
                return self._json({
                    "ok": False,
                    "sent": False,
                    "to": to_addr,
                    "msg": explain_mail_error(exc),
                    "mail": mail_public(),
                })

        if path == "/api/google/check":
            # Ask Google about a client id without writing it to disk, so the
            # form can warn before saving a typo that would fail at the popup.
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            cid = str(self._body().get("client_id") or google_client_id()).strip()
            known, note = google_client_check(cid)
            return self._json({"ok": True, "known": known, "note": note, "client_id": cid})

        if path == "/api/google":
            token = str(self._body().get("credential") or "").strip()
            if not token:
                return self._json({"ok": False, "msg": "No Google credential sent"}, 400)
            profile, why = verify_google_id_token(token)
            if not profile:
                print(f"[google] rejected: {why}")
                return self._json({"ok": False, "msg": why}, 400)
            print(f"[google] verified {profile['email']}")
            return self._json({"ok": True, "profile": profile})

        if path == "/api/google/simulate":
            # Demo doorway: only while no real client id exists, and only here.
            if google_client_id():
                return self._json({
                    "ok": False,
                    "msg": "Google sign-in is configured - use the real button",
                }, 400)
            if not self._is_local():
                return self._json({"ok": False, "msg": "local access only"}, 403)
            want = str(self._body().get("email") or "").strip().lower()
            if want and not google_domain_ok(want):
                allowed = " or ".join(google_domains())
                return self._json({
                    "ok": False,
                    "msg": f"{want} is not a campus mailbox - CampusLoop accepts {allowed}",
                }, 400)
            email = want or "demo.student" + STUDENT_DOMAIN
            name = email.split("@")[0].replace(".", " ").replace("_", " ").title()
            print(f"[google] simulated sign-in for {email}")
            return self._json({
                "ok": True,
                "simulated": True,
                "profile": {"email": email, "name": name, "picture": "", "sub": "demo-" + email},
            })

        if path == "/api/otp":
            data = self._body()
            email = clean_email(data.get("email"))
            if not email:
                return self._json(
                    {"ok": False, "msg": f"Only {STUDENT_DOMAIN} addresses are accepted"}, 400
                )

            now = time.time()
            prev = CODES.get(email)
            if prev and now - prev.get("sent_at", 0) < RESEND_GAP:
                wait = int(RESEND_GAP - (now - prev["sent_at"])) + 1
                return self._json(
                    {"ok": False, "msg": f"Wait {wait}s before asking for another code"}, 429
                )

            code = f"{random.randint(0, 999999):06d}"
            CODES[email] = {"code": code, "at": now, "sent_at": now, "tries": 0}

            sent = send_mail(email, code)
            via = "mail" if sent else ""
            if not sent and push_code(email, code):
                sent, via = True, "push"
            if sent:
                print(f"[code] delivered to {email} via {via}")
                return self._json({"ok": True, "sent": True, "via": via})

            print(f"[mail] not delivered - {email} code is {code}")
            return self._json({
                "ok": True,
                "sent": False,
                "dev_code": code,
                "problem": MAIL_STATE["error"] or "",
            })

        if path == "/api/otp/verify":
            data = self._body()
            email = clean_email(data.get("email"))
            code = str(data.get("code") or "").strip()
            if not email:
                return self._json({"ok": False, "msg": "Unknown address"}, 400)

            rec = CODES.get(email)
            if not rec:
                return self._json({"ok": False, "msg": "Send a code first"}, 400)
            if time.time() - rec["at"] > CODE_TTL:
                CODES.pop(email, None)
                return self._json(
                    {"ok": False, "msg": "That code has expired - send a new one"}, 400
                )
            if rec["tries"] >= MAX_TRIES:
                CODES.pop(email, None)
                return self._json(
                    {"ok": False, "msg": "Too many attempts - send a new code"}, 429
                )
            if code != rec["code"]:
                rec["tries"] += 1
                left = MAX_TRIES - rec["tries"]
                return self._json({"ok": False, "msg": f"Wrong code - {left} attempts left"}, 400)

            CODES.pop(email, None)
            return self._json({"ok": True})

        if path == "/api/health":
            return self._json({
                "ok": True,
                "mail": mail_usable(),
                "mail_error": MAIL_STATE["error"],
                "push": bool(ntfy_target()),
            })

        self._json({"ok": False, "msg": "Unknown endpoint"}, 404)


def mail_banner():
    """One line for the console: what will actually deliver the codes."""
    refresh_mail()
    if MAIL["enabled"]:
        return "SMTP " + str(MAIL["host"])
    if ntfy_target():
        return "no mailbox - codes are pushed to " + ntfy_target()
    return "not configured - codes appear on screen"


def main():
    port = 8000
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            print(f"Not a port: {sys.argv[1]}")
            return 1

    if not (WEB_ROOT / "index.html").exists():
        print(f"prototype/index.html is missing under {ROOT}")
        return 1

    print(f"CampusLoop - serving {WEB_ROOT}")
    if DATABASE_URL:
        # Stop here rather than run without storage: a failed deploy is visible,
        # listings that quietly vanish are not.
        for attempt in range(1, 4):
            try:
                init_world_db()
                break
            except Exception as exc:                  # noqa: BLE001
                print(f"[world] database not ready ({attempt}/3): {type(exc).__name__}")
                if attempt == 3:
                    print("Check DATABASE_URL, and that requirements.txt was installed.")
                    return 1
                time.sleep(2)
        print(f"world       - Postgres (rev {WORLD_CACHE['rev']})")
    else:
        print(f"world       - {WORLD_PATH}")
    print(f"mail        - {mail_banner()}")
    print(f"open        - http://localhost:{port}/")
    try:
        server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    except OSError as exc:
        print(f"port {port} is not free ({exc}). Try: python server.py {port + 1}")
        return 1
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
