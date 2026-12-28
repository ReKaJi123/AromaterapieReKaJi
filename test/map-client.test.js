'use strict';
// Lightweight DOM stand-in: exercises the actual embedded script, not a rendered browser.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('../data/map.json');
const canonical=require('../src/catalog');
test('map client initialization, navigation, search, selection, import and failed save',async()=>{
 class Node {
  constructor(tag='DIV',id=''){this.tagName=tag.toUpperCase();this.id=id;this.dataset={};this.children=[];this.value='';this.hidden=false;this.checked=false;this.disabled=false;this.attributes={};this.classes=new Set();this.classList={add:k=>this.classes.add(k),toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k)};this._text='';this.innerSelectors=new Map();}
  set textContent(x){this._text=x;this.children=[];}get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  appendChild(x){this.children.push(x);x.parentNode=this;return x;}
  append(...items){items.forEach(x=>this.appendChild(x));}
  querySelector(sel){if(!this.innerSelectors.has(sel)){const n=new Node();n._text=sel;this.innerSelectors.set(sel,n);}return this.innerSelectors.get(sel);}
  querySelectorAll(sel){return sel==='.safe details p'?Array.from({length:5},()=>new Node()):[];}
  closest(sel){return this.tagName==='SECTION'?this:this.parentSection||null;}
  setAttribute(k,v){this.attributes[k]=v;}removeAttribute(k){delete this.attributes[k];}
  insertAdjacentElement(_,n){this.appendChild(n);}
  cloneNode(){return new Node(this.tagName);}
  scrollIntoView(){} focus(){} blur(){} addEventListener(){}
 }
 const nodes=new Map();
 for(const [,tag,id] of source.html.matchAll(/<([a-z0-9]+)\b[^>]*\bid="([^"]+)"/gi))nodes.set(id,new Node(tag,id));
 const sections=[...nodes.values()].filter(n=>n.tagName==='SECTION');
 for(const section of sections){
  const html=source.html.split('<section id="'+section.id+'"')[1]?.split('</section>')[0]||'';
  assert(html,'missing section '+section.id);
  if(/^r_/.test(section.id))assert(/class="[^"]*\bstock\b[^"]*"/.test(html),'missing stock '+section.id);
 }
 nodes.get('map-context').textContent=JSON.stringify({selected:['o2'],links:{...canonical.links,c_u_test:'u_test'},catalog:{...source.catalog,c_u_test:['Zkušební olej','Test']},formulas:{...source.formulas,c_r_test:['Zkušební recept',['c_u_test'],'','Jiné']},blocked:[],external:{c_u_test:'/oleje/u_test',c_r_test:'/recepty/r_test'},additional:[['c_u_test','Zkušební olej','Test','Rostlina'],['c_r_test','Zkušební recept','Zkušební olej','Recept']]});
 nodes.get('backup').parentSection=nodes.get('moje');
 const own=[...source.html.matchAll(/data-own="([^"]+)"/g)].map(([,id])=>{const n=new Node('button');n.dataset.own=id;return n;});
 const selectors=new Map();
 const document={
  body:new Node('body'),getElementById:id=>nodes.get(id)||null,
  createElement:tag=>new Node(tag),
  querySelectorAll:s=>s==='section'?sections:s==='[data-own]'?own:[],
  querySelector:s=>{if(!selectors.has(s))selectors.set(s,new Node());return selectors.get(s);},
  addEventListener(){}
 };
 const serverStock=new Set(['o2']);let reject=false;
 const context=vm.createContext({document,window:{scrollTo(){}},location:{hash:''},history:{state:null},URLSearchParams,console,fetch:async(url,params)=>{
  assert.equal(url,'/api/mapa/knihovna');assert.equal(params.method,'POST');
  if(reject)return {ok:false};
  for(const id of params.body.getAll('id')){assert(Object.hasOwn(source.catalog,id)||id==='c_u_test');if(params.body.get('selected')==='1')serverStock.add(id);else serverStock.delete(id);}
  return {ok:true,json:async()=>({ok:true,selected:[...serverStock]})};
 }});
 const code=source.html.match(/<script>const data=([\s\S]*?)<\/script>/);
 assert(code);
 vm.runInContext('const data='+code[1],context);
 const run=expr=>vm.runInContext(expr,context);
 assert.match(nodes.get('totals').textContent,/Vybráno 1/);
 assert.equal(sections.filter(n=>!n.hidden).length,1);
 for(const id of sections.map(n=>n.id)){run('show('+JSON.stringify(id)+')');assert.equal(sections.filter(n=>!n.hidden).length,1,id);assert(!nodes.get(id).hidden,id);}
 assert.equal(run("match('rýma','')[0][0]"),'t6');
 assert.equal(run("match('nemůžu dýchat','').map(x=>x[0]).join(',')"),'t13');
 assert.equal(run("match('Vlastní tempo','Emoce')[0][0]"),'m24');
 for(let i=0;i<100;i++)assert(/^m([1-9]|[1-5][0-9]|6[0-2])$/.test(run('pick(0)')));
 await run("toggleOil('oa1',true)");assert.match(nodes.get('totals').textContent,/Vybráno 2/);
 assert.equal(nodes.get('mapStatus').textContent,'Uloženo do knihovny.');
 nodes.get('paste').value='RK1-13-berg';await nodes.get('import').onclick();
 assert.match(nodes.get('totals').textContent,/Vybráno 4/);
 assert(serverStock.has('o13')&&serverStock.has('oberg'));
 await run("toggleOil('o2',false)");assert(!serverStock.has('o2'));
 reject=true;await run("toggleOil('o8',true)");assert(!serverStock.has('o8'));
 assert.match(nodes.get('mapStatus').textContent,/nebylo potvrzeno/);
 assert.equal(run("selected.has('o8')"),false);
 reject=false;
 await run("toggleOil('o7',true)");
 assert.equal(run("choices(selected)[0].includes('r_sije')"),false);
 await run("toggleOil('o2',true)");
 assert.equal(run("choices(selected)[0].includes('r_sije')"),true);
 for(const id of Object.keys(source.catalog))await run('toggleOil('+JSON.stringify(id)+',true)');
 assert.equal(run('choices(selected)[0].length'),18);
 assert.equal(run("match('Zkušební recept','Recept')[0][0]"),'c_r_test');
 await run("toggleOil('c_u_test',true)");
 assert.equal(run('choices(selected)[0].length'),19);
 assert(!nodes.get('code').value.includes('c_u_test'));


});
