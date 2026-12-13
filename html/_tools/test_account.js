/* Real-browser regression for sign in / sign out and the listing buttons.

   Two things the user reported broken:
     1. "I cannot sign out or sign in."  There was no account screen and no
        sign-out at all, and a null session was silently repaired back to the
        first user on every load.
     2. The manage row offered Reserve / Mark sold / View. A seller cannot
        reserve their own item, so the first verb is now a visibility toggle,
        and a sold item can be put back on the market.

   Driven over the DevTools protocol: real clicks, real keystrokes. */
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9339;
const BASE = 'file:///D:/Workspace/Project_Management/example_html/prototype/index.html';
const PROFILE = path.join(process.env.TEMP, 'cdp_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));

let failures = 0;
const check = (name, cond, extra) => {
  if (cond) { console.log('ok    ' + name); return; }
  console.error('FAIL  ' + name + (extra !== undefined ? ' — ' + extra : ''));
  failures++;
};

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
    `--user-data-dir=${PROFILE}`, '--window-size=1400,1000', BASE + '#/',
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
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result && r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    const centreOf = async sel => evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(sel)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
    })()`);
    const clickAt = async ({ x, y }) => {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none', clickCount: 0 });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      await sleep(300);
    };
    const clickSel = async sel => {
      const box = await centreOf(sel);
      if (!box) throw new Error('no element for ' + sel);
      await clickAt(box);
      return box;
    };
    const typeText = async text => { await send('Input.insertText', { text }); await sleep(120); };
    const session = () => evaluate('window.__test.state().sessionUserId');
    const statusOf = itemId => evaluate(
      `window.__test.state().items.find(i => i.id === ${JSON.stringify(itemId)}).status`);

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: BASE + '#/' });
    await sleep(1800);
    /* a fresh profile opens signed out — sign in as the seed seller once,
       which also exercises the persisted session every later reload uses */
    await evaluate("window.__test.signIn('u2')");
    await sleep(400);
    /* the site opens empty, so give u2 the two listings this suite drives:
       one on sale (Hide / Mark sold / Delete) and one already hidden. */
    await evaluate(`(() => {
      window.__test.addItem({ sellerId: 'u2', title: 'Account fixture lamp', price: 15, category: 'digital', glyph: '💡', status: 'ACTIVE' });
      window.__test.addItem({ sellerId: 'u2', title: 'Account fixture boxes', price: 20, category: 'daily', glyph: '📦', status: 'HIDDEN' });
    })()`);
    await sleep(300);

    /* ── 1. the account screen exists and is reachable ───────── */
    check('the header avatar is visible while signed in',
      await evaluate("!document.getElementById('navMe').hidden"));
    check('the header shows no Sign in button while signed in',
      await evaluate("document.getElementById('navSignIn').hidden"));
    await clickSel('#navMe');
    check('the avatar opens the account page',
      (await evaluate('location.hash')) === '#/me', await evaluate('location.hash'));
    check('the account page shows the signed-in address',
      (await evaluate("document.querySelector('.account-mail').textContent"))
        === 'chenw@siswa.um.edu.my',
      await evaluate("document.querySelector('.account-mail').textContent"));

    /* ── 2. sign out ─────────────────────────────────────────── */
    await clickSel('[data-signout]');
    check('signing out clears the session', (await session()) === null, await session());
    check('signing out lands on the login page',
      (await evaluate('location.hash')) === '#/login', await evaluate('location.hash'));
    check('the header does not offer Sign in while already on the login page',
      await evaluate("document.getElementById('navSignIn').hidden && document.getElementById('navMe').hidden"));
    check('the login card offers Google, and no email form',
      (await evaluate("!!document.querySelector('.auth-card') && !document.querySelector('#otpEmailForm')")));
    check('the header offers Sign in away from the login page',
      await (async () => {
        await send('Page.navigate', { url: BASE + '#/' });
        await sleep(1500);
        return await evaluate("!document.getElementById('navSignIn').hidden && document.getElementById('navMe').hidden");
      })());
    check('the sign-out survives a reload',
      await (async () => {
        await send('Page.navigate', { url: BASE + '#/' });
        await sleep(1500);
        return (await session()) === null;
      })(), await session());

    /* ── 3. protected routes bounce to the door ──────────────── */
    await send('Page.navigate', { url: BASE + '#/me/items' });
    await sleep(1200);
    check('a protected route redirects when signed out',
      (await evaluate('location.hash')) === '#/login', await evaluate('location.hash'));

    /* ── 4. sign back in through the Google doorway ─────────── */
    await send('Page.navigate', { url: BASE + '#/login' });
    await sleep(1200);
    /* The real button needs an https origin and a client id; this file has
       neither, so drive the function Google's callback calls once the server
       has verified a token. test_google_ui.js covers the button itself. */
    await evaluate(`window.__test.afterGoogle(${JSON.stringify({
      email: 'chenw@siswa.um.edu.my', name: 'Chen Wei', sub: 'seed-chenw',
    })})`);
    await sleep(700);
    check('a known address signs straight in', (await session()) === 'u2', await session());
    check('signing in lands on the home page',
      (await evaluate('location.hash')) === '#/', await evaluate('location.hash'));
    check('the avatar is back', await evaluate("!document.getElementById('navMe').hidden"));

    /* ── 5. manage row verbs ─────────────────────────────────── */
    await send('Page.navigate', { url: BASE + '#/me/items' });
    await sleep(1400);
    /* anchor on the Hide button: it only exists on a row that is on sale, so
       the assertion cannot drift onto the hidden fixture sitting above it */
    const buttons = await evaluate(`(() => {
      const hide = document.querySelector('[data-visibility="hide"]');
      const row = hide && hide.closest('.manage-row');
      return row ? [...row.querySelectorAll('.manage-actions .btn')].map(b => b.textContent.trim()) : null;
    })()`);
    check('an on-sale row offers Hide, Mark sold, View and Delete',
      JSON.stringify(buttons) === JSON.stringify(['Hide', 'Mark sold', 'View', 'Delete']),
      JSON.stringify(buttons));
    check('no Reserve button is offered to the seller',
      !(await evaluate("!!document.querySelector('[data-status=\\\"RESERVED\\\"]')")));

    /* hide → the row flips to Show, and the item leaves browse */
    const hideId = await evaluate(`(() => {
      const btn = document.querySelector('[data-visibility="hide"]');
      return btn ? btn.dataset.id : null;
    })()`);
    await clickSel(`[data-visibility="hide"][data-id="${hideId}"]`);
    check('hiding sets the listing to HIDDEN',
      (await statusOf(hideId)) === 'HIDDEN', await statusOf(hideId));
    check('the row now offers Show',
      await evaluate(`!!document.querySelector('[data-visibility="show"][data-id="${hideId}"]')`));
    check('a hidden listing shows a Hidden pill',
      await evaluate(`(() => {
        const row = document.querySelector('[data-visibility="show"][data-id="${hideId}"]').closest('.manage-row');
        return /Hidden/i.test(row.querySelector('.status-pill').textContent);
      })()`));
    check('a hidden listing is gone from browse',
      !(await evaluate(`window.__test.state().items
        .filter(i => ['ACTIVE','RESERVED','SOLD'].includes(i.status))
        .some(i => i.id === ${JSON.stringify(hideId)})`)));

    /* show again */
    await clickSel(`[data-visibility="show"][data-id="${hideId}"]`);
    check('showing it again returns it to ACTIVE',
      (await statusOf(hideId)) === 'ACTIVE', await statusOf(hideId));

    /* sold → Relist */
    const soldId = await evaluate(`(() => {
      const btn = document.querySelector('[data-status="SOLD"]');
      return btn ? btn.dataset.id : null;
    })()`);
    await clickSel(`[data-status="SOLD"][data-id="${soldId}"]`);
    check('Mark sold sets the listing to SOLD',
      (await statusOf(soldId)) === 'SOLD', await statusOf(soldId));
    const soldButtons = await evaluate(`(() => {
      const row = document.querySelector('[data-status="ACTIVE"][data-id="${soldId}"]');
      return row ? [...row.closest('.manage-row').querySelectorAll('.manage-actions .btn')]
        .map(b => b.textContent.trim()) : null;
    })()`);
    check('a sold row offers Relist, View and Delete',
      JSON.stringify(soldButtons) === JSON.stringify(['Relist', 'View', 'Delete']),
      JSON.stringify(soldButtons));

    await clickSel(`[data-status="ACTIVE"][data-id="${soldId}"]`);
    check('Relist puts it back on sale',
      (await statusOf(soldId)) === 'ACTIVE', await statusOf(soldId));
    check('the relisted row offers Hide again',
      await evaluate(`!!document.querySelector('[data-visibility="hide"][data-id="${soldId}"]')`));

    /* ── 6. the profile link and its guard ───────────────────── */
    await send('Page.navigate', { url: BASE + '#/me' });
    await sleep(1200);
    check('the account page links to the edit screen',
      await evaluate("!!document.querySelector('.account-link[href=\"#/me/edit\"]')"));
    await clickSel('.account-link[href="#/me/edit"]');
    check('the link opens the edit screen',
      (await evaluate('location.hash')) === '#/me/edit', await evaluate('location.hash'));
    check('the edit screen shows the current name',
      (await evaluate("document.getElementById('editName').value")) === 'Chen Wei',
      await evaluate("document.getElementById('editName').value"));

    /* the edit screen is protected like the rest of /me */
    await evaluate("window.__test.signOut()");
    await send('Page.navigate', { url: BASE + '#/me/edit' });
    await sleep(1200);
    check('the edit screen bounces to login when signed out',
      (await evaluate('location.hash')) === '#/login', await evaluate('location.hash'));

  } catch (e) {
    console.error('FAIL  ' + e.message);
    failures++;
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
    console.log(`\n${failures ? failures + ' failed' : 'account and listing controls verified in a real browser'}`);
    setTimeout(() => process.exit(failures ? 1 : 0), 300);
  }
})();
