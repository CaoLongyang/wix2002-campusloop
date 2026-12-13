/* Screenshot of the publish form with cents in the price, signed in.
   Run: node _tools/shot_price.js [mobile] */
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9391;
const BASE = 'http://127.0.0.1:8000/';
const OUT = __dirname;
const PROFILE = path.join(process.env.TEMP, 'cdp_shot_price_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mobile = process.argv[2] === 'mobile';

(async () => {
  const child = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--disable-crashpad', `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`, `--window-size=${mobile ? 530 : 1400},1000`,
    BASE + '#/',
  ], { stdio: 'ignore' });

  try {
    let target = null;
    for (let i = 0; i < 80 && !target; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch (e) {}
      if (!target) await sleep(250);
    }
    const ws = new WebSocket(target.webSocketDebuggerUrl);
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

    await send('Page.enable');
    await send('Runtime.enable');
    if (mobile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: 504, height: 1000, deviceScaleFactor: 2, mobile: true,
      });
    }
    await sleep(1600);
    await evaluate("window.__test.signIn('u2')");
    await sleep(400);
    await evaluate("location.hash = '#/publish'");
    await sleep(1200);
    await evaluate(`(() => {
      const set = (id, v) => {
        const el = document.getElementById(id);
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      set('pTitle', 'IKEA study desk, white 100x60');
      set('pPrice', '45.50');
      set('pWas', '179.90');
      set('pDesc', 'Used for one semester. Small scratch on the top surface, otherwise solid. Disassembles flat and fits in a car boot.');
    })()`);
    await sleep(400);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    require('fs').writeFileSync(
      path.join(OUT, 'price_field' + (mobile ? '_m' : '') + '.png'),
      Buffer.from(shot.result.data, 'base64'));
    console.log('saved price_field' + (mobile ? '_m' : '') + '.png');
    ws.close();
  } finally {
    try { child.kill(); } catch (e) {}
  }
})();
