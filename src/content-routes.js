'use strict';
const content = require('./content');
const views = require('./views');
const catalog = require('./catalog');

const APPS = ['Difuzér', 'Inhalace', 'Koupel', 'Masáž', 'Domácnost', 'Jiné'];
const OK = { oil_added: 'Olej byl přidán do katalogu.', oil_deleted: 'Olej byl smazán.', r_added: 'Recept byl přidán.', r_deleted: 'Recept byl smazán.', saved: 'Knihovna byla uložena.', shown: 'Obsah byl znovu zobrazen.', hidden: 'Obsah byl skryt.', guide_deleted: 'Návod byl odstraněn.', guide_added: 'Návod byl přidán.', safety_added: 'Blok byl přidán.', safety_deleted: 'Blok byl odstraněn.', edited: 'Změny byly uloženy.', reset: 'Obnovena původní verze.' };
const ERR = { used: 'Položka je použitá v receptu. Nejdřív uprav recept, nebo ji skryj.', duplicate: 'Tato položka už existuje. Použij stávající kartu nebo uprav její obsah.', db: 'Uložení do databáze se nepodařilo. Zkus to znovu.', invalid: 'Vyplň povinné údaje (u receptu alespoň jeden olej) a zkontroluj délku textů.', forbidden: 'K této akci nemáš oprávnění.', missing: 'Záznam neexistuje.' };

const clip = (v, max) => String(v || '').trim().slice(0, max);
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const safeUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };

// Úpravy smí admin u všeho; oprávněný uživatel jen u obsahu, který sám přidal (stejné pravidlo jako u mazání).
const mayEdit = (s, x) => !!(s && s.canEdit && x && (s.role === 'admin' || (x.by && x.by === s.user)));
// Zdroje: jeden na řádek ve tvaru „Název | https://odkaz“ (nebo jen odkaz)
const parseSources = text => clip(text, 2000).split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 10).map(l => {
  const i = l.indexOf('|'); const u = safeUrl(i >= 0 ? l.slice(i + 1).trim() : l);
  return u ? [clip(i >= 0 ? l.slice(0, i) : '', 100) || u, u] : null;
}).filter(Boolean);
// Vlastní obrázek ikony: malý PNG/JPEG/WebP jako data URL (zmenšuje se už v prohlížeči).
const ICON_IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+={0,2}$/;
const iconImgFrom = (form, prev = '') => {
  const v = String(form.get('icon_img') || '').trim();
  if (v) return v.length <= 50000 && ICON_IMG_RE.test(v) ? v : prev || '';
  return form.get('icon_img_remove') === '1' ? '' : (prev || '');
};
const oilFields = (form, prevImg = '') => ({ iconImg: iconImgFrom(form, prevImg), name: clip(form.get('name'), 80), latin: clip(form.get('latin'), 100), aroma: clip(form.get('aroma'), 60) || 'Neuvedeno', icon: clip(form.get('icon'), 4) || '🌿', part: clip(form.get('part'), 200), method: clip(form.get('method'), 200), constituents: clip(form.get('constituents'), 200), uses: clip(form.get('uses'), 2000), warnings: clip(form.get('warnings'), 2000), article: clip(form.get('article'), 8000), sources: parseSources(form.get('sources')) });
const safetyFields = form => ({ title: clip(form.get('title'), 100), text: clip(form.get('text'), 2000) });
const safetyValid = f => f.title.length >= 2 && !!f.text;
const oilValid = f => f.name.length >= 2 && !!f.uses && !!f.warnings;
const guideFields = form => ({ title: clip(form.get('title'), 100), category: clip(form.get('category'), 60) || 'Obecné', intro: clip(form.get('intro'), 500), steps: clip(form.get('steps'), 4000).split(/\r?\n/).map(x => x.trim()).filter(Boolean), warning: clip(form.get('warning'), 1000) });
const guideValid = f => f.title.length >= 3 && !!f.intro && f.steps.length > 0;

// Vrací true, pokud požadavek zpracovala. Volá se až po ověření přihlášení.
module.exports = async function handle({ req, res, p, url, form, s, builtin, builtinGuides, builtinSafety = [], html, redirect }) {
  const isGet = req.method === 'GET' || req.method === 'HEAD';
  const isPost = req.method === 'POST';
  const q = k => url.searchParams.get(k);
  const done = (r) => { r(); return true; };
  const notFound = () => done(() => html(res, views.notFound(s), 404));
  try {
    // ---------- Skrytí / zobrazení obsahu (jen správci) ----------
    // Skrytí nikam nepřesměrovává mimo aktuální stránku. Při AJAXu (běžné klikání) se nic nenačítá znovu.
    if (p === '/admin/content/visibility' && isPost) {
      if (!s.canEdit) return notFound();
      const type = clip(form.get('type'), 20);
      const id = clip(form.get('id'), 80);
      const hidden = form.get('hidden') === '1';
      const wantsJson = String(req.headers.accept || '').includes('application/json') || String(form.get('ajax') || '') === '1';
      const requestedReturn = clip(form.get('returnTo'), 300);
      const returnTo = requestedReturn.startsWith('/') && !requestedReturn.startsWith('//') && !requestedReturn.includes('\\') ? requestedReturn : (type === 'oils' ? '/oleje' : type === 'guides' ? '/navody' : type === 'safety' ? '/bezpecnost' : '/recepty');
      const json = (code, body) => done(() => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(body)); });
      const back = key => done(() => redirect(res, returnTo + (returnTo.includes('?') ? '&' : '?') + key));
      if (!['oils', 'guides', 'recipes', 'safety'].includes(type) || !id) return wantsJson ? json(400, { ok: false }) : done(() => redirect(res, returnTo));
      try {
        await content.setHidden(type, id, hidden);
        return wantsJson ? json(200, { ok: true, type, id, hidden }) : back('ok=' + (hidden ? 'hidden' : 'shown'));
      } catch (e) {
        console.error('ADMIN_CONTENT_VISIBILITY_ERROR', e);
        return wantsJson ? json(500, { ok: false }) : back('err=db');
      }
    }

    // ---------- Odstranění článku / návodu (jen správce) ----------
    if (p === '/admin/content/guides/delete' && isPost) {
      if (s.role !== 'admin') return notFound();
      const id = clip(form.get('id'), 80);
      if (!id) return done(() => redirect(res, '/admin?err=content_invalid'));
      try {
        if (builtinGuides.some(g => g.id === id)) {
          await content.deleteGuide(id);            // vestavěný návod: eviduje se v Redis
        } else if (await content.get('guides', id)) {
          await content.del('guides', id);          // návod přidaný přes web: smaže se záznam
        } else {
          return done(() => redirect(res, '/admin?err=content_invalid'));
        }
        return done(() => redirect(res, '/admin?ok=guide_deleted'));
      } catch (e) {
        console.error('ADMIN_GUIDE_DELETE_ERROR', e);
        return done(() => redirect(res, '/admin?err=db'));
      }
    }

    // ---------- Správa olejů přímo v katalogu ----------
    if (p === '/oleje' && isPost) {
      if (!s.canEdit) return notFound();
      const f = oilFields(form);
      if (!oilValid(f)) return done(() => redirect(res, '/oleje?err=invalid'));
      if ((await content.allOils(builtin,true)).some(o=>catalog.norm(o.name)===catalog.norm(f.name)||(o.aliases||[]).some(a=>catalog.norm(a)===catalog.norm(f.name)))) return done(()=>redirect(res,'/oleje?err=duplicate'));
      const o = { id: newId('u'), custom: true, by: s.user, created: new Date().toISOString(), ...f };
      await content.put('oils', o.id, o); return done(() => redirect(res, '/oleje?ok=oil_added'));
    }
    if (p === '/oleje/delete' && isPost) {
      if (!s.canEdit) return notFound();
      const id = clip(form.get('id'), 40); const o = (await content.values('oils')).find(x => x.id === id);
      if (!o || (s.role !== 'admin' && o.by !== s.user)) return done(() => redirect(res, '/oleje?err=forbidden'));
      if ((await content.allRecipes()).some(r=>r.oils.some(x=>x.id===id))) return done(()=>redirect(res,'/oleje?err=used'));
      await content.del('oils', id); return done(() => redirect(res, '/oleje?ok=oil_deleted'));
    }

    // ---------- Úprava hotového oleje ----------
    let em;
    if ((em = p.match(/^\/oleje\/(\w+)\/upravit$/)) && (isGet || isPost)) {
      if (!s.canEdit) return notFound();
      const o = (await content.allOils(builtin, true)).find(x => x.id === em[1]);
      if (!o) return notFound();
      if (!mayEdit(s, o)) return done(() => redirect(res, '/oleje?err=forbidden'));
      if (isGet) return done(() => html(res, views.oilEdit(s, o, { err: ERR[q('err')] })));
      if (form.get('reset') === '1') {
        if (!o.custom && o.edited) await content.del('overrides', 'oils:' + o.id);
        return done(() => redirect(res, '/oleje/' + o.id + '?ok=reset'));
      }
      const f = oilFields(form, o.iconImg);
      if (!oilValid(f)) return done(() => html(res, views.oilEdit(s, { ...o, ...f }, { err: ERR.invalid }), 400));
      if (catalog.norm(f.name)!==catalog.norm(o.name)&&(await content.allOils(builtin,true)).some(x=>x.id!==o.id&&(catalog.norm(x.name)===catalog.norm(f.name)||(x.aliases||[]).some(a=>catalog.norm(a)===catalog.norm(f.name))))) return done(()=>html(res,views.oilEdit(s,{...o,...f},{err:ERR.duplicate}),400));
      const stamp = { updated: new Date().toISOString(), updatedBy: s.user };
      if (o.custom) await content.put('oils', o.id, { ...o, ...f, ...stamp });
      else await content.put('overrides', 'oils:' + o.id, { key: 'oils:' + o.id, data: f, ...stamp });
      return done(() => redirect(res, '/oleje/' + o.id + '?ok=edited'));
    }

    // ---------- Správa bloků v záložce Bezpečnost ----------
    if (p === '/bezpecnost' && isPost) {
      if (!s.canEdit) return notFound();
      const f = safetyFields(form);
      if (!safetyValid(f)) return done(() => redirect(res, '/bezpecnost?err=invalid'));
      const b = { id: newId('s'), custom: true, by: s.user, created: new Date().toISOString(), ...f };
      await content.put('safety', b.id, b); return done(() => redirect(res, '/bezpecnost?ok=safety_added'));
    }
    if (p === '/bezpecnost/delete' && isPost) {
      if (!s.canEdit) return notFound();
      const id = clip(form.get('id'), 40); const b = await content.get('safety', id);
      if (!b || (s.role !== 'admin' && b.by !== s.user)) return done(() => redirect(res, '/bezpecnost?err=forbidden'));
      await content.del('safety', id); return done(() => redirect(res, '/bezpecnost?ok=safety_deleted'));
    }
    if ((em = p.match(/^\/bezpecnost\/(\w+)\/upravit$/)) && (isGet || isPost)) {
      if (!s.canEdit) return notFound();
      const b = (await content.allSafety(builtinSafety)).find(x => x.id === em[1]);
      if (!b) return notFound();
      if (!mayEdit(s, b)) return done(() => redirect(res, '/bezpecnost?err=forbidden'));
      if (isGet) return done(() => html(res, views.safetyEdit(s, b, { err: ERR[q('err')] })));
      if (form.get('reset') === '1') {
        if (!b.custom && b.edited) await content.del('overrides', 'safety:' + b.id);
        return done(() => redirect(res, '/bezpecnost?ok=reset'));
      }
      const f = safetyFields(form);
      if (!safetyValid(f)) return done(() => html(res, views.safetyEdit(s, { ...b, ...f }, { err: ERR.invalid }), 400));
      const stamp = { updated: new Date().toISOString(), updatedBy: s.user };
      if (b.custom) await content.put('safety', b.id, { ...b, ...f, ...stamp });
      else await content.put('overrides', 'safety:' + b.id, { key: 'safety:' + b.id, data: f, ...stamp });
      return done(() => redirect(res, '/bezpecnost?ok=edited'));
    }

    // ---------- Správa návodů přímo v záložce Návody ----------
    if (p === '/navody' && isPost) {
      if (!s.canEdit) return notFound();
      const f = guideFields(form);
      if (!guideValid(f)) return done(() => redirect(res, '/navody?err=invalid'));
      const g = { id: newId('g'), custom: true, by: s.user, created: new Date().toISOString(), ...f };
      await content.put('guides', g.id, g); return done(() => redirect(res, '/navody?ok=guide_added'));
    }
    if (p === '/navody/delete' && isPost) {
      if (!s.canEdit) return notFound();
      const id = clip(form.get('id'), 40); const g = await content.get('guides', id);
      if (!g || (s.role !== 'admin' && g.by !== s.user)) return done(() => redirect(res, '/navody?err=forbidden'));
      await content.del('guides', id); return done(() => redirect(res, '/navody?ok=guide_deleted'));
    }

    // ---------- Úprava hotového návodu / článku ----------
    if ((em = p.match(/^\/navody\/(\w+)\/upravit$/)) && (isGet || isPost)) {
      if (!s.canEdit) return notFound();
      const v = await content.visibility();
      const g = (await content.allGuides(builtinGuides)).find(x => x.id === em[1] && !(v.deletedGuides || []).includes(x.id));
      if (!g) return notFound();
      if (!mayEdit(s, g)) return done(() => redirect(res, '/navody?err=forbidden'));
      if (isGet) return done(() => html(res, views.guideEdit(s, g, { err: ERR[q('err')] })));
      if (form.get('reset') === '1') {
        if (!g.custom && g.edited) await content.del('overrides', 'guides:' + g.id);
        return done(() => redirect(res, '/navody/' + g.id + '?ok=reset'));
      }
      const f = guideFields(form);
      if (!guideValid(f)) return done(() => html(res, views.guideEdit(s, { ...g, ...f }, { err: ERR.invalid }), 400));
      const stamp = { updated: new Date().toISOString(), updatedBy: s.user };
      if (g.custom) await content.put('guides', g.id, { ...g, ...f, ...stamp });
      else await content.put('overrides', 'guides:' + g.id, { key: 'guides:' + g.id, data: f, ...stamp });
      return done(() => redirect(res, '/navody/' + g.id + '?ok=edited'));
    }

    // ---------- Přidat / odebrat olej z knihovny jedním kliknutím ----------
    if (p === '/knihovna/prepni' && isPost) {
      if (!s) return notFound();
      const id = clip(form.get('id'), 40);
      const all = await content.allOils(builtin);
      if (!all.some(o => o.id === id)) { if(form.get('ajax')==='1') return done(()=>{res.writeHead(400,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:false}));}); return done(() => redirect(res, '/oleje')); }
      const cur = new Set((await content.get('library', s.user)) || []);
      if (cur.has(id)) cur.delete(id); else cur.add(id);
      await content.put('library', s.user, [...cur]);
      const inLibrary = cur.has(id);
      const wantsJson = String(req.headers.accept || '').includes('application/json') || String(form.get('ajax') || '') === '1';
      if (wantsJson) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end(JSON.stringify({ ok: true, id, inLibrary }));
      }
      return done(() => redirect(res, form.get('next') === 'detail' ? '/oleje/' + id : '/oleje#o-' + id));
    }

    // ---------- Knihovna olejů (jen oprávnění) ----------
    if (p === '/knihovna') {
      if (!s) return notFound();
      const all = await content.allOils(builtin);
      if (isGet) {
        const sel = (await content.get('library', s.user)) || [];
        return done(() => html(res, views.library(s, all, sel, OK[q('ok')])));
      }
      if (isPost) {
        const ids = new Set(all.map(o => o.id));
        const current = (await content.get('library', s.user)) || [];
        const keep = current.filter(i => !ids.has(i)); // neztratit položky z mapy ani skrytého katalogu
        await content.put('library', s.user, [...new Set([...keep, ...form.getAll('oils').filter(i => ids.has(i))])]);
        return done(() => redirect(res, '/knihovna?ok=saved'));
      }
    }

    // ---------- Recepty (čtou všichni, upravují oprávnění) ----------
    if (p === '/recepty' || p.startsWith('/recepty/')) {
      const all = await content.allOils(builtin);              // jen viditelné oleje (pro výběr v novém receptu)
      const everyOil = await content.allOils(builtin, true);   // i skryté, ať se v receptech neukazují jako „smazaný olej“
      const hiddenOils = new Set((await content.visibility()).oils);
      const oilMap = Object.fromEntries(everyOil.map(o => [o.id, { ...o, hiddenOil: hiddenOils.has(o.id) }]));
      const pickable = new Set(all.map(o => o.id));
      let lib = new Set((await content.get('library', s.user)) || []);
      const withMissing = r => ({ ...r, oils:r.oils.map(x=>({...x,id:catalog.normalizeId(x.id)})), missing: catalog.missing(r,lib,pickable) });

      if (p === '/recepty' && isGet) {
        const text = catalog.norm(q('q'));
        const app = APPS.includes(q('aplikace')) ? q('aplikace') : '';
        const only = !!lib && q('filtr') === 'moje';
        const visibility = await content.visibility();
        let list = (await content.allRecipes()).map(r => ({ ...withMissing(r), hidden: (visibility.recipes || []).includes(r.id) }));
        list = list.filter(r => (s.canEdit || !r.hidden)
          && (!text || catalog.norm(r.title + ' ' + r.oils.map(x => [oilMap[x.id]?.name,oilMap[x.id]?.latin,...(oilMap[x.id]?.aliases||[])].join(' ')).join(' ')).includes(text))
          && (!q('olej') || r.oils.some(x=>x.id===q('olej'))) && (!app || r.application === app) && (!only || r.missing.length === 0));
        list.sort((a, b) => Number(a.hidden) - Number(b.hidden));
        return done(() => html(res, views.recipes(s, list, oilMap, all, { q: q('q') || '', app, only, hasLib: !!lib, oil: q('olej') || '', apps: APPS, visibility, ok: OK[q('ok')], err: ERR[q('err')] })));
      }
      // společné čtení polí receptu (přidání i úprava); smí se vybrat jen existující olej z povolené množiny
      const recipeFields = (allowed) => {
        const oilsSel = [...new Set(form.getAll('oils'))].filter(id => allowed.has(id) && oilMap[id]).map(id => {
          const d = parseInt(form.get('drops_' + id), 10);
          return { id, drops: d >= 1 && d <= 100 ? d : null };
        });
        return { title: clip(form.get('title'), 100), application: APPS.includes(form.get('application')) ? form.get('application') : 'Jiné', oils: oilsSel, steps: clip(form.get('steps'), 4000), note: clip(form.get('note'), 1000) };
      };
      const recipeValid = f => f.title.length >= 3 && !!f.steps && f.oils.length > 0;
      if (p === '/recepty' && isPost) {
        if (!s.canEdit) return notFound();
        const f = recipeFields(pickable);
        if (!recipeValid(f)) return done(() => redirect(res, '/recepty?err=invalid'));
        if ((await content.allRecipes()).some(r=>catalog.norm(r.title)===catalog.norm(f.title)&&r.oils.map(x=>x.id).sort().join(',')===f.oils.map(x=>x.id).sort().join(','))) return done(()=>redirect(res,'/recepty?err=duplicate'));
        const r = { id: newId('r'), by: s.user, created: new Date().toISOString(), ...f };
        await content.put('recipes', r.id, r);
        return done(() => redirect(res, '/recepty?ok=r_added'));
      }
      const rem = p.match(/^\/recepty\/(\w+)\/upravit$/);
      if (rem && (isGet || isPost)) {
        if (!s.canEdit) return notFound();
        const r = await content.get('recipes', rem[1]);
        if (!r) return notFound();
        if (!mayEdit(s, r)) return done(() => redirect(res, '/recepty?err=forbidden'));
        const own = new Set(r.oils.map(x => x.id));                       // olej, který recept už používá, zůstane k výběru i když je skrytý
        const choices = everyOil.filter(o => pickable.has(o.id) || own.has(o.id));
        if (isGet) return done(() => html(res, views.recipeEdit(s, r, choices, APPS, { err: ERR[q('err')] })));
        const f = recipeFields(new Set(choices.map(o => o.id)));
        if (!recipeValid(f)) return done(() => html(res, views.recipeEdit(s, { ...r, ...f }, choices, APPS, { err: ERR.invalid }), 400));
        await content.put('recipes', r.id, { ...r, ...f, updated: new Date().toISOString(), updatedBy: s.user });
        return done(() => redirect(res, '/recepty/' + r.id + '?ok=edited'));
      }
      if (p === '/recepty/delete' && isPost) {
        if (!s.canEdit) return notFound();
        const id = clip(form.get('id'), 40);
        const r = await content.get('recipes', id);
        if (!r) return done(() => redirect(res, '/recepty?err=missing'));
        if (s.role !== 'admin' && r.by !== s.user) return done(() => redirect(res, '/recepty?err=forbidden'));
        await content.del('recipes', id);
        return done(() => redirect(res, '/recepty?ok=r_deleted'));
      }
      const m = p.match(/^\/recepty\/(\w+)$/);
      if (m && isGet) {
        const r = (await content.allRecipes()).find(x=>x.id===m[1]);
        if (!r) return notFound();
        const visibility = await content.visibility();
        if (!s.canEdit && (visibility.recipes || []).includes(r.id)) return notFound();
        if (r.mapAnchor) return done(()=>redirect(res,'/mapa#'+r.mapAnchor));
        const canDelete = s.canEdit && (s.role === 'admin' || r.by === s.user);
        return done(() => html(res, views.recipe(s, withMissing(r), oilMap, canDelete, { ok: OK[q('ok')] })));
      }
      return notFound();
    }
  } catch (e) {
    console.error('CONTENT_ERROR', p, e);
    return done(() => html(res, views.errorPage(s, 'Operace s databází se nepodařila. Zkontroluj na Vercelu připojení Upstash Redis a zkus to znovu.'), 500));
  }
  return false;
};
