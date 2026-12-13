/* Type into the composer with real input events and capture a screenshot. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9338;
const BASE = 'file:///D:/Workspace/Project_Management/example_html/prototype/index.html';
const PROFILE = path.join(process.env.TEMP, 'cdp_' + Date.now());
const OUT = process.argv[2] || path.resolve(__dirname, 'chat_typed.png');
const HASH = process.argv[3] || '#/chat/c1';
const TEXT = process.argv[4] || 'Is the desk still free? I can collect tonight.';
const SIZE = (process.argv[5] || '1400,900').split(',').map(Number);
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
  const child = spawn(EDGE, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--disable-crashpad', `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`, `--window-size=${SIZE[0]},${SIZE[1]}`, BASE + HASH,
  ], { stdio: 'ignore' });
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
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
      return r.result && r.result.result ? r.result.result.value : undefined;
    };

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: BASE + HASH });
    await sleep(1700);

    const box = await evaluate(`(() => { const el = document.getElementById('chatInput');
      if (!el) return null; const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (!box) throw new Error('no composer');

    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y, button: 'none', clickCount: 0 });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await sleep(200);
    await send('Input.insertText', { text: TEXT });
    await sleep(400);

    console.log('focused:', await evaluate("document.activeElement && document.activeElement.id"));
    console.log('value:', JSON.stringify(await evaluate("document.getElementById('chatInput').value")));

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(OUT, Buffer.from(shot.result.data, 'base64'));
    console.log('saved:', OUT, fs.statSync(OUT).size);
  } catch (e) {
    console.error('ERR', e.message);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
    setTimeout(() => process.exit(0), 300);
  }
})();