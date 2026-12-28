'use strict';
// Autorské profily a recepty mají stabilní společné ID. Metadata odvozujeme z mapy,
// původní osm karet a jejich ID zachováváme, odborný postup receptu je pouze v mapě.
const map = require('../data/map.json');
const original = require('../data/oils.json');
const own = (obj, k) => Object.hasOwn(obj,k);
const links = Object.fromEntries(Object.keys(map.catalog).map(a => [a,map.links[a] || 'MAP_'+a]));
const reverse = Object.fromEntries(Object.entries(links).map(([a,id]) => [id,a]));
const normalizeId = id => typeof id === 'string' && id.startsWith('map:') && own(links,id.slice(4)) ? links[id.slice(4)] : id;
const normalizeLibrary = list => Array.isArray(list) ? [...new Set(list.filter(x=>typeof x==='string').map(normalizeId))] : list;
const anchor = id => reverse[id] || null;
const norm = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const search = (o,q) => norm([o.name,o.latin,...(o.aliases||[])].join(' ')).includes(norm(q));
const oils = Object.entries(map.catalog).map(([a,[name,latin]])=>{
  const id=links[a], old=original.find(x=>x.id===id);
  return { ...(old || {id,name,latin,icon:'🌿',aroma:a==='orose'?'Hydrolát': 'Profil z Mapy EO',
    uses:'Podrobnosti a autorský profil najdeš v Mapě EO.',warnings:'Před použitím ověř druh přípravku a omezení v Mapě EO.'}),
    mapAnchor:a, aliases:[name,latin], mapOnly:!old };
});
const recipes = Object.entries(map.formulas).map(([a,[title,ids,supplies,method]])=>({
  id:'MAP_'+a, mapAnchor:a, title, oils:ids.map(x=>({id:links[x]})),
  supplies, method, application:/masáž|roll-on/i.test(method)?'Masáž':'Inhalace'
}));
const missing = (r,lib,available) => [...new Set(r.oils.map(x=>normalizeId(x.id)))].filter(id=>!lib.has(id)||!available.has(id));
module.exports={links,anchor,normalizeId,normalizeLibrary,norm,search,oils,recipes,missing};
