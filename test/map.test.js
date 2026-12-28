'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { randomBytes, scryptSync } = require('node:crypto');
const map = require('../data/map.json');
const builtin = require('../data/oils.json');
const canonical=require('../src/catalog');

test('complete map, unique IDs, working internal links, and exact shared oil keys', () => {
  const sectionIds = [...map.html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map(m => m[1]);
  for (let i=1;i<=43;i++) assert(sectionIds.includes('t'+i),'body '+i);
  for (let i=1;i<=62;i++) assert(sectionIds.includes('m'+i),'emotion '+i);
  assert.equal(sectionIds.filter(id=>/^t\d+$/.test(id)).length,43);
  assert.equal(sectionIds.filter(id=>/^m\d+$/.test(id)).length,62);
  assert.equal(sectionIds.filter(id=>/^r_/.test(id)).length,18);
  assert.equal(Object.keys(map.catalog).length,66);
  for (const id of Object.keys(map.catalog)) assert(sectionIds.includes(id),id);
  const ids = [...map.html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length,new Set(ids).size,'duplicate IDs');
  for(const [,anchor] of map.html.matchAll(/href="#([^"]+)"/g)) assert(ids.includes(anchor),anchor);
  assert.deepEqual(Object.values(map.links).sort(),builtin.map(x=>x.id).sort());
  assert(!map.html.includes('localStorage.setItem(storeKey'));
  assert.equal(canonical.oils.length,66);
  assert.equal(new Set(canonical.oils.map(o=>o.id)).size,66);
  assert.equal(canonical.recipes.length,18);
  assert.equal(new Set(canonical.recipes.map(r=>r.id)).size,18);
  for(const r of canonical.recipes){
    assert(r.oils.every(x=>canonical.oils.some(o=>o.id===x.id)));
    assert(sectionIds.includes(r.mapAnchor));
    const section=map.html.split('<section id="'+r.mapAnchor+'">')[1].split('</section>')[0];
    const actual=[...section.matchAll(/class="oilname" href="#([^"]+)"/g)].map(m=>canonical.links[m[1]]);
    assert.deepEqual(new Set(actual),new Set(r.oils.map(x=>x.id)),r.title);

  }
  assert.deepEqual(canonical.normalizeLibrary(['map:oa1','MAP_oa1','map:o2','EO001','custom']),['MAP_oa1','EO001','custom']);

});

test('Vercel-mode HTTP, access, shared library, isolation and database failures', async t => {
  const token = randomBytes(32).toString('hex');
  const password = randomBytes(20).toString('hex');
  const db = new Map();
  let rejectWrites = false;
  const hash = () => {
    const salt=randomBytes(16);
    return salt.toString('hex')+':'+scryptSync(password,salt,64).toString('hex');
  };
  db.set('users',new Map(['test_a','test_b'].map(u=>[u,JSON.stringify({hash:hash(),active:true,editor:false})])));
  const mock = http.createServer(async(req,res)=>{
    let body=''; for await (const chunk of req) body+=chunk;
    if(req.headers.authorization!=='Bearer '+token) {res.writeHead(401);return res.end();}
    const [cmd,coll,field,value]=JSON.parse(body);
    if(rejectWrites && coll==='library' && cmd==='HSET') {
      res.writeHead(503,{'Content-Type':'application/json'});return res.end(JSON.stringify({error:'test outage'}));
    }
    const bucket=db.get(coll)||new Map();db.set(coll,bucket);
    let result=null;
    if(cmd==='HGET') result=bucket.get(field)||null;
    else if(cmd==='HSET') {bucket.set(field,value);result=1;}
    else if(cmd==='HGETALL') result=[...bucket].flat();
    else if(cmd==='HDEL') result=Number(bucket.delete(field));
    else {res.writeHead(400);return res.end();}
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({result}));
  });
  async function listen(server){await new Promise(r=>server.listen(0,'127.0.0.1',r));return 'http://127.0.0.1:'+server.address().port;}
  const dbUrl=await listen(mock);
  t.after(()=>mock.close());
  // Stejné názvy proměnných jako v reálné integraci Vercel Marketplace.
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  Object.assign(process.env,{VERCEL:'1',SESSION_SECRET:randomBytes(32).toString('hex'),ADMIN_USERS:'renata',ADMIN_RENATA_PASSWORD:password,KV_REST_API_URL:dbUrl,KV_REST_API_TOKEN:token,REGISTRATION_MODE:'off',MAP_ACCESS:'admin',GA_MEASUREMENT_ID:'',ECOMAIL_API_KEY:'',ECOMAIL_LIST_ID:''});
  const server=http.createServer(require('../app'));
  const base=await listen(server);t.after(()=>server.close());
  const get=(route,cookie)=>fetch(base+route,{redirect:'manual',headers:cookie?{Cookie:cookie}:{}});
  function post(route,cookie,body,origin=base){
    return fetch(base+route,{method:'POST',redirect:'manual',headers:{Accept:'application/json',...(origin?{Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(body)});
  }
  async function login(username) {
    const r=await post('/login',null,{username,password});assert.equal(r.status,303);
    const cookie=r.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);return cookie.split(';')[0];
  }
  async function state(cookie) {
    const r=await get('/mapa',cookie);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
    const page=await r.text();
    return JSON.parse(page.match(/<script type="application\/json" id="map-context">(.*?)<\/script>/s)[1]);
  }
  const save=(c,id,selected='1')=>post('/api/mapa/knihovna',c,{id,selected});
  assert.equal((await get('/mapa')).status,303);
  assert.equal((await save(null,'o2')).status,401);
  assert.equal((await get('/data/map.json')).status,303);
  const admin=await login('renata'),a=await login('test_a'),b=await login('test_b');
  assert.equal((await get('/data/map.json',admin)).status,404);
  assert.equal((await get('/data/map.json',a)).status,404);
  db.set('profile', new Map(['renata','test_a','test_b'].map(u=>[u,JSON.stringify({callName:u})])));
  const preview=admin+'; viewas=user';
  for(const c of [admin,a,b,preview]) {
    const home=await get('/',c);
    assert.equal(home.status,200);
    const markup=await home.text();
    assert.match(markup,/<a href="\/mapa">Mapa EO<\/a>/);
    assert.match(markup,/<h3>Mapa EO<\/h3>/);
    const header = markup.match(/<header>[\s\S]*?<\/header>/)[0];
    const nav = header.match(/<nav[^>]*>[\s\S]*?<\/nav>/)[0];
    const expected = ['/oleje','/navody','/recepty','/mapa','/knihovna','/bezpecnost','/kontakt'];
    assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1]).slice(0,7),expected);
    const top = header.match(/<div class="header-top">[\s\S]*?<nav/)[0];
    assert.match(top,/<div class="header-actions">[\s\S]*?class="news-banner"[\s\S]*?id="theme-toggle"/);
    assert.equal((header.match(/class="news-banner"/g)||[]).length,1);
    const hub = markup.match(/<div class="hub">[\s\S]*?<\/div><\/section>/)[0];
    assert.deepEqual([...hub.matchAll(/class="card tile" href="([^"]+)"/g)].map(m=>m[1]).slice(0,7),expected);
    assert.deepEqual((await state(c)).selected,[]);
    const page=await (await get('/mapa',c)).text();
    assert.match(page,/Mapa EO · Domů/);
    assert.doesNotMatch(page,/Zatím viditelná jen správci/);
    assert.match(await (await get('/oleje/EO001',c)).text(),/\/mapa#o2/);
  }
  assert.doesNotMatch(await (await get('/login')).text(),/<a href="\/mapa">Mapa EO<\/a>/);
  assert.doesNotMatch(await (await get('/',preview)).text(),/<a href="\/admin">/);
  delete process.env.MAP_ACCESS;
  assert.equal((await get('/mapa',a)).status,200);
  for(const route of ['/oleje','/navody','/recepty','/bezpecnost','/knihovna','/ucet','/kontakt']){
    const response=await get(route,a);
    assert.equal(response.status,200,route);
    assert.match(await response.text(),/<a href="\/mapa">Mapa EO<\/a>/,route);
  }
  assert.equal((await post('/api/mapa/knihovna',a,{id:'o2',selected:'1'},'https://example.test')).status,403);
  assert.equal((await post('/api/mapa/knihovna',a,{id:'o2',selected:'1'},'')).status,403);
  assert.equal((await save(a,'__proto__')).status,400);
  assert.equal((await save(a,'o2','unexpected')).status,400);
  assert.equal((await post('/knihovna/prepni',a,{id:'EO001',ajax:'1'})).status,200);
  assert.deepEqual((await state(a)).selected,['o2']);
  assert.deepEqual((await state(b)).selected,[]);
  assert.equal((await save(a,'oa1')).status,200);
  assert.match(await (await get('/knihovna',a)).text(),/\/mapa#oa1/);
  assert.match(await (await get('/oleje/MAP_oa1',a)).text(),/\/mapa#oa1/);
  assert.deepEqual(JSON.parse(db.get('library').get('test_a')),['EO001','MAP_oa1']);
  assert.equal((await post('/knihovna',a,[['oils','EO001'],['oils','MAP_oa1']])).status,303);
  assert.deepEqual(new Set(JSON.parse(db.get('library').get('test_a'))),new Set(['EO001','MAP_oa1']));
  const bulk=await post('/api/mapa/knihovna',a,[['id','o13'],['id','oberg'],['selected','1']]);
  assert.equal(bulk.status,200);
  assert.deepEqual(new Set((await bulk.json()).selected),new Set(['o2','oa1','o13','oberg']));
  assert.equal((await save(a,'o2','0')).status,200);
  assert(!JSON.parse(db.get('library').get('test_a')).includes('EO001'));
  assert.equal((await save(b,'o2')).status,200);
  assert.deepEqual((await state(b)).selected,['o2']);
  assert(!((await state(a)).selected.includes('o2')));
  // All catalog profiles and recipes are reachable. Legacy selections migrate without duplicates.
  const list=await (await get('/api/oleje',a)).json();
  assert.equal(list.length,66);
  assert.equal(new Set(list.map(o=>o.id)).size,66);
  const recipesPage=await (await get('/recepty',a)).text();
  assert.match(recipesPage,/18 receptů/);
  for (const o of canonical.oils) {
    const page=await get('/oleje/'+o.id,a);assert.equal(page.status,200,o.id);
    assert((await page.text()).includes('/mapa#'+o.mapAnchor),o.id);
  }
  for(const r of canonical.recipes) {
    assert(recipesPage.includes('/recepty/'+r.id),r.id);
    const detail=await get('/recepty/'+r.id,a);
    assert.equal(detail.status,303);assert.equal(detail.headers.get('location'),'/mapa#'+r.mapAnchor);
  }
  db.get('library').set('test_a',JSON.stringify(['map:oa1','MAP_oa1','map:o2','unrelated']));
  assert.deepEqual(new Set((await state(a)).selected),new Set(['oa1','o2']));
  assert.match(await (await get('/knihovna',a)).text(),/2 položky/);
  assert.equal((await save(a,'o7')).status,200);
  assert(JSON.parse(db.get('library').get('test_a')).includes('unrelated'));
  assert.match(await (await get('/recepty?filtr=moje',a)).text(),/Na ztuhlá ramena/);
  const ctx=await state(a);
  assert(ctx.formulas.r_sije[1].every(id=>ctx.selected.includes(id)));
  assert.match(await (await get('/oleje/MAP_o7',a)).text(),/Na ztuhlá ramena/);
  // Hidden oil cannot be selected or satisfy recipes; hidden recipe is removed from both lists.
  db.set('settings',new Map([['visibility',JSON.stringify({oils:['EO001'],recipes:['MAP_r_bedra']})]]));
  assert.equal((await (await get('/api/oleje',a)).json()).length,65);
  assert.equal((await get('/oleje/EO001',a)).status,404);
  assert.equal((await get('/recepty/MAP_r_bedra',a)).status,404);
  assert.equal((await save(a,'o2')).status,400);
  const hidden=await state(a);
  assert(!hidden.selected.includes('o2'));assert(!hidden.links.o2);
  assert(hidden.blocked.includes('o2')&&hidden.blocked.includes('r_bedra'));
  assert(!hidden.formulas.r_bedra);
  assert(!(await (await get('/recepty?filtr=moje',a)).text()).includes('Na ztuhlá ramena'));
  db.delete('settings');
  // New custom oils & recipes are reflected in the map without manually adding them there.
  const custom={id:'u_test',name:'Zkušební olej',latin:'Test',aroma:'Test',uses:'Test',warnings:'Test',custom:true};
  db.set('oils',new Map([[custom.id,JSON.stringify(custom)]]));
  const customRecipe={id:'r_test',title:'Zkušební recept',application:'Jiné',oils:[{id:custom.id}],steps:'Test'};
  db.set('recipes',new Map([[customRecipe.id,JSON.stringify(customRecipe)]]));
  const updated=await state(a);
  assert.equal(updated.links.c_u_test,'u_test');
  assert.equal(updated.external.c_r_test,'/recepty/r_test');
  assert.equal((await save(a,'c_u_test')).status,200);
  assert.match(await (await get('/knihovna',a)).text(),/Zkušební olej/);
  assert.match(await (await get('/recepty?filtr=moje',a)).text(),/Zkušební recept/);
  assert((await state(a)).selected.includes('c_u_test'));
  // All 66 available: every one of the 18 source recipes is reported as stocked.
  db.get('library').set('test_a',JSON.stringify(canonical.oils.map(o=>o.id)));
  const allCtx=await state(a);
  assert.equal(Object.keys(allCtx.formulas).filter(id=>allCtx.formulas[id][1].every(k=>allCtx.selected.includes(k))).length,18);
  assert.match(await (await get('/recepty?filtr=moje',a)).text(),/18 receptů/);
  db.get('library').set('test_a',JSON.stringify([]));
  rejectWrites=true;
  assert.equal((await save(a,'o8')).status,503);
  assert(!(await state(a)).selected.includes('o8'));
  rejectWrites=false;
  assert.equal((await get('/api/mapa/knihovna',a)).status,405);
  assert.equal((await get('/admin',a)).status,404);
  assert.equal((await get('/admin',admin)).status,200);
  const record=JSON.parse(db.get('users').get('test_b'));
  db.get('users').set('test_b',JSON.stringify({...record,active:false}));
  assert.equal((await get('/mapa',b)).status,303);
  assert.equal((await save(b,'o2')).status,401);
  assert.equal((await post('/logout',a,{})).status,303);
});
