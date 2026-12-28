'use strict';
// Autorský obsah mapy není ve /public. JSON se načítá na serveru a odesílá až po kontrole účtu.
const map = require('../data/map.json');
const content = require('./content');
const allowed = s => !!s && (s.role === 'admin' || process.env.MAP_ACCESS === 'members');
const has = id => Object.prototype.hasOwnProperty.call(map.catalog, id);
const key = id => map.links[id] || 'map:' + id;
const fromLibrary = library => Object.keys(map.catalog).filter(id => library.has(key(id)));
const readLibrary = async user => {
  const values = await content.get('library', user);
  if (values !== null && !Array.isArray(values)) throw new Error('Neplatná knihovna');
  return new Set(values || []);
};
function extras(library, visibleOils) {
  const visible = new Set(visibleOils.map(o => o.id));
  return fromLibrary(new Set(library)).filter(id => !visible.has(key(id))).map(id => ({
    id, name: map.catalog[id][0], latin: map.catalog[id][1]
  }));
}
const oilAnchor = id => Object.keys(map.links).find(m => map.links[m] === id);
const encode = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
async function page(s, builtin) {
  const library = await readLibrary(s.user);
  const visible = new Set((await content.allOils(builtin)).map(o => o.id));
  const links = Object.fromEntries(Object.entries(map.links).filter(([, id]) => visible.has(id)));
  return map.html.replace('<!-- MAP_REVIEW -->', s.role === 'admin' && process.env.MAP_ACCESS !== 'members'
    ? '<div class="map-review">Pracovní verze pro autorskou kontrolu. Zatím viditelná jen správci.</div>'
    : '').replace('__REKAJI_MAP_CONTEXT__', encode({ selected: fromLibrary(library), links }));
}
async function update(s, ids, selected) {
  if (!Array.isArray(ids) || !ids.length || ids.length > Object.keys(map.catalog).length || !ids.every(has) || !['0', '1'].includes(selected)) return null;
  const library = await readLibrary(s.user);
  for (const id of new Set(ids)) {
    if (selected === '1') library.add(key(id));
    else library.delete(key(id));
  }
  await content.put('library', s.user, [...library]);
  return { ok: true, selected: fromLibrary(library) };
}
module.exports = { allowed, page, update, extras, oilAnchor };
