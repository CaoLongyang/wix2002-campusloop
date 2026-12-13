/* Screenshots of the Google profile step and the resulting account page.
   Run: node _tools/shot_google.js [mobile]
   The face is real pixels, so a portrait avatar is what proves the header and
   the account head actually render an <img> rather than the old initials. */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9391;
const BASE = 'file:///D:/Workspace/Project_Management/example_html/prototype/index.html';
const OUT = path.resolve(__dirname);
const PROFILE = path.join(process.env.TEMP, 'cdp_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* a 96x96 portrait: a lilac disc with a white head-and-shoulders shape */
const FACE = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96">' +
  '<rect width="96" height="96" fill="#6F63A8"/>' +
  '<circle cx="48" cy="38" r="17" fill="#FFFCF6"/>' +
  '<path d="M18 96c0-17 13-27 30-27s30 10 30 27z" fill="#FFFCF6"/></svg>');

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
    '--window-size=1400,1000', BASE + '#/login'], { stdio: 'ignore' });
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
      const d = r.result;
      if (d && d.exceptionDetails) {
        const why = (d.exceptionDetails.exception && (d.exceptionDetails.exception.description || d.exceptionDetails.exception.value))
          || d.exceptionDetails.text;
        throw new Error('evaluate failed: ' + why);
      }
      return d && d.result ? d.result.value : undefined;
    };
    const shot = async (name) => {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      const p = path.join(OUT, name.endsWith('.png') ? name : name + '.png');
      fs.writeFileSync(p, Buffer.from(r.result.data, 'base64'));
      console.log('saved', path.basename(p), fs.statSync(p).size);
    };

    const mobile = process.argv[2] === 'mobile';
    const suffix = mobile ? '_m' : '';
    await send('Page.enable'); await send('Runtime.enable');
    if (mobile) await send('Emulation.setDeviceMetricsOverride',
      { width: 504, height: 1000, deviceScaleFactor: 2, mobile: true });
    await sleep(1600);

    /* walk the door the way a real Google callback does: one profile in, an
       account made from it, and the edit page waiting */
    await shot('google_login' + suffix);
    await evaluate(`(() => {
      window.__test.afterGoogle({
        email: 'zara.ikhwan@siswa.um.edu.my',
        name: 'Zara Ikhwan',
        picture: ${JSON.stringify(FACE)},
        sub: '110169484474386276334',
      });
    })()`);
    await sleep(900);
    await shot('google_profile' + suffix);
    console.log('signed in as:', await evaluate('window.__test.state().sessionUserId'));
    console.log('landed on:', await evaluate('location.hash'));

    await evaluate("document.querySelector('#profileEditForm button[type=submit]').click()");
    await sleep(900);
    await shot('google_home' + suffix);
    console.log('after save:', await evaluate('location.hash'));

    await evaluate("location.hash = '#/me'");
    await sleep(900);
    await shot('google_account' + suffix);
    console.log('avatar tag:', await evaluate(
      "(() => { const a = document.querySelector('.account-avatar'); return a ? a.innerHTML.slice(0, 60) : ''; })()"));
    console.log('nav avatar:', await evaluate(
      "(() => { const a = document.querySelector('#navAvatar'); return a ? a.innerHTML.slice(0, 60) : ''; })()"));
    console.log('provider:', await evaluate(
      "(() => { const p = document.querySelector('.account-provider'); return p ? p.textContent.trim() : ''; })()"));
    console.log('danger:', await evaluate(
      "(() => { const d = document.querySelector('.account-danger-s'); return d ? d.textContent.replace(/\\s+/g, ' ').trim() : ''; })()"));

    await evaluate("location.hash = '#/me/edit'");
    await sleep(800);
    await shot('google_edit' + suffix);
    console.log('edit name:', await evaluate(
      "(document.querySelector('#editName') || {}).value || ''"));
  } finally {
    if (ws) ws.close();
    child.kill();
  }
})();
