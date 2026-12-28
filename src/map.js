'use strict';
// Autorský obsah mapy se načítá na serveru až po ověření účtu.
const map = require('../data/map.json');
const catalog = require('./catalog');
const content = require('./content');
const allowed = s => !!s && ['admin', 'user'].includes(s.role);
const readLibrary = async user => {
  const values = await content.get('library', user);
  if (values !== null && !Array.isArray(values)) throw new Error('Neplatná knihovna');
  return new Set(values || []);
};
const oilAnchor = catalog.anchor;
const encode = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
const anchorFor = id => catalog.anchor(id) || 'c_'+id;
async function context(s,builtin) {
  const [library,all,visibility,recipes] = await Promise.all([readLibrary(s.user),content.allOils(builtin,true),content.visibility(),content.allRecipes()]);
  const hidden = new Set(visibility.oils), hiddenRecipes = new Set(visibility.recipes);
  // U všech uživatelů se výpočet dostupnosti řídí publikovanými oleji.
  const entries = {...map.catalog}, links={}, external={}, additional=[], blocked=[];
  for(const o of all) {
    const a=anchorFor(o.id);
    entries[a]=[o.name,o.latin||''];
    if(hidden.has(o.id)){if(o.mapAnchor)blocked.push(a);continue;}
    links[a]=o.id;
    if(!o.mapAnchor){external[a]='/oleje/'+encodeURIComponent(o.id);additional.push([a,o.name,o.latin||'','Rostlina']);}
  }
  const formulas={};
  for(const r of recipes){
    const a=r.mapAnchor||'c_'+r.id;
    if(hiddenRecipes.has(r.id)){if(r.mapAnchor)blocked.push(a);continue;}
    formulas[a]=[r.title,r.oils.map(x=>anchorFor(x.id)),r.supplies||'',r.method||r.application];
    if(!r.mapAnchor){external[a]='/recepty/'+encodeURIComponent(r.id);additional.push([a,r.title,r.oils.map(x=>entries[anchorFor(x.id)]?.[0]||'').join(' '),'Recept']);}
  }
  return {selected:Object.keys(links).filter(a=>library.has(links[a])), links, catalog:entries, formulas, external, additional, blocked};
}
async function page(s,builtin) {
  const ctx=await context(s,builtin);
  // Skrytý profil/recept neukazujeme ani po přímém otevření fragmentu.
  let html=map.html;
  for(const a of ctx.blocked) {
    html=html.replace(new RegExp('<section id="'+a+'">[\\s\\S]*?<\\/section>'),'<section id="'+a+'"><a class="back" href="#domu">‹ Začátek</a><h2>Položka není právě dostupná</h2><p>Vrať se k ostatním profilům nebo receptům.</p></section>');
    // Skrytou položku odstraň z přehledového seznamu; kontextové odkazy na odborných kartách zachováme.
    html=html.replace(new RegExp('<a class="row methodroute" href="#'+a+'">[\\s\\S]*?<\\/a>','g'),'');
  }
  return html.replace('__REKAJI_MAP_CONTEXT__', encode(ctx));
}
async function update(s, ids, selected, builtin) {
  if (!Array.isArray(ids) || !ids.length || !['0', '1'].includes(selected)) return null;
  const [available,library]=await Promise.all([content.allOils(builtin),readLibrary(s.user)]);
  const links=Object.fromEntries(available.map(o=>[anchorFor(o.id),o.id]));
  if(ids.length>Object.keys(links).length||!ids.every(id=>Object.hasOwn(links,id)))return null;
  for(const a of new Set(ids)){if(selected==='1')library.add(links[a]);else library.delete(links[a]);}
  await content.put('library', s.user, [...library]);
  return {ok:true,selected:Object.keys(links).filter(a=>library.has(links[a]))};
}
module.exports = {allowed,page,update,oilAnchor};
