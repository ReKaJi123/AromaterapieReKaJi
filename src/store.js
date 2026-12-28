'use strict';
// Úložiště uživatelů: Upstash Redis (Vercel) nebo lokální soubor (vývoj).
const fs = require('fs');
const path = require('path');

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const remote = !!(URL_ && TOKEN);
const FILE = path.join(__dirname, '..', 'data', 'users.local.json');

async function cmd(args) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || 'Chyba databáze');
  return j.result;
}
const readFile = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const writeFile = d => fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
const needDb = () => { if (process.env.VERCEL) throw new Error('Chybí databáze (Upstash Redis).'); };

exports.getUser = async u => {
  if (remote) { const v = await cmd(['HGET', 'users', u]); return v ? JSON.parse(v) : null; }
  needDb(); return readFile()[u] || null;
};
exports.saveUser = async (u, rec) => {
  if (remote) return cmd(['HSET', 'users', u, JSON.stringify(rec)]);
  needDb(); const d = readFile(); d[u] = rec; writeFile(d);
};
exports.deleteUser = async u => {
  if (remote) return cmd(['HDEL', 'users', u]);
  needDb(); const d = readFile(); delete d[u]; writeFile(d);
};
exports.updateUser = async (u, patch) => {
  const current = await exports.getUser(u);
  if (!current) return false;
  const next = { ...current, ...patch };
  await exports.saveUser(u, next);
  return true;
};
exports.listUsers = async () => {
  let map = {};
  if (remote) {
    const flat = (await cmd(['HGETALL', 'users'])) || [];
    for (let i = 0; i < flat.length; i += 2) map[flat[i]] = JSON.parse(flat[i + 1]);
  } else { needDb(); map = readFile(); }
  return Object.entries(map).map(([username, r]) => ({ username, created: r.created, by: r.by, active: r.active !== false, pending: r.pending === true, editor: r.editor === true, passwordChanged: r.passwordChanged || null }))
    .sort((a, b) => a.username.localeCompare(b.username));
};
exports.mode = remote ? 'redis' : 'soubor';
