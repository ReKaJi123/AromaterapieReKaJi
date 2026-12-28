'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes } = require('node:crypto');

// Tests use generated credentials and no external services.
for (const name of ['VERCEL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN',
  'KV_REST_API_URL', 'KV_REST_API_TOKEN', 'ECOMAIL_API_KEY', 'ECOMAIL_LIST_ID',
  'GA_MEASUREMENT_ID', 'ADMIN_JIRKA_PASSWORD', 'ADMIN_USERS']) delete process.env[name];
process.env.SESSION_SECRET = randomBytes(32).toString('hex');
const password = randomBytes(20).toString('hex');
process.env.ADMIN_RENATA_PASSWORD = password;
const oldAdminPassword = randomBytes(20).toString('hex');
// Even a leftover legacy password doesn't activate a former admin by default.
process.env.ADMIN_JIRKA_PASSWORD = oldAdminPassword;
process.env.REGISTRATION_MODE = 'off';
const handler = require('../app');

test('local HTTP smoke test', async t => {
  const server = http.createServer(handler);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = (path, opts = {}) => fetch(base + path, { redirect: 'manual', ...opts });

  const login = await get('/login');
  assert.equal(login.status, 200);
  assert.match(await login.text(), /Aromaterapie/);
  const css = await get('/style.css');
  assert.equal(css.status, 200);
  assert.match(css.headers.get('content-type'), /text\/css/);
  assert.equal((await get('/__debug')).status, 404);
  assert.equal((await get('/registrace')).status, 403);
  const home = await get('/');
  assert.equal(home.status, 303);
  assert.equal(home.headers.get('location'), '/login');
  assert.equal((await get('/api/oleje')).status, 401);

  const oldAdmin = await get('/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded', Origin: base},
    body: new URLSearchParams({username: 'jirka', password: oldAdminPassword})
  });
  assert.equal(oldAdmin.status, 401);

  const signIn = await get('/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded', Origin: base},
    body: new URLSearchParams({username: 'renata', password})
  });
  assert.equal(signIn.status, 303);
  const cookie = signIn.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  const getWithCookie = path => get(path, { headers: { Cookie: cookie.split(';')[0] } });
  assert.equal((await getWithCookie('/oleje')).status, 200);
  assert.equal((await getWithCookie('/api/oleje')).status, 200);
  assert.equal((await getWithCookie('/__debug')).status, 404);
});
