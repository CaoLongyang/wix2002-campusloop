/* Screenshots of the Delete button and the armed row, desktop and phone. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = __dirname;
const PORT = 9401;
const BASE = 'http://127.0.0.1:8000/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Page {
  constructor() { this.profile = path.join(os.tmpdir(), 'cdp_shot_' + Date.now()); }

  async open(url) {
    this.child = spawn(EDGE, [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
      '--disable-crashpad', `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${this.profile}`, '--window-size=1400,1000', url,
    ], { stdio: 'ignore' });
    let target = null;
    for (let i = 0; i < 80 && !target; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
      } catch (e) {}
      if (!target) await sleep(250);
    }
    this.ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.id = 0; this.pending = new Map();
    this.ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
    };
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await sleep(1400);
  }

  send(method, params = {}) {
    return new Promise(res => {
      const id = ++this.id;
      this.pending.set(id, res);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  }

  async shot(name) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    const buf = Buffer.from(r.result.data, 'base64');
    fs.writeFileSync(path.join(OUT, name), buf);
    console.log('saved ' + name + ' ' + buf.length);
  }
}

(async () => {
  const p = new Page();
  try {
    await p.open(BASE + '#/');
    await p.evaluate("window.__test.signIn('u2')");
    await sleep(500);
    await p.evaluate("location.hash = '#/me/items'");
    await sleep(1000);
    await p.shot('del_list.png');

    await p.evaluate("document.querySelector('[data-del]').click()");
    await sleep(500);
    await p.evaluate("document.querySelector('.manage-row.is-confirming').scrollIntoView({ block: 'center' })");
    await sleep(400);
    await p.shot('del_armed.png');

    /* phone */
    await p.evaluate("document.querySelector('[data-del-no]').click()");
    await sleep(400);
    await p.send('Emulation.setDeviceMetricsOverride', {
      width: 504, height: 1000, deviceScaleFactor: 2, mobile: true,
    });
    await sleep(600);
    await p.evaluate("window.scrollTo(0, 0); location.hash = '#/me/items'");
    await sleep(900);
    await p.shot('del_list_m.png');
    await p.evaluate("document.querySelector('[data-del]').click()");
    await sleep(500);
    await p.evaluate("document.querySelector('.manage-row.is-confirming').scrollIntoView({ block: 'center' })");
    await sleep(400);
    await p.shot('del_armed_m.png');
  } finally {
    p.ws && p.ws.close();
    p.child && p.child.kill();
  }
})();
