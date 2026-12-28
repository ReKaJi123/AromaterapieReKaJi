'use strict';
// Obsah přidávaný oprávněnými osobami: oleje (články), recepty, knihovny olejů.
// Upstash Redis (Vercel) nebo lokální soubor (vývoj).
const fs = require('fs');
const path = require('path');
const catalog = require('./catalog');

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const remote = !!(URL_ && TOKEN);
const FILE = path.join(__dirname, '..', 'data', 'content.local.json');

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

// kolekce: 'oils', 'recipes', 'library', 'settings'
exports.get = async (coll, key) => {
  let value;
  if (remote) { const v = await cmd(['HGET', coll, key]); value = v ? JSON.parse(v) : null; }
  else { needDb(); value = (readFile()[coll] || {})[key] || null; }
  return coll === 'library' ? catalog.normalizeLibrary(value) : value;
};
exports.put = async (coll, key, val) => {
  if (coll === 'library') val = catalog.normalizeLibrary(val);
  if (remote) return cmd(['HSET', coll, key, JSON.stringify(val)]);
  needDb(); const d = readFile(); d[coll] = d[coll] || {}; d[coll][key] = val; writeFile(d);
};
exports.del = async (coll, key) => {
  if (remote) return cmd(['HDEL', coll, key]);
  needDb(); const d = readFile(); if (d[coll]) delete d[coll][key]; writeFile(d);
};
exports.values = async coll => {
  let map = {};
  if (remote) {
    const flat = (await cmd(['HGETALL', coll])) || [];
    for (let i = 0; i < flat.length; i += 2) map[flat[i]] = JSON.parse(flat[i + 1]);
  } else { needDb(); map = readFile()[coll] || {}; }
  return Object.values(map).sort((a, b) => String(a.created || '').localeCompare(String(b.created || '')));
};

// Stav viditelnosti obsahu. Skrytý obsah není dostupný běžným uživatelům,
// ale správci ho mohou v administraci znovu zobrazit.
exports.visibility = async () => {
  try {
    const v = await exports.get('settings', 'visibility');
    return { oils: Array.isArray(v?.oils) ? v.oils : [], guides: Array.isArray(v?.guides) ? v.guides : [], recipes: Array.isArray(v?.recipes) ? v.recipes : [], safety: Array.isArray(v?.safety) ? v.safety : [], deletedGuides: Array.isArray(v?.deletedGuides) ? v.deletedGuides : [] };
  } catch (e) {
    console.error('CONTENT_VISIBILITY_ERROR', e);
    return { oils: [], guides: [], recipes: [], safety: [], deletedGuides: [] };
  }
};
exports.setHidden = async (type, id, hidden) => {
  if (!['oils', 'guides', 'recipes', 'safety'].includes(type)) throw new Error('Neplatný typ obsahu');
  const v = await exports.visibility();
  const list = new Set(v[type]);
  if (hidden) list.add(id); else list.delete(id);
  v[type] = [...list];
  return exports.put('settings', 'visibility', v);
};

// Trvalé odstranění článku/návodu. Protože vestavěné návody jsou součástí nasazeného
// kódu, jejich odstranění se eviduje v Redis (nepřepisuje se guides.json).
exports.deleteGuide = async id => {
  const v = await exports.visibility();
  const list = new Set(v.deletedGuides || []);
  list.add(id);
  v.deletedGuides = [...list];
  // Zároveň ho skryjeme, aby staré odkazy nikdy neprošly.
  const hidden = new Set(v.guides || []);
  hidden.add(id);
  v.guides = [...hidden];
  return exports.put('settings', 'visibility', v);
};

// Úpravy vestavěných olejů a návodů. Soubory oils.json / guides.json jsou součástí nasazeného kódu,
// proto se změny ukládají do Redis (kolekce 'overrides') a při čtení se na vestavěný záznam „nalepí“.
exports.overrides = async () => {
  try {
    const map = {};
    for (const o of await exports.values('overrides')) if (o && o.key) map[o.key] = o;
    return map;
  } catch (e) { console.error('CONTENT_OVERRIDES_ERROR', e); return {}; }
};
exports.withOverrides = async (type, items) => {
  const ov = await exports.overrides();
  return items.map(i => ov[type + ':' + i.id] ? { ...i, ...ov[type + ':' + i.id].data, edited: true, updated: ov[type + ':' + i.id].updated } : i);
};
exports.allSafety = async builtin => [...(await exports.withOverrides('safety', builtin)), ...(await exports.values('safety'))];
exports.visibleSafety = async builtin => { const v = await exports.visibility(); const hidden = new Set(v.safety || []); return (await exports.allSafety(builtin)).filter(b => !hidden.has(b.id)); };
exports.allGuides = async builtin => [...(await exports.withOverrides('guides', builtin)), ...(await exports.values('guides'))];

// Vrací všechny oleje pro interní použití. Ve výchozím režimu skryté oleje odfiltruje.
exports.allOils = async (builtin, includeHidden = false) => {
  try {
    const all = [...(await exports.withOverrides('oils', builtin)), ...(await exports.values('oils'))];
    if (includeHidden) return all;
    const v = await exports.visibility();
    const hidden = new Set(v.oils);
    return all.filter(o => !hidden.has(o.id));
  } catch (e) {
    console.error('CONTENT_OILS_ERROR', e); return [...builtin];
  }
};

exports.visibleGuides = async guides => {
  const v = await exports.visibility();
  const hidden = new Set([...(v.guides || []), ...(v.deletedGuides || [])]);
  return (await exports.allGuides(guides)).filter(g => !hidden.has(g.id));
};
exports.allRecipes = async () => [...catalog.recipes, ...(await exports.values('recipes'))].map(r=>({...r,oils:r.oils.map(x=>({...x,id:catalog.normalizeId(x.id)}))}));
exports.visibleRecipes = async () => { const v = await exports.visibility(); const hidden = new Set(v.recipes || []); return (await exports.allRecipes()).filter(r => !hidden.has(r.id)); };
