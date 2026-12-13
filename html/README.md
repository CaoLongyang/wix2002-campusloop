# CampusLoop — UM student reuse platform (WIX2002)

A working prototype of a campus marketplace for Universiti Malaya students: post an
item, browse, chat, place an order, report a listing. The UI is a single-page app
served as plain files; the API is one dependency-free Python file that keeps world
state in a JSON file next to it.

- **Front end** — `prototype/index.html` + `app.js` + `styles.css`, hash routing
  (`#/`, `#/search`, `#/item/:id`, `#/publish`, `#/messages`, `#/me`, `#/login`, …).
  Fonts are bundled under `prototype/fonts/`, so the page looks the same offline.
- **Back end** — `server.py`, Python 3 standard library only (`http.server`).
  No pip install, no database, no framework.
- **State** — `data.json`, written atomically on every change. It does not exist in
  the repo; the first request that changes something creates it.

## Run it locally

```bash
python server.py          # http://localhost:8000
python server.py 8080     # explicit port
```

On Windows you can double-click `启动服务器.cmd`, which does the same thing. The
server prints the world file it is using, so two copies never fight over state.

## Put it on the internet (demo only)

`tunnel.ps1` / `公网上线.cmd` starts the server and a Cloudflare quick tunnel, then
prints a public `https://….trycloudflare.com` address anyone can open.

The tunnel binary is **not** committed (55 MB). Fetch it once:

```
https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
```

and save it as `_tools/cloudflared.exe`. A quick tunnel gets a new random hostname
every run and has no uptime guarantee — fine for a demo, not for a link that must
open next month. For a stable address, use a named Cloudflare tunnel or any host
that serves static files plus the Python API.

## Sign-in

Sign-in is **Google-only**. Set the OAuth client in `mail.config.json`:

```json
{
  "google_client_id": "…apps.googleusercontent.com",
  "google_origins": ["http://localhost:8000", "https://your-tunnel-host"]
}
```

In Google Cloud Console, create an OAuth client of type *Web application* and add
each origin you actually serve from. An origin that is not listed fails with
`origin_mismatch` — this is the one thing that breaks when the tunnel hostname
changes, and the `/setup-mail` page states the exact value to paste.

To supply the same credential without editing a file:

```bash
set CAMPUSLOOP_GOOGLE_CLIENT_ID=…apps.googleusercontent.com
set CAMPUSLOOP_PUBLIC_URL=https://your-host
```

## Email codes

Email delivery is optional and off by default. Copy the example and fill in a real
mailbox:

```
copy mail.config.example.json mail.config.json
```

Gmail needs an **App Password**, QQ Mail an 授权码, 163 a 客户端授权密码 — a normal
login password is always rejected. The server re-reads the file whenever its mtime
changes, so no restart is needed. With no mailbox configured, sign-in codes are
echoed on the page instead, which keeps the prototype usable offline.

`/setup-mail` is a local-only configuration page; the tunnel refuses it.

## Files

| Path | What it is |
| --- | --- |
| `server.py` | API, static file serving, Google token check, mail sending |
| `prototype/` | The whole front end incl. bundled fonts |
| `logo/` | Brand marks and export assets (not needed at runtime) |
| `serve.ps1`, `启动服务器.cmd` | Start the server on 8000 |
| `tunnel.ps1`, `公网上线.cmd` | Start server + public tunnel |
| `setup_mail.py`, `setup_mail.cmd` | Write `mail.config.json` from prompts |
| `mail_test.py` | Send one test message and report the SMTP verdict |
| `mail.config.example.json` | Template — copy to `mail.config.json` |
| `_tools/` | Browser and Python test suites, image fixtures |
| `测试实例.md` | Test notes and the screens each suite pins down |

## Tests

The suites drive a real headless Edge over CDP (no Playwright, no npm install), so
they need Windows, Edge, Node.js and Python on PATH.

```powershell
pwsh -File _tools\run_all.ps1               # everything
pwsh -File _tools\run_all.ps1 -SkipBrowser  # Python suites only
node _tools\test_routes.js                  # one suite
```

`run_all.ps1` prints a PASS/FAIL line per suite and exits non-zero if any failed.
`shot_*.js` write screenshots into `_tools/` for eyeballing layout regressions.

## Known limits

- `data.json` is the single source of truth; there is no concurrent-write conflict
  handling beyond a process-wide lock, which is fine for one demo server and not
  for more.
- No listing images are stored — the photo upload step validates and previews, then
  keeps the data URL in the item record.
- Google sign-in depends on the origin being registered; nothing is verified
  server-side for the static pages themselves.
- The tunnel hostname changes on every restart.

## Data and privacy

`data.json` and `mail.config.json` are git-ignored on purpose: the first holds real
user records, the second holds a mailbox password. If you need a demo dataset,
create it through the UI rather than committing someone's state.
