/* Screenshots for the account screen and the new manage-row verbs. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9345;
const BASE = 'file:///D:/Workspace/Project_Management/example_html/prototype/index.html';
const OUT = path.resolve(__dirname);
const PROFILE = path.join(process.env.TEMP, 'cdp_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getTarget() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page;
    } catch (e) {}
    await sleep(250);
  }
  throw new Error('no devtools');
}

(async () => {
  const child = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--disable-crashpad', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
    '--window-size=1400,1000', BASE + '#/me'], { stdio: 'ignore' });
  let ws;
  try {
    const target = await getTarget();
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
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    const shot = async (name) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const p = path.join(OUT, name);
      fs.writeFileSync(p, Buffer.from(r.result.data, 'base64'));
      console.log('saved', name, fs.statSync(p).size);
    };
    const mobile = process.argv[2] === 'mobile';
    const suffix = mobile ? '_m' : '';

    await send('Page.enable'); await send('Runtime.enable');
    if (mobile) await send('Emulation.setDeviceMetricsOverride',
      { width: 504, height: 1000, deviceScaleFactor: 2, mobile: true });

    await send('Page.navigate', { url: BASE + '#/me' });
    await sleep(1800);
    await shot('acct_page' + suffix + '.png');

    /* one sold row so the Relist button is visible next to the live ones */
    await evaluate(`(() => {
      const db = window.__test.state();
      const mine = db.items.filter(i => i.sellerId === db.sessionUserId && i.status === 'ACTIVE');
      if (mine[1]) mine[1].status = 'SOLD';
      if (mine[2]) mine[2].status = 'HIDDEN';
      window.__renderForTest();
    })()`);
    await send('Page.navigate', { url: BASE + '#/me/items' });
    await sleep(1200);
    await evaluate(`(() => {
      const db = window.__test.state();
      const mine = db.items.filter(i => i.sellerId === db.sessionUserId && i.status === 'ACTIVE');
      if (mine[1]) mine[1].status = 'SOLD';
      if (mine[2]) mine[2].status = 'HIDDEN';
      window.__renderForTest();
    })()`);
    await sleep(400);
    await shot('acct_manage' + suffix + '.png');

    /* signed out: header shows Sign in, and the door is the login page */
    await evaluate(`(() => {
      const db = window.__test.state(); db.sessionUserId = null;
      localStorage.setItem('campusloop.v1', JSON.stringify(db));
    })()`);
    await send('Page.navigate', { url: BASE + '#/me' });
    await sleep(1400);
    console.log('hash after signed-out visit to #/me:', await evaluate('location.hash'));
    await shot('acct_login' + suffix + '.png');
  } catch (e) {
    console.error('ERR', e.message);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
    setTimeout(() => process.exit(0), 250);
  }
})();