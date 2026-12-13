/* Walk the live tunnel in a real browser: the public URL, the login card, a
   listing, a chat, and the signed-in account page. Proves the deployed site
   works for a stranger, not just the machine that serves it.

     node shot_tunnel.js [mobile]

   Sign-in itself is Google-only now, and Google was told about
   http://localhost:8000 and http://127.0.0.1:8000 — not about this random
   trycloudflare host. So the public login card explains that instead of
   drawing a button that would fail on click; the screenshots that need a
   session use window.__test.signIn(), which is the same hook the other
   suites use. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9391;
const BASE = process.env.CAMPUSLOOP_URL || 'https://sales-inputs-finally-freedom.trycloudflare.com';
const OUT = 'D:\\Workspace\\Project_Management\\example_html\\_tools';
const PROFILE = path.join(process.env.TEMP, 'shot_tunnel_' + Date.now());
const mobile = process.argv[2] === 'mobile';
const suffix = mobile ? '_m' : '';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const child = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--disable-crashpad', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
    '--window-size=1400,900', BASE + '/'], { stdio: 'ignore' });
  let ws;
  try {
    let target;
    for (let i = 0; i < 80; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
        if (target) break;
      } catch (e) {}
      await sleep(250);
    }
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const pending = new Map();
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    };
    const send = (method, params = {}) => new Promise(res => {
      const myId = ++id; pending.set(myId, res);
      ws.send(JSON.stringify({ id: myId, method, params }));
    });
    const evaluate = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    const shot = async name => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, name), Buffer.from(r.result.data, 'base64'));
      console.log('saved ' + name + ' ' + fs.statSync(path.join(OUT, name)).size);
    };
    const go = async hash => { await send('Page.navigate', { url: BASE + hash }); await sleep(1600); };

    await send('Page.enable'); await send('Runtime.enable');
    if (mobile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: 504, height: 900, deviceScaleFactor: 2, mobile: true,
      });
    }
    await sleep(2500);

    const proto = await evaluate("location.protocol");
    const host = await evaluate("location.host");
    console.log('serving ' + proto + '//' + host);

    /* 1. the home page, as a stranger sees it */
    await go('#/');
    await shot('tunnel_home' + suffix + '.png');

    /* 2. the login page: Google only, and this host is not a registered one */
    await go('#/login');
    const note = await evaluate("(document.querySelector('.auth-note') || {}).textContent || ''");
    console.log('login note: ' + note.replace(/\s+/g, ' ').trim().slice(0, 160));
    await shot('tunnel_login' + suffix + '.png');

    /* 3. a session, so the rest of the walk has one. The Google button needs
          an origin Google was told about, and this trycloudflare host is not
          one of them, so use the same hook the other suites use. */
    await evaluate("window.__test.signIn('u2')");
    await sleep(800);
    const session = await evaluate("window.__test.state().sessionUserId");
    console.log('signed in as ' + session);
    await shot('tunnel_signed_in' + suffix + '.png');

    /* 4. a listing, and the account page */
    await go('#/item/i1');
    await shot('tunnel_item' + suffix + '.png');
    await go('#/me');
    await sleep(700);
    await shot('tunnel_account' + suffix + '.png');

    /* 5. a chat, to prove the shared world travelled through the tunnel */
    await go('#/messages');
    await shot('tunnel_messages' + suffix + '.png');
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
  }
  process.exit(0);
})();
