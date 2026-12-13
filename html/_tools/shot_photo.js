/* Screenshot the publish page with a photo attached, and the listing it creates. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9343;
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
    '--window-size=1400,1000', BASE + '#/publish'], { stdio: 'ignore' });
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
    const shot = async (name, opts) => {
      const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, opts || {}));
      const p = path.join(OUT, name);
      fs.writeFileSync(p, Buffer.from(r.result.data, 'base64'));
      console.log('saved', name, fs.statSync(p).size);
    };
    const setFiles = async (files) => {
      const doc = await send('DOM.getDocument', { depth: -1 });
      const q = await send('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#pPhoto' });
      await send('DOM.setFileInputFiles', { nodeId: q.result.nodeId, files });
      await sleep(1100);
    };

    await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable');
    const mobile = process.argv[2] === 'mobile';
    if (mobile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: 504, height: 900, deviceScaleFactor: 2, mobile: true,
      });
    }
    const suffix = mobile ? '_m' : '';
    await send('Page.navigate', { url: BASE + '#/publish' });
    await sleep(1900);

    await evaluate(`(() => {
      document.getElementById('pTitle').value = 'IKEA study desk, white 100×60';
      document.getElementById('pPrice').value = '45';
      document.getElementById('pWas').value = '179';
      document.getElementById('pDesc').value = 'Used for one semester. Small scratch on the top surface, otherwise solid. Disassembles flat and fits in a car boot.';
      ['pTitle','pPrice','pWas','pDesc'].forEach(id =>
        document.getElementById(id).dispatchEvent(new Event('input', { bubbles: true })));
    })()`);
    await setFiles([path.join(OUT, 'fixtures', 'desk.png'), path.join(OUT, 'fixtures', 'lamp.jpg')]);
    await sleep(400);
    await shot('photo_publish' + suffix + '.png');

    /* scroll the upload control into view for a second frame */
    await evaluate(`document.getElementById('photoDrop').scrollIntoView({ block: 'center' })`);
    await sleep(400);
    await shot('photo_upload' + suffix + '.png');

    /* publish and capture the listing it produced */
    await evaluate(`(() => {
      document.getElementById('publishForm')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    })()`);
    await sleep(1000);
    console.log('hash:', await evaluate('location.hash'));
    await shot('photo_listing' + suffix + '.png');

    /* the manage page row */
    await send('Page.navigate', { url: BASE + '#/me/items' });
    await sleep(1400);
    await shot('photo_manage' + suffix + '.png');
  } catch (e) {
    console.error('ERR', e.message);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
    setTimeout(() => process.exit(0), 250);
  }
})();