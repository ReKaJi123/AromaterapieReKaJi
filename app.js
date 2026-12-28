'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const views = require('./src/views');
const auth = (() => {
const crypto = require('crypto');

// Provozovatelka ReKaJi je výchozí správkyní. Další správce povoluje pouze ADMIN_USERS.
// Každý povolený správce má samostatné heslo v ADMIN_<JMENO>_PASSWORD.
const ADMINS = [...new Set((process.env.ADMIN_USERS || 'renata').split(',').map(u => u.trim().toLowerCase()).filter(Boolean))];
if (ADMINS.length === 0 || !ADMINS.every(u => /^[a-z0-9_]{3,30}$/.test(u))) {
  throw new Error('ADMIN_USERS musí obsahovat platná jména správců oddělená čárkou.');
}
const adminPassword = u => process.env['ADMIN_' + u.toUpperCase() + '_PASSWORD'] || '';

let secret = process.env.SESSION_SECRET;
if (!secret) {
  if (process.env.VERCEL) throw new Error('Chybí proměnná prostředí SESSION_SECRET');
  secret = crypto.randomBytes(32).toString('hex');
  console.warn('SESSION_SECRET není nastaven, používám dočasný klíč (přihlášení se po restartu zruší).');
}

const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

const hashPassword = pw => {
  const salt = crypto.randomBytes(16);
  return salt.toString('hex') + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
};
const DUMMY_HASH = hashPassword('dummy-password');
const verifyPassword = (pw, stored) => {
  const [s, h] = String(stored).split(':');
  if (!s || !h) return false;
  return same(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 64), Buffer.from(h, 'hex'));
};
const checkAdmin = (u, pw) => {
  const expected = ADMINS.includes(u) ? adminPassword(u) : '';
  const ok = same(sha(pw), sha(expected));
  return !!expected && ok;
};

const sign = d => crypto.createHmac('sha256', secret).update(d).digest('base64url');
const makeSession = (user, role) => {
  const now = Date.now();
  const p = Buffer.from(JSON.stringify({ u: user, r: role, i: now, e: now + 7 * 864e5 })).toString('base64url');
  return p + '.' + sign(p);
};
const readSession = token => {
  if (!token) return null;
  const [p, s] = token.split('.');
  if (!p || !s || !same(Buffer.from(s), Buffer.from(sign(p)))) return null;
  try {
    const d = JSON.parse(Buffer.from(p, 'base64url').toString());
    return d.e > Date.now() ? { user: d.u, role: d.r, issuedAt: d.i || 0 } : null;
  } catch { return null; }
};
const parseCookies = h => Object.fromEntries((h || '').split(';').map(c => c.trim().split(/=(.*)/s).slice(0, 2)).filter(a => a[0]));
return { ADMINS, hashPassword, verifyPassword, DUMMY_HASH, checkAdmin, makeSession, readSession, parseCookies };
})();
const store = require('./src/store');
const content = require('./src/content');
const contentRoutes = require('./src/content-routes');
const aromaMap = require('./src/map');
const ecomail = require('./src/ecomail');

const PORT = process.env.PORT || 3000;
const catalog = require('./src/catalog');
const oils = catalog.oils;
const guides = require('./data/guides.json');
const safety = require('./data/safety.json');

const TYPES = { '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const HEAD = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' };
const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { 'Content-Type': type, ...HEAD, ...extra }); res.end(body); };
const html = (res, body, code = 200, extra) => send(res, code, 'text/html; charset=utf-8', body, extra);
const redirect = (res, to, extra = {}) => { res.writeHead(303, { Location: to, ...HEAD, ...extra }); res.end(); };

// Jednoduchá ochrana proti hádání hesel (platí na jednu instanci serveru).
const fails = new Map();
const blocked = k => { const f = fails.get(k); return f && f.n >= 5 && Date.now() - f.t < 10 * 60e3; };
const fail = k => { const f = fails.get(k); fails.set(k, { n: f && Date.now() - f.t < 10 * 60e3 ? f.n + 1 : 1, t: Date.now() }); };

const MSG = {
  ok: { approved: 'Účet byl schválen.', created: 'Uživatel byl vytvořen.', deleted: 'Uživatel byl smazán.', updated: 'Heslo bylo změněno.', enabled: 'Uživatel byl aktivován.', disabled: 'Uživatel byl deaktivován.', editor_on: 'Oprávnění bylo uděleno.', editor_off: 'Oprávnění bylo odebráno.', guide_deleted: 'Návod byl odstraněn.', guide_added: 'Návod byl přidán.', safety_added: 'Blok byl přidán.', safety_deleted: 'Blok byl odstraněn.', oil_added: 'Olej byl přidán do katalogu.', oil_deleted: 'Olej byl odstraněn.', hidden: 'Obsah byl skryt.', shown: 'Obsah byl znovu zobrazen.', edited: 'Změny byly uloženy.', reset: 'Obnovena původní verze.' },
  err: { used: 'Položka je použitá v receptu. Nejdřív uprav recept, nebo ji skryj.', duplicate: 'Tato položka už existuje. Použij stávající kartu.', invalid: 'Neplatný e-mail / jméno nebo heslo (jméno: 3–30 znaků a-z 0-9 . _ -, nebo e-mailová adresa; heslo alespoň 8 znaků).', taken: 'Toto jméno už existuje.', fail: 'Operace se nepodařila, zkus to znovu.', db: 'Uložení do databáze se nepodařilo. Zkus to znovu a pokud chyba trvá, zkontroluj připojení databáze na Vercelu.', missing: 'Tento uživatel neexistuje (možná už byl smazán).', forbidden: 'K této akci nemáš oprávnění.', content_invalid: 'Tento záznam neexistuje (možná už byl odstraněn).' }
};

// Registrace: 'open' (výchozí, účet je hned aktivní) | 'approval' (schvaluje správce) | 'off'
const REG_MODE = ['approval', 'off'].includes(process.env.REGISTRATION_MODE) ? process.env.REGISTRATION_MODE : 'open';
const LOGIN_OPTS = { registration: REG_MODE !== 'off' };
const INFO = { pending: 'Účet byl vytvořen a čeká na schválení správcem. Jakmile ho schválí, můžeš se přihlásit.', reset: 'Heslo bylo změněno. Můžeš se přihlásit novým heslem.' };
const sha256hex = x => crypto.createHash('sha256').update(String(x)).digest('hex');
const clientIp = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const siteUrl = req => (process.env.SITE_URL || (String(req.headers['x-forwarded-proto'] || (process.env.VERCEL ? 'https' : 'http')).split(',')[0] + '://' + req.headers.host)).replace(/\/+$/, '');
// Uživatelské jméno: buď staré jméno (a-z 0-9 . _ -), nebo e-mailová adresa (nově zakládané účty členů z Ecomailu).
const EMAIL_PART = /^[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/;
const EMAIL_RE = { test: x => x.length <= 254 && EMAIL_PART.test(x) };
const USERNAME_RE = { test: x => /^[a-z0-9._-]{3,30}$/.test(x) || EMAIL_RE.test(x) };
async function makeResetToken(username, extra = {}, ttl = 3600e3) {
  const token = crypto.randomBytes(32).toString('base64url');
  await content.put('resets', sha256hex(token), { username, exp: Date.now() + ttl, ...extra });
  return token;
}

async function readForm(req, limit = 10000) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') return new URLSearchParams(req.body);
    if (Buffer.isBuffer(req.body)) return new URLSearchParams(req.body.toString());
    return new URLSearchParams(req.body);
  }
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > limit) { reject(new Error('Příliš velký požadavek')); req.destroy(); } });
    req.on('end', () => resolve(new URLSearchParams(d)));
    req.on('error', reject);
  });
}

// Knihovna olejů každého přihlášeného uživatele (při chybě databáze prázdná)
async function myLibrary(s) {
  if (!s) return null;
  try { return new Set((await content.get('library', s.user)) || []); } catch (e) { console.error('LIBRARY_ERROR', e); return new Set(); }
}

// Oslovení zadané uživatelem: vrací { name } (může být prázdné) nebo { bad: true }
function parseCallName(raw) {
  let name = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!name) return { name: '' };
  name = name.charAt(0).toLocaleUpperCase('cs') + name.slice(1);
  return /^\p{L}[\p{L} '’.-]{0,29}$/u.test(name) ? { name } : { bad: true };
}

async function route(req, res) {
  if (!['GET', 'HEAD', 'POST'].includes(req.method)) return send(res, 405, 'text/plain; charset=utf-8', 'Metoda není povolena');
  const url = new URL(req.url, 'http://localhost');
  const p = decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/';
  const secure = !!process.env.VERCEL || req.headers['x-forwarded-proto'] === 'https';
  const cookie = tok => `session=${tok}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${tok ? 604800 : 0}${secure ? '; Secure' : ''}`;
  const viewCookie = on => `viewas=${on ? 'user' : ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${on ? 604800 : 0}${secure ? '; Secure' : ''}`;

  if (p === '/__debug') return send(res, 404, 'text/plain; charset=utf-8', 'Nenalezeno');

  if (p === '/version') return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ commit: (process.env.VERCEL_GIT_COMMIT_SHA || 'local').slice(0, 7), auth: Object.keys(auth) }));

  // statické soubory (jen CSS apod. z /public)
  if (req.method === 'GET') {
    const dir = path.join(__dirname, 'public');
    const file = path.join(dir, p);
    if (file.startsWith(dir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      return send(res, 200, TYPES[path.extname(file)] || 'application/octet-stream', fs.readFileSync(file), { 'Cache-Control': 'public, max-age=300' });
    }
  }

  // ochrana proti CSRF: POST musí přijít z naší stránky
  let form = null;
  if (req.method === 'POST') {
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return send(res, 403, 'text/plain; charset=utf-8', 'Zakázáno');
    form = await readForm(req, /^\/oleje(\/|$)/.test(String(req.url || '')) ? 80000 : 10000);
  }

  // aktuální přihlášení
  let s = auth.readSession(auth.parseCookies(req.headers.cookie).session);
  if (s && s.role !== 'admin') {
    const rec = await store.getUser(s.user);
    if (!rec || rec.active === false || (rec.passwordChanged && rec.passwordChanged > (s.issuedAt || 0))) s = null;
    else s.canEdit = rec.editor === true;
  } // deaktivovaný/smazaný uživatel nebo změna hesla zruší starou relaci
  if (s && s.role === 'admin' && !auth.ADMINS.includes(s.user)) s = null;
  if (s && s.role === 'admin') s.canEdit = true;
  // Náhled „jako uživatel“: správce vidí web očima běžného uživatele (bez editace a správy),
  // ale zůstává přihlášený pod svým účtem. Cookie `viewas` oprávnění jen snižuje, nikdy nezvyšuje.
  if (s && s.role === 'admin') {
    s.realAdmin = true;
    if (auth.parseCookies(req.headers.cookie).viewas === 'user') { s.role = 'user'; s.canEdit = false; s.previewing = true; }
  }

  if (p === '/login') {
    if (req.method === 'GET') return s ? redirect(res, '/') : html(res, views.login(null, INFO[url.searchParams.get('info')], LOGIN_OPTS));
    const username = (form.get('username') || '').trim().toLowerCase();
    const password = form.get('password') || '';
    const key = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '') + '|' + username;
    if (blocked(key)) return html(res, views.login('Příliš mnoho pokusů. Zkus to za 10 minut.', null, LOGIN_OPTS), 429);
    let role = null;
    if (auth.ADMINS.includes(username)) {
      if (auth.checkAdmin(username, password)) role = 'admin';
    } else {
      const rec = await store.getUser(username);
      const good = auth.verifyPassword(password, rec ? rec.hash : auth.DUMMY_HASH) && rec;
      if (good && rec.pending) return html(res, views.login('Účet čeká na schválení správcem. Až ho schválí, můžeš se přihlásit.', null, LOGIN_OPTS), 403);
      if (good && rec.active !== false) role = 'user';
    }
    if (!role) { fail(key); return html(res, views.login('Nesprávné jméno nebo heslo.', null, LOGIN_OPTS), 401); }
    fails.delete(key);
    return redirect(res, '/', { 'Set-Cookie': cookie(auth.makeSession(username, role)) });
  }
  if (p === '/logout' && req.method === 'POST') return redirect(res, '/login', { 'Set-Cookie': [cookie(''), viewCookie(false)] });

  // ---------- vstup členů z Ecomailu: e-mail → odkaz pro nastavení hesla ----------
  // Odpověď je vždy stejná (ať je e-mail na seznamu, nebo ne), aby se nedalo zjistit, kdo je členem.
  if (p === '/registrace') {
    if (s) return redirect(res, '/');
    if (REG_MODE === 'off') return html(res, views.registerOff(), 403);
    if (req.method === 'GET') return html(res, views.register(null, {}));
    if (form.get('website')) return redirect(res, '/login'); // past na roboty
    const email = (form.get('email') || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return html(res, views.register('Zadej platnou e-mailovou adresu.', { email }), 400);
    const ipKey = 'mail|' + clientIp(req), mailKey = 'mail|' + email;
    if (blocked(ipKey) || blocked(mailKey)) return html(res, views.registerSent());
    fail(ipKey); fail(mailKey);
    try {
      if (await ecomail.isMember(email)) {
        const exists = !!(await store.getUser(email));
        const token = await makeResetToken(email, exists ? {} : { create: true }, exists ? 3600e3 : 24 * 3600e3);
        const link = siteUrl(req) + '/obnova-hesla?token=' + token;
        const what = exists ? 'obnovit heslo' : 'nastavit heslo a vytvořit si účet';
        await ecomail.send(email, exists ? 'Obnova hesla – Aromaterapie ReKaJi' : 'Nastavení hesla – Aromaterapie ReKaJi',
          'Dobrý den,\n\npro ' + what + ' na webu Aromaterapie ReKaJi otevři tento odkaz:\n' + link + '\n\nOdkaz platí ' + (exists ? '1 hodinu' : '24 hodin') + ' a jde použít jen jednou. Pokud jsi o něj nežádal/a, tento e-mail ignoruj.',
          '<p>Dobrý den,</p><p>pro ' + what + ' na webu Aromaterapie ReKaJi klikni na odkaz:</p><p><a href="' + link + '">' + (exists ? 'Obnovit heslo' : 'Nastavit heslo') + '</a></p><p>Odkaz platí ' + (exists ? '1 hodinu' : '24 hodin') + ' a jde použít jen jednou. Pokud jsi o něj nežádal/a, tento e-mail ignoruj.</p>');
      }
    } catch (e) { console.error('ACCESS_LINK_ERROR', e); }
    return html(res, views.registerSent());
  }

  // ---------- nastavení nového hesla z odkazu ----------
  if (p === '/obnova-hesla') {
    const token = String((req.method === 'POST' ? form.get('token') : url.searchParams.get('token')) || '').slice(0, 100);
    let reset = null;
    try {
      const r = token ? await content.get('resets', sha256hex(token)) : null;
      if (r && r.exp > Date.now()) reset = r;
    } catch (e) { console.error('RESET_LOOKUP_ERROR', e); }
    if (!reset) return html(res, views.resetInvalid(), 400);
    if (req.method === 'GET') return html(res, views.resetForm(token));
    const pw = form.get('password') || '';
    if (pw.length < 8 || pw.length > 200) return html(res, views.resetForm(token, 'Heslo musí mít alespoň 8 znaků.'), 400);
    if (pw !== (form.get('password2') || '')) return html(res, views.resetForm(token, 'Hesla se neshodují.'), 400);
    try {
      if (!(await store.getUser(reset.username))) {
        // nový účet člena: povoleno jen z odkazu k založení a jen když je e-mail pořád na seznamu v Ecomailu
        if (!reset.create || !(await ecomail.isMember(reset.username))) return html(res, views.resetInvalid(), 400);
        await store.saveUser(reset.username, { hash: auth.hashPassword(pw), created: new Date().toISOString(), by: 'ecomail', active: true, pending: false, editor: false });
        await content.del('resets', sha256hex(token));
        return redirect(res, '/', { 'Set-Cookie': cookie(auth.makeSession(reset.username, 'user')) });
      }
      await store.updateUser(reset.username, { hash: auth.hashPassword(pw), passwordChanged: Date.now(), passwordChangedBy: 'obnova' });
      await content.del('resets', sha256hex(token));
    } catch (e) {
      console.error('RESET_SAVE_ERROR', e);
      return html(res, views.resetForm(token, 'Heslo se nepodařilo uložit. Zkus to znovu.'), 500);
    }
    return redirect(res, '/login?info=reset');
  }

  if (p === '/cookies' && req.method === 'GET') return html(res, views.cookies(s));

  // všechno ostatní vyžaduje přihlášení
  if (!s) return p.startsWith('/api/') ? send(res, 401, 'application/json; charset=utf-8', '{"error":"Nepřihlášen"}') : redirect(res, '/login');

  // Mapa se poskytuje až po ověření účtu, nikdy ze statického adresáře.
  if (p === '/mapa' || p === '/api/mapa/knihovna') {
    const api = p.startsWith('/api/');
    const json = (code, obj) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(obj));
    if (!aromaMap.allowed(s)) return api ? json(403, { error: 'Zakázáno' }) : html(res, views.notFound(s), 404);
    if (!api && ['GET', 'HEAD'].includes(req.method)) {
      try { return html(res, await aromaMap.page(s, oils)); }
      catch (e) { console.error('MAP_LIBRARY_ERROR', e); return html(res, views.errorPage(s, 'Knihovnu se nepodařilo načíst. Zkus to znovu.'), 503); }
    }
    if (api && req.method === 'POST') {
      // Pro zápis z mapy vyžadujeme přímo původ naší stránky, nikoliv jen cookie.
      if (!req.headers.origin) return json(403, { error: 'Zakázáno' });
      try {
        const result = await aromaMap.update(s, form.getAll('id'), form.get('selected'), oils);
        return result ? json(200, result) : json(400, { error: 'Neplatný výběr' });
      } catch (e) { console.error('MAP_LIBRARY_WRITE_ERROR', e); return json(503, { error: 'Knihovnu nelze uložit' }); }
    }
    return api ? json(405, { error: 'Metoda není povolena' }) : html(res, views.notFound(s), 404);
  }

  // ---------- Přepínač pohledu správce: správce / běžný uživatel ----------
  if (p === '/pohled' && req.method === 'POST') {
    if (!s.realAdmin) return html(res, views.notFound(s), 404);
    const toUser = form.get('mode') === 'user';
    let back = '/';
    try { const r = new URL(req.headers.referer || '/', 'http://localhost'); if (r.pathname.startsWith('/') && !r.pathname.startsWith('//')) back = r.pathname + r.search; } catch {}
    if (toUser && (back === '/admin' || back.startsWith('/admin/'))) back = '/'; // správa je v pohledu uživatele nedostupná
    return redirect(res, back, { 'Set-Cookie': viewCookie(toUser) });
  }

  // ---------- První přihlášení: web se zeptá, jak tě má oslovovat ----------
  if (p === '/vitej') {
    let prof = null;
    try { prof = await content.get('profile', s.user); } catch (e) { console.error('PROFILE_ERROR', e); }
    if (req.method === 'GET') return prof ? redirect(res, '/') : html(res, views.welcome(s));
    if (req.method === 'POST') {
      const skip = form.get('skip') === '1';
      const r = skip ? { name: '' } : parseCallName(form.get('callname'));
      if (r.bad) return html(res, views.welcome(s, 'Oslovení smí obsahovat jen písmena (max. 30 znaků).', form.get('callname')), 400);
      try { await content.put('profile', s.user, r.name ? { callName: r.name, asked: true } : { asked: true }); }
      catch (e) { console.error('PROFILE_SAVE_ERROR', e); return html(res, views.welcome(s, 'Uložení se nepodařilo, zkus to znovu.', form.get('callname')), 500); }
      return redirect(res, '/');
    }
  }

  // ---------- Můj účet ----------
  if (p === '/ucet' || p === '/ucet/osloveni') {
    try {
      const rec = s.realAdmin ? null : await store.getUser(s.user);
      if (p === '/ucet/osloveni' && req.method === 'POST') {
        // vlastní oslovení (5. pád); prázdné = použije se automatické. Záznam zůstává, ať se tě web nezeptá znovu.
        const r = parseCallName(form.get('callname'));
        if (r.bad) return redirect(res, '/ucet?err=callname');
        await content.put('profile', s.user, r.name ? { callName: r.name, asked: true } : { asked: true });
        return redirect(res, '/ucet?ok=saved');
      }
      if (p === '/ucet' && req.method === 'GET') {
        const prof = await content.get('profile', s.user).catch(() => null);
        const err = url.searchParams.get('err') === 'callname' ? 'Oslovení smí obsahovat jen písmena (max. 30 znaků).' : null;
        return html(res, views.account(s, rec, url.searchParams.get('ok') === 'saved' ? 'Nastavení bylo uloženo.' : null, prof && prof.callName, err));
      }
    } catch (e) {
      console.error('ACCOUNT_ERROR', e);
      return html(res, views.errorPage(s, 'Nastavení se nepodařilo uložit. Zkus to znovu.'), 500);
    }
    return html(res, views.notFound(s), 404);
  }

  // skrývání a odstraňování obsahu (jen správci) řeší content-routes. Dřív tyto požadavky
  // zachytila správa uživatelů níže a vrátila 404, proto skrytí házelo na neexistující stránku.
  if (p.startsWith('/admin/content/')) {
    if (await contentRoutes({ req, res, p, url, form, s, builtin: oils, builtinGuides: guides, builtinSafety: safety, html, redirect })) return;
    return html(res, views.notFound(s), 404);
  }

  // správa uživatelů: jen správci, ostatním se tváří jako neexistující
  if (p === '/admin' || p.startsWith('/admin/')) {
    if (s.role !== 'admin') return html(res, views.notFound(s), 404);
    const renderAdmin = async (ok, err, extra = {}) => {
      try {
        const users = await store.listUsers();
        const visibility = await content.visibility();
        const allOils = await content.allOils(oils, true);
        const activeGuides = (await content.allGuides(guides)).filter(g => !(visibility.deletedGuides || []).includes(g.id));
        return html(res, views.admin(s, users, auth.ADMINS, ok, err, null, store.mode, allOils, activeGuides, visibility, { regMode: REG_MODE, ...extra }));
      } catch (e) {
        console.error('ADMIN_LIST_USERS_ERROR', e);
        return html(res, views.admin(s, [], auth.ADMINS, null, null, e && e.message ? e.message : 'Chyba databáze.', store.mode, [], guides, { oils: [], guides: [], deletedGuides: [] }, { regMode: REG_MODE }), 500);
      }
    };
    if (p === '/admin' && req.method === 'GET') return renderAdmin(MSG.ok[url.searchParams.get('ok')], MSG.err[url.searchParams.get('err')]);
    if (p === '/admin/users' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      const pw = form.get('password') || '';
      if (!USERNAME_RE.test(name) || pw.length < 8 || pw.length > 200) return redirect(res, '/admin?err=invalid');
      try {
        if (auth.ADMINS.includes(name) || (await store.getUser(name))) return redirect(res, '/admin?err=taken');
      } catch (e) {
        console.error('ADMIN_CHECK_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      try {
        await store.saveUser(name, { hash: auth.hashPassword(pw), created: new Date().toISOString(), by: s.user, active: true, editor: form.get('editor') === '1' });
      } catch (e) {
        console.error('ADMIN_CREATE_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      return redirect(res, '/admin?ok=created');
    }
    if (p === '/admin/users/password' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      const pw = form.get('password') || '';
      if (auth.ADMINS.includes(name) || !USERNAME_RE.test(name) || pw.length < 8 || pw.length > 200) return redirect(res, '/admin?err=invalid');
      try {
        const rec = await store.getUser(name);
        if (!rec) return redirect(res, '/admin?err=missing');
        await store.updateUser(name, { hash: auth.hashPassword(pw), passwordChanged: Date.now(), passwordChangedBy: s.user });
      } catch (e) {
        console.error('ADMIN_PASSWORD_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      return redirect(res, '/admin?ok=updated');
    }
    if (p === '/admin/users/status' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      const active = form.get('active') === '1';
      if (auth.ADMINS.includes(name)) return redirect(res, '/admin?err=invalid');
      try {
        const rec = await store.getUser(name);
        if (!rec) return redirect(res, '/admin?err=missing');
        await store.updateUser(name, { active });
      } catch (e) {
        console.error('ADMIN_STATUS_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      return redirect(res, '/admin?ok=' + (active ? 'enabled' : 'disabled'));
    }
    if (p === '/admin/users/editor' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      const editor = form.get('editor') === '1';
      if (auth.ADMINS.includes(name)) return redirect(res, '/admin?err=invalid');
      try {
        const rec = await store.getUser(name);
        if (!rec) return redirect(res, '/admin?err=missing');
        await store.updateUser(name, { editor });
      } catch (e) {
        console.error('ADMIN_EDITOR_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      return redirect(res, '/admin?ok=' + (editor ? 'editor_on' : 'editor_off'));
    }
    if (p === '/admin/users/approve' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      try {
        const rec = await store.getUser(name);
        if (!rec) return redirect(res, '/admin?err=missing');
        await store.updateUser(name, { active: true, pending: false });
      } catch (e) {
        console.error('ADMIN_APPROVE_USER_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
      return redirect(res, '/admin?ok=approved');
    }
    if (p === '/admin/users/reset-link' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      if (auth.ADMINS.includes(name)) return redirect(res, '/admin?err=invalid');
      try {
        const rec = await store.getUser(name);
        if (!rec) return redirect(res, '/admin?err=missing');
        const token = await makeResetToken(name);
        return renderAdmin(null, null, { resetLink: { username: name, link: siteUrl(req) + '/obnova-hesla?token=' + token } });
      } catch (e) {
        console.error('ADMIN_RESET_LINK_ERROR', e);
        return redirect(res, '/admin?err=db');
      }
    }
    if (p === '/admin/users/delete' && req.method === 'POST') {
      const name = (form.get('username') || '').trim().toLowerCase();
      if (!auth.ADMINS.includes(name)) {
        try {
          await store.deleteUser(name);
        } catch (e) {
          console.error('ADMIN_DELETE_USER_ERROR', e);
          return redirect(res, '/admin?err=db');
        }
      }
      return redirect(res, '/admin?ok=deleted');
    }
    return html(res, views.notFound(s), 404);
  }

  if (await contentRoutes({ req, res, p, url, form, s, builtin: oils, builtinGuides: guides, builtinSafety: safety, html, redirect })) return;

  if (req.method !== 'GET' && req.method !== 'HEAD') return html(res, views.notFound(s), 404);
  let m;
  if (p === '/') {
    try {
      const prof = await content.get('profile', s.user);
      if (!prof) return redirect(res, '/vitej'); // poprvé: zeptat se na oslovení
      if (prof && prof.callName) s.greeting = prof.callName;
    } catch (e) { console.error('PROFILE_ERROR', e); }
  }
  if (p === '/') return html(res, views.home(s, oils));
  if (p === '/oleje') {
    const visibility = await content.visibility();
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const all = await content.allOils(oils, s.canEdit);
    const filtered = all.filter(o => catalog.search(o,q)).sort((a,b) => Number(visibility.oils.includes(a.id)) - Number(visibility.oils.includes(b.id)) || a.name.localeCompare(b.name,'cs'));
    return html(res, views.oils(s, filtered, url.searchParams.get('q') || '', await myLibrary(s), visibility, await content.allOils(oils, true), { ok: MSG.ok[url.searchParams.get('ok')], err: MSG.err[url.searchParams.get('err')] }));
  }
  if ((m = p.match(/^\/oleje\/(\w+)$/))) { const o = (await content.allOils(oils, s.canEdit)).find(x => x.id === m[1]); return o ? html(res, views.oil(s, o, await myLibrary(s), { ok: MSG.ok[url.searchParams.get('ok')], recipes: (await content.visibleRecipes()).filter(r=>r.oils.some(x=>x.id===o.id)) })) : html(res, views.notFound(s), 404); }
  if (p === '/navody') { const visibility = await content.visibility(); const allGuides = (await content.allGuides(guides)).filter(g => !(visibility.deletedGuides || []).includes(g.id)); const list = (s.canEdit ? allGuides : await content.visibleGuides(guides)).sort((a,b) => Number(visibility.guides.includes(a.id)) - Number(visibility.guides.includes(b.id))); return html(res, views.guides(s, list, visibility, { ok: MSG.ok[url.searchParams.get('ok')], err: MSG.err[url.searchParams.get('err')] })); }
  if ((m = p.match(/^\/navody\/(\w+)$/))) { const visibility = await content.visibility(); const visible = s.canEdit ? (await content.allGuides(guides)).filter(g => !(visibility.deletedGuides || []).includes(g.id)) : await content.visibleGuides(guides); const g = visible.find(x => x.id === m[1]); return g ? html(res, views.guide(s, g, { ok: MSG.ok[url.searchParams.get('ok')] })) : html(res, views.notFound(s), 404); }
  if (p === '/bezpecnost') {
    const visibility = await content.visibility();
    const hidden = new Set(visibility.safety || []);
    const list = (s.canEdit ? await content.allSafety(safety) : await content.visibleSafety(safety)).sort((a, b) => Number(hidden.has(a.id)) - Number(hidden.has(b.id)));
    return html(res, views.safety(s, list, visibility, { ok: MSG.ok[url.searchParams.get('ok')], err: MSG.err[url.searchParams.get('err')] }));
  }
  if (p === '/kontakt') return html(res, views.contact(s));
  if (p === '/api/oleje') return send(res, 200, 'application/json; charset=utf-8', JSON.stringify(await content.allOils(oils)));
  html(res, views.notFound(s), 404);
}

const handler = async (req, res) => {
  try { await route(req, res); }
  catch (e) { console.error(e); send(res, 500, 'text/plain; charset=utf-8', 'Chyba serveru'); }
};

module.exports = handler;
if (require.main === module) {
  http.createServer(handler).listen(PORT, () => console.log(`Server běží na http://localhost:${PORT} (uživatelé: ${store.mode})`));
}
