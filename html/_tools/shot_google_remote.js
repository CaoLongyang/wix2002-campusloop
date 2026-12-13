/* Screenshot the sign-in card's email step as a tunnel visitor sees it: the
   server withholds the stand-in Google doorway from forwarded requests, so the
   card must explain that instead of drawing a button that cannot work.
   Usage: node _tools/shot_google_remote.js [url] [suffix] */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const HERE = __dirname;
const PORT = 9393;
const APP = process.argv[2] || 'http://127.0.0.1:8000/';
const SUFFIX = process.argv[3] || '_remote';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const profile = path.join(process.env.TEMP || '.', 'edge-googleremote-' + Date.now());
  const child = spawn(EDGE, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    '--user-data-dir=' + profile,
    '--no-first-run',
    '--disable-gpu',
    '--window-size=1400,1000',
    'about:blank',
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 60; i++) {
    await sleep(300);
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await res.json();
      if (j.webSocketDebuggerUrl) { wsUrl = j.webSocketDebuggerUrl; break; }
    } catch (e) { /* not up yet */ }
  }
  if (!wsUrl) { child.kill(); throw new Error('CDP did not come up'); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params, sessionId }));
  });

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, sessionId);

  await S('Page.enable');
  await S('Runtime.enable');
  await S('Page.navigate', { url: APP + '#/login' });
  await sleep(2800);

  const evaluate = async (expr) => {
    const out = await S('Runtime.evaluate', {
      expression: expr, returnByValue: true, awaitPromise: true,
    });
    if (out.exceptionDetails) {
      const d = out.exceptionDetails;
      const detail = (d.exception && (d.exception.description || d.exception.value)) || d.text;
      throw new Error('evaluate failed: ' + detail + '\n  expr: ' + expr.slice(0, 160));
    }
    return out.result.value;
  };

  const shot = async (name) => {
    const { data } = await S('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(HERE, name), Buffer.from(data, 'base64'));
    console.log('  wrote ' + name);
  };

  const text = (sel) => `(() => {
    const el = document.querySelector(${JSON.stringify(sel)});
    return el ? el.textContent.replace(/\\s+/g, ' ').trim() : '';
  })()`;

  const state = {
    servedFrom: await evaluate('location.origin'),
    demoButton: await evaluate("!!document.querySelector('#googleDemo')"),
    googleSlot: await evaluate("!!document.querySelector('#googleButton')"),
    note: await evaluate(text('.google-block .auth-note')),
    hint: await evaluate(text('.google-hint')),
    cfg: await evaluate('window.__test.google()'),
  };
  console.log(JSON.stringify(state, null, 2));

  await shot('tunnel_google_card' + SUFFIX + '.png');

  await S('Emulation.setDeviceMetricsOverride', {
    width: 504, height: 1000, deviceScaleFactor: 2, mobile: true,
  });
  await sleep(600);
  await shot('tunnel_google_card_m' + SUFFIX + '.png');

  ws.close();
  child.kill();
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
