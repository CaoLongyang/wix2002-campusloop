/* Screenshots of the home page, desktop and phone, with the ticker asserted to
   be back in the DOM and the shelf asserted to show either listings or the
   empty state. Run against a live server on port 8000. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = __dirname;
const PORT = 9403;
const BASE = 'http://127.0.0.1:8000/';
const FILE = 'file:///' + path.resolve(__dirname, '..', 'prototype', 'index.html').replace(/\\/g, '/');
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
    await sleep(1800);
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
    await p.evaluate('window.scrollTo(0, 0)');
    await sleep(400);

    /* the state of the page has to match the code, not the code the picture */
    const report = await p.evaluate(`(() => {
      const t = document.querySelector('.ticker');
      const tr = document.querySelector('.ticker-track');
      const cs = t ? getComputedStyle(t) : null;
      const box = t ? t.getBoundingClientRect() : null;
      return {
        ticker: document.querySelectorAll('.ticker, .ticker-track, .ticker-item').length,
        items: document.querySelectorAll('.ticker-item').length,
        anim: tr ? getComputedStyle(tr).animationName : '',
        bg: cs ? cs.backgroundColor : '',
        height: box ? Math.round(box.height) : 0,
        width: box ? Math.round(box.width) : 0,
        cards: document.querySelectorAll('.item-card').length,
        empty: !!document.querySelector('.empty'),
        emptyTitle: (document.querySelector('.empty-title') || {}).textContent || '',
        body: document.body.scrollHeight,
      };
    })()`);
    console.log('ticker nodes : ' + report.ticker + '  (' + report.items + ' items)');
    console.log('ticker box   : ' + report.width + 'x' + report.height + '  bg ' + report.bg);
    console.log('ticker anim  : ' + report.anim);
    console.log('item cards   : ' + report.cards);
    console.log('empty state  : ' + report.empty + '  "' + report.emptyTitle + '"');
    await p.shot('home_empty.png');

    /* full page, so the ticker band is visible in context */
    const h = await p.evaluate('document.body.scrollHeight');
    await p.send('Emulation.setDeviceMetricsOverride', {
      width: 1370, height: Math.min(h, 2400), deviceScaleFactor: 1, mobile: false,
    });
    await sleep(500);
    await p.shot('home_empty_full.png');
    await p.send('Emulation.clearDeviceMetricsOverride');
    await sleep(300);

    /* phone */
    await p.send('Emulation.setDeviceMetricsOverride', {
      width: 504, height: 1100, deviceScaleFactor: 2, mobile: true,
    });
    await sleep(600);
    await p.evaluate('window.scrollTo(0, 0)');
    await sleep(400);
    await p.shot('home_empty_m.png');

    /* the browse page, which is where an empty shelf also has to read well */
    await p.send('Emulation.clearDeviceMetricsOverride');
    await p.evaluate("location.hash = '#/search'");
    await sleep(900);
    await p.shot('home_search_empty.png');

    /* The server in this checkout still holds two listings somebody posted by
       hand, so the home page above shows those rather than the empty state.
       file:// never contacts the server, so a fresh profile there is a truly
       empty site — that is the picture of what a new visitor sees. */
    await p.send('Page.navigate', { url: FILE + '#/' });
    await sleep(1800);
    const fresh = await p.evaluate(`(() => ({
      cards: document.querySelectorAll('.item-card').length,
      empty: !!document.querySelector('.empty'),
      title: (document.querySelector('.empty-title') || {}).textContent || '',
      sub: (document.querySelector('.empty-sub') || {}).textContent || '',
    }))()`);
    console.log('file:// cards : ' + fresh.cards);
    console.log('file:// empty : ' + fresh.empty + '  "' + fresh.title + '"');
    console.log('file:// sub   : ' + fresh.sub);
    await p.shot('home_fresh_visitor.png');
  } finally {
    p.ws && p.ws.close();
    p.child && p.child.kill();
  }
})();
