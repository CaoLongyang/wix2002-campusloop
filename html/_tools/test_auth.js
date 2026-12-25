/* Real-browser regression for sign-in and the profile it creates.

     1. A fresh browser opens SIGNED OUT. #/me and #/publish bounce to #/login.
     2. The login card offers only Google; there is no email form anywhere.
     3. A Google profile this browser has never seen becomes an account, is
        signed in, and drops the student straight on the edit page so they can
        look over the name and face Google handed over.
     4. The edit page validates the name, saves a new one, and can drop the
        Google photo for the initials.
     5. The session survives a reload; sign-out survives one too.
     6. Signing in again with a known address reuses the account and lands on
        the home page instead of the edit page.

   Driven over the DevTools protocol with real clicks and real key events.

   Google's own button needs an https origin and a client id, so this file
   drives window.__test.afterGoogle() instead — the exact function the Google
   callback calls once the server has verified a token. test_google_ui.js
   covers the real button against a real server. */
const { spawn } = require('child_process');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9361;
const BASE = 'file:///D:/Workspace/Project_Management/example_html/prototype/index.html';
const PROFILE = path.join(process.env.TEMP, 'cdp_auth_' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* a 1x1 gif is enough: the page only needs to know there *is* a picture */
const FACE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

let failures = 0;
const check = (name, cond, extra) => {
  if (cond) { console.log('ok    ' + name); return; }
  console.error('FAIL  ' + name + (extra !== undefined ? ' — ' + extra : ''));
  failures++;
};

async function getTarget() {
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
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
      const d = r.result && (r.result.exceptionDetails || (r.result.result && r.result.result.exceptionDetails));
      if (r.result && r.result.exceptionDetails) {
        const ex = r.result.exceptionDetails;
        throw new Error((ex.exception && ex.exception.description) || ex.text);
      }
      return r.result && r.result.result ? r.result.result.value : undefined;
    };
    /* Edge's own extension / sync tabs can take the foreground during a
       headless run and leave this page hidden. A hidden tab stops
       requestAnimationFrame, so the measurement below would wait forever.
       Ask for the front again right before measuring. */
    const centreOf = async sel => {
      await send('Page.bringToFront', {});
      return evaluate(`(async () => {
      const el = document.querySelector(${JSON.stringify(sel)});
      if (!el) return null;
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { x, y, onTop: hit === el || (hit && el.contains(hit)) };
    })()`);
    };
    const clickSel = async sel => {
      const box = await centreOf(sel);
      if (!box) throw new Error('no element for ' + sel);
      if (!box.onTop) throw new Error(sel + ' is covered at ' + Math.round(box.x) + ',' + Math.round(box.y));
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y, button: 'none', clickCount: 0 });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
      await sleep(320);
    };
    const typeInto = async (sel, text) => {
      await clickSel(sel);
      /* a leftover value from an earlier attempt would be appended to, so clear
         it the way a person would before typing */
      await evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(sel)});
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
      })()`);
      await send('Input.insertText', { text });
      await sleep(160);
    };
    const go = async (hash, wait = 1500) => {
      await send('Page.navigate', { url: BASE + hash });
      await sleep(wait);
    };
    const reload = async (wait = 1500) => {
      await send('Page.reload', { ignoreCache: false });
      await sleep(wait);
    };
    const hash = () => evaluate('location.hash');
    const session = () => evaluate('window.__test.state().sessionUserId');
    const users = () => evaluate('window.__test.state().users.length');
    const toastText = () => evaluate(
      "[...document.querySelectorAll('.toast')].map(t => t.textContent.trim()).join(' | ')");
    const screenText = () => evaluate(
      "(document.getElementById('app') || {}).textContent || ''");
    /* the single door Google's callback goes through */
    const googleIn = async (profile) => {
      await evaluate(`window.__test.afterGoogle(${JSON.stringify(profile)})`);
      await sleep(600);
    };
    const signOut = async () => {
      await go('#/me');
      await clickSel('#signOutBtn');
      await sleep(600);
    };

    await send('Page.enable');
    await send('Runtime.enable');

    /* ── 1. a fresh browser is signed out ───────────────────── */
    await go('#/');
    check('a new browser has no session', (await session()) === null, await session());
    check('the header offers Sign in',
      await evaluate("!document.getElementById('navSignIn').hidden"));
    check('the header hides the avatar',
      await evaluate("document.getElementById('navMe').hidden"));

    await go('#/me');
    check('the account page bounces to login when signed out',
      (await hash()) === '#/login', await hash());

    await go('#/publish');
    check('publishing bounces to login when signed out',
      (await hash()) === '#/login', await hash());

    await go('#/');
    check('the home page stays public', (await hash()) === '#/');

    /* ── 2. the login card has one door and no forms ─────────── */
    await go('#/login');
    check('the login card is drawn',
      (await evaluate("!!document.querySelector('.auth-card')")) === true);
    check('the card promises no password and no code',
      /no\s+password to remember, and no\s+code to copy/i.test(await screenText()),
      (await screenText()).slice(0, 160));
    check('there is no email form left on the page',
      (await evaluate("!!document.querySelector('#otpEmailForm')")) === false);
    check('there is no code box left on the page',
      (await evaluate("!!document.querySelector('#otpCode')")) === false);
    check('the card says the same button creates the account',
      /same button creates your/i.test(await screenText()));
    /* file:// cannot host Google's button, so the block draws nothing at all */
    check('no Google button is drawn over file://',
      (await evaluate("!!document.querySelector('#googleButton')")) === false);

    /* ── 3. a first sign-in creates the account ─────────────── */
    const before = await users();
    await googleIn({
      email: 'zara.ikhwan@siswa.um.edu.my',
      name: 'Zara Ikhwan',
      picture: FACE,
      sub: '110169484474386276334',
    });
    check('the account was created', (await users()) === before + 1, (await users()) + ' vs ' + before);
    check('the new account is signed in', typeof (await session()) === 'string', await session());
    check('a first sign-in lands on the edit page',
      (await hash()) === '#/me/edit', await hash());
    check('the name Google gave is prefilled',
      (await evaluate("document.getElementById('editName').value")) === 'Zara Ikhwan',
      await evaluate("document.getElementById('editName').value"));
    check('the face Google gave is on the preview',
      (await evaluate("!!document.querySelector('#avatarPreview img.avatar-img')")) === true);
    check('a Google photo can be dropped for the initials',
      (await evaluate("!document.getElementById('avatarClear').hidden")) === true);

    /* ── 4. the edit page validates and saves ───────────────── */
    await typeInto('#editName', 'Z');
    await clickSel('#profileEditForm button[type="submit"]');
    await sleep(320);
    check('the refusal is explained',
      /two characters|under 24/i.test(await toastText()), await toastText());
    check('still on the edit page after a bad name',
      (await hash()) === '#/me/edit', await hash());

    await typeInto('#editName', 'Chen Wei');
    await clickSel('#profileEditForm button[type="submit"]');
    await sleep(360);
    check('a name already in use is refused',
      (await hash()) === '#/me/edit', await hash());
    check('the duplicate name is explained', /taken/i.test(await toastText()), await toastText());

    await typeInto('#editName', 'Zara I.');
    await evaluate("document.getElementById('editZone').value = 'KK7'");
    await clickSel('#profileEditForm button[type="submit"]');
    await sleep(700);
    check('saving returns to the account page', (await hash()) === '#/me', await hash());
    const savedName = await evaluate(
      "window.__test.state().users.find(u => u.email === 'zara.ikhwan@siswa.um.edu.my').name");
    check('the new name was stored', savedName === 'Zara I.', savedName);
    const savedZone = await evaluate(
      "window.__test.state().users.find(u => u.email === 'zara.ikhwan@siswa.um.edu.my').zone");
    check('the pickup zone was stored', savedZone === 'KK7', savedZone);
    check('the account page shows the new name',
      (await screenText()).includes('Zara I.'));
    check('the account page marks it as a Google account',
      /google account/i.test(await screenText()));

    /* ── 5. the photo can be swapped for the initials ───────── */
    await go('#/me/edit');
    await clickSel('#avatarClear');
    await sleep(400);
    check('clearing the photo paints the initials instead',
      (await evaluate("!!document.querySelector('#avatarPreview img')")) === false);
    await clickSel('#profileEditForm button[type="submit"]');
    await sleep(700);
    const savedPicture = await evaluate(
      "window.__test.state().users.find(u => u.email === 'zara.ikhwan@siswa.um.edu.my').picture");
    check('the Google photo is gone from the account', savedPicture === undefined, String(savedPicture));
    check('the header now shows the initials',
      (await evaluate("document.getElementById('navAvatar').textContent")) === 'ZI',
      await evaluate("document.getElementById('navAvatar').textContent"));

    /* ── 6. session persistence ────────────────────────────── */
    await go('#/me');
    await reload();
    check('the session survives a reload',
      (await hash()) === '#/me' && typeof (await session()) === 'string', await hash());

    /* ── 7. signing back in with a known address ───────────── */
    await signOut();
    check('signing out clears the session', (await session()) === null, await session());

    const beforeReturn = await users();
    await googleIn({
      email: 'Zara.Ikhwan@siswa.um.edu.my',   // mixed case on purpose
      name: 'Zara Ikhwan',
      sub: '110169484474386276334',
    });
    check('a known address creates no second account',
      (await users()) === beforeReturn, (await users()) + ' vs ' + beforeReturn);
    check('the known address is signed back in', typeof (await session()) === 'string', await session());
    check('a returning student lands on the home page',
      (await hash()) === '#/', await hash());
    check('the name they chose here is kept over Google\'s',
      (await evaluate("window.__test.state().users.find(u => u.email === 'zara.ikhwan@siswa.um.edu.my').name")) === 'Zara I.');

    /* ── 8. a seed account can be reached too ──────────────── */
    await signOut();
    await googleIn({ email: 'chenw@siswa.um.edu.my', name: 'Chen Wei', sub: 'seed-chenw' });
    check('the seed seller signs in to their own account',
      (await session()) === 'u2', await session());
    check('the seed account keeps its name',
      (await evaluate("window.__test.state().users.find(u => u.id === 'u2').name")) === 'Chen Wei');

    /* ── 9. sign-out survives a reload ─────────────────────── */
    await signOut();
    await go('#/me');
    await reload();
    check('a signed-out browser stays signed out after a reload',
      (await hash()) === '#/login' && (await session()) === null, await hash());

    console.log(failures === 0
      ? '\ngoogle sign-in and profile editing verified in a real browser'
      : `\n${failures} check(s) failed`);
  } finally {
    try { ws && ws.close(); } catch (e) {}
    try { child.kill(); } catch (e) {}
  }
  process.exit(failures === 0 ? 0 : 1);
})();
