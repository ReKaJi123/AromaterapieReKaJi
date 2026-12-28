const { vocative } = require('./vocative');
const aromaMap = require('./map');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));


// Google Analytics 4: měří se jen po souhlasu návštěvníka a jen pokud je nastavena GA_MEASUREMENT_ID.
const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(process.env.GA_MEASUREMENT_ID || '') ? process.env.GA_MEASUREMENT_ID : '';
const cookieBlock = u => {
  if (!GA_ID) return `<div class="cookie-bar" id="cookie-bar" hidden role="region" aria-label="Informace o cookies">
  <p>Web používá jen nezbytné cookies (přihlášení a nastavení pohledu) a v prohlížeči si pamatuje zvolený světlý/tmavý režim. Žádné analytické ani reklamní cookies nepoužíváme. <a href="/cookies">Více informací</a></p>
  <button type="button" class="btn" id="cookie-ok">Rozumím</button>
</div>
<script>
(function () {
  var bar = document.getElementById("cookie-bar"), ok = document.getElementById("cookie-ok"), seen = false;
  try { seen = localStorage.getItem("cookie-info") === "1"; } catch (e) {}
  if (!seen && bar) bar.hidden = false;
  if (ok) ok.addEventListener("click", function () { try { localStorage.setItem("cookie-info", "1"); } catch (e) {} bar.hidden = true; });
})();
</script>`;
  // správci a jejich náhled se do statistik nezapočítávají
  const track = !(u && u.realAdmin);
  return `<div class="cookie-bar" id="cookie-bar" hidden role="region" aria-label="Souhlas s cookies">
  <p>Nezbytné cookies používáme vždy. Se tvým souhlasem navíc používáme <b>Google Analytics</b> k anonymní statistice návštěvnosti, aby web byl lepší. Souhlas můžeš kdykoli změnit. <a href="/cookies">Více informací</a></p>
  <div class="cookie-actions"><button type="button" class="btn ghost" id="cookie-no">Odmítnout</button><button type="button" class="btn" id="cookie-yes">Přijmout</button></div>
</div>
<script>
(function () {
  var GA = ${JSON.stringify(GA_ID)}, TRACK = ${track ? 'true' : 'false'};
  var bar = document.getElementById("cookie-bar");
  function get() { try { return localStorage.getItem("cookie-consent"); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem("cookie-consent", v); } catch (e) {} }
  function clearGa() {
    var host = location.hostname.split(".");
    document.cookie.split(";").forEach(function (c) {
      var n = c.split("=")[0].trim();
      if (n === "_ga" || n.indexOf("_ga_") === 0 || n === "_gid") {
        [location.hostname, "." + location.hostname, "." + host.slice(-2).join(".")].forEach(function (d) { document.cookie = n + "=; Max-Age=0; Path=/; Domain=" + d; });
        document.cookie = n + "=; Max-Age=0; Path=/";
      }
    });
  }
  function load() {
    if (!TRACK || window.__gaLoaded) return; window.__gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { dataLayer.push(arguments); };
    gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    gtag("js", new Date());
    gtag("config", GA, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA); document.head.appendChild(s);
  }
  var c = get();
  if (c === "granted") load(); else if (c === "denied") clearGa(); else if (bar) bar.hidden = false;
  function choose(v) { set(v); bar.hidden = true; if (v === "granted") load(); else { clearGa(); if (window.__gaLoaded) location.reload(); } }
  var y = document.getElementById("cookie-yes"), n = document.getElementById("cookie-no");
  if (y) y.addEventListener("click", function () { choose("granted"); });
  if (n) n.addEventListener("click", function () { choose("denied"); });
  document.querySelectorAll("#cookie-settings, .cookie-reopen").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); if (bar) bar.hidden = false; }); });
})();
</script>`;
};

// u = { user, role } nebo null (nepřihlášený)
const layout = (title, body, u) => `<!doctype html>
<html lang="cs"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)} · Aromaterapie ReKaJi</title>
<link rel="icon" type="image/png" sizes="512x512" href="/favicon.png">
<link rel="icon" type="image/png" sizes="64x64" href="/favicon-64.png">
<link rel="apple-touch-icon" href="/favicon.png">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f7f6f0" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121714" media="(prefers-color-scheme: dark)">
<script>
(function () {
  try { var t = localStorage.getItem("theme"); if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
})();
</script>
<link rel="stylesheet" href="/style.css"></head><body>
<header><div class="bar"><div class="header-top"><a class="logo" href="/"><img class="brand-mark" src="/logo-motyl.png" alt=""> <span>Aromaterapie <b>ReKaJi</b></span></a>
<div class="header-actions">
<a class="news-banner" href="https://rekaji.cz/aktualne/" target="_blank" rel="noopener noreferrer" aria-label="Aktuálně na webu ReKaJi (nová karta)">Aktuálně <span aria-hidden="true">↗</span></a>
<button type="button" class="theme-btn" id="theme-toggle" aria-label="Přepnout světlý a tmavý režim" title="Světlý / tmavý režim">🌓</button>
</div></div>
 ${u ? `<nav aria-label="Hlavní navigace"><a href="/oleje">Oleje</a><a href="/navody">Návody</a><a href="/recepty">Recepty</a>${aromaMap.allowed(u) ? '<a href="/mapa">Mapa EO</a>' : ''}<a href="/knihovna">Knihovna</a><a href="/bezpecnost">Bezpečnost</a><a href="/kontakt">Kontakt</a>
${u.role === 'admin' ? '<a href="/admin"><b>Správa</b></a>' : ''}
<a href="/ucet">Můj účet</a>
${u.realAdmin ? `<form method="post" action="/pohled" class="inl"><input type="hidden" name="mode" value="${u.previewing ? 'admin' : 'user'}"><button class="viewbtn${u.previewing ? ' on' : ''}" title="Přepnout pohled na web, zůstaneš přihlášený/á jako ${esc(u.user)}">${u.previewing ? '↩ Zpět na správce' : '👁 Zobrazit jako uživatel'}</button></form>` : ''}
<form method="post" action="/logout" class="inl"><span class="who">${esc(u.user)}</span> <button class="linkbtn">Odhlásit</button></form></nav>` : ''}
</div></header>
${u && u.previewing ? '<div class="preview-bar">👁 Prohlížíš web jako běžný uživatel – editace a správa jsou skryté. Jsi stále přihlášený/á jako <b>' + esc(u.user) + '</b>.</div>' : ''}
<main>${body}</main>
<footer>
  <div><b>Renáta Šulcová – Aromaterapie ReKaJi</b></div>
  <div>E-mail: <a href="mailto:aromaterapie@rekaji.cz">aromaterapie@rekaji.cz</a></div>
  <div><a href="/cookies">Cookies a soukromí</a>${GA_ID ? ' · <a href="#" id="cookie-settings">Změnit nastavení cookies</a>' : ''}</div>
</footer>
${cookieBlock(u)}
<script>
(function () {
  var root = document.documentElement;
  var btn = document.getElementById("theme-toggle");
  function isDark() {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function paint() {
    if (btn) { btn.textContent = isDark() ? "☀️" : "🌙"; btn.setAttribute("aria-pressed", isDark() ? "true" : "false"); }
    var c = isDark() ? "#121714" : "#f7f6f0";
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", c); m.removeAttribute("media"); });
  }
  if (btn) btn.addEventListener("click", function () {
    var next = isDark() ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) {}
    paint();
  });
  paint();
})();
</script>
<script>
(function () {
  document.addEventListener('submit', async function (e) {
    const form = e.target.closest ? e.target.closest('form.visibility-form') : null;
    if (!form) return;
    e.preventDefault();
    const btn = form.querySelector('.visibility-btn');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      const body = new URLSearchParams(new FormData(form));
      body.set('ajax', '1');
      const r = await fetch(form.action, { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error('visibility update failed');
      const card = form.closest('.content-card');
      if (card) card.classList.toggle('is-hidden', !!data.hidden);
      form.querySelector('input[name="hidden"]').value = data.hidden ? '0' : '1';
      const label = data.hidden ? 'Znovu zobrazit' : 'Skrýt obsah';
      btn.textContent = data.hidden ? '👁️' : '🙈';
      btn.title = label;
      btn.setAttribute('aria-label', label);
    } catch (err) {
      alert('Změnu viditelnosti se nepodařilo uložit. Zkus to prosím znovu.');
    } finally {
      btn.disabled = false;
    }
  });
  document.addEventListener('click', async function (e) {
    const btn = e.target.closest('.libbtn[data-library-id]');
    if (!btn || btn.disabled) return;
    e.preventDefault();
    const scrollY = window.scrollY;
    const id = btn.dataset.libraryId;
    btn.disabled = true;
    try {
      const body = new URLSearchParams({ id, ajax: '1' });
      const r = await fetch('/knihovna/prepni', { method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error('library update failed');
      btn.classList.toggle('on', !!data.inLibrary);
      const long = btn.dataset.libraryLong === '1';
      if (location.pathname === '/knihovna' && !data.inLibrary) { location.reload(); return; }
      btn.textContent = data.inLibrary ? (long ? 'Odebrat z knihovny' : '✔ V knihovně') : (long ? '📚 Přidat do knihovny' : '+ Do knihovny');
    } catch (err) {
      alert('Knihovnu se nepodařilo aktualizovat. Zkus to prosím znovu.');
    } finally {
      btn.disabled = false;
      window.scrollTo(0, scrollY);
    }
  });
})();
</script>
</body></html>`;

const libBtn = (o, lib, next, long) => lib ? `<button type="button" class="libbtn${lib.has(o.id) ? ' on' : ''}" data-library-id="${esc(o.id)}" data-library-long="${long ? '1' : '0'}">${lib.has(o.id) ? (long ? 'Odebrat z knihovny' : '✔ V knihovně') : (long ? '📚 Přidat do knihovny' : '+ Do knihovny')}</button>` : '';
const visibilityControl = (type, id, hidden, returnTo) => `<form method="post" action="/admin/content/visibility" class="visibility-form"><input type="hidden" name="type" value="${type}"><input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="hidden" value="${hidden ? '0' : '1'}"><input type="hidden" name="returnTo" value="${esc(returnTo)}"><button class="visibility-btn" type="submit" title="${hidden ? 'Znovu zobrazit' : 'Skrýt obsah'}" aria-label="${hidden ? 'Znovu zobrazit' : 'Skrýt obsah'}">${hidden ? '👁️' : '🙈'}</button></form>`;
const mayEdit = (u, x) => !!(u && u.canEdit && x && (u.role === 'admin' || (x.by && x.by === u.user)));
const editLink = href => `<div class="inl"><a class="linkbtn" href="${href}">✏️ Upravit</a></div>`;
const editBtn = (href, label) => `<p><a class="btn" href="${href}" style="display:inline-block;text-decoration:none;margin:0">✏️ ${label}</a></p>`;
const sourcesText = o => (o.sources || []).map(x => x[0] + ' | ' + x[1]).join('\n');
// Ikona oleje: vlastní obrázek (data URL) má přednost před emoji.
const iconHtml = (o, cls = 'oil-img') => o && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/]+={0,2}$/.test(o.iconImg || '') ? `<img class="${cls}" src="${o.iconImg}" alt="" width="48" height="48">` : esc((o && o.icon) || '🌿');
const iconPicker = (o = {}) => `<div class="icon-pick"><label>Ikona – obrázek (nepovinné)<input class="search wide" type="file" accept="image/png,image/jpeg,image/webp" id="icon-file"></label><input type="hidden" name="icon_img" id="icon-img"><div class="icon-prev" id="icon-prev">${o.iconImg ? iconHtml(o, 'oil-img') : ''}</div>${o.iconImg ? `<label class="chk"><input type="checkbox" name="icon_img_remove" value="1"> Odstranit obrázek (použije se emoji)</label>` : ''}<p class="minor">Obrázek se zmenší na čtverec 128 × 128 px. Když ho nahraješ, má přednost před emoji.</p></div>
<script>
(function () {
  var f = document.getElementById('icon-file'), h = document.getElementById('icon-img'), pv = document.getElementById('icon-prev');
  if (!f) return;
  f.addEventListener('change', function () {
    var file = f.files && f.files[0]; h.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { alert('Použij obrázek PNG, JPEG nebo WebP.'); f.value = ''; return; }
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var S = 128, c = document.createElement('canvas'); c.width = c.height = S;
      var x = c.getContext('2d'), m = Math.min(img.width, img.height);
      x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      var d = c.toDataURL('image/webp', 0.85);
      if (d.indexOf('data:image/webp') !== 0) d = c.toDataURL('image/png');
      URL.revokeObjectURL(url);
      if (d.length > 50000) { alert('Obrázek je po zmenšení příliš velký, zkus jednodušší.'); f.value = ''; return; }
      h.value = d; pv.innerHTML = '<img class="oil-img" width="48" height="48" alt="" src="' + d + '">';
    };
    img.onerror = function () { alert('Obrázek se nepodařilo načíst.'); f.value = ''; };
    img.src = url;
  });
})();
</script>`;
const oilFieldsHtml = (o = {}) => `<label>Název *<input class="search wide" name="name" maxlength="80" required value="${esc(o.name || '')}"></label><label>Latinský název<input class="search wide" name="latin" maxlength="100" value="${esc(o.latin || '')}"></label><label>Vůně<input class="search wide" name="aroma" maxlength="60" value="${esc(o.aroma || '')}"></label><label>Ikona<input class="search" name="icon" maxlength="4" placeholder="🌿" value="${esc(o.icon || '')}"></label>${iconPicker(o)}<label>Použitá část rostliny<input class="search wide" name="part" maxlength="200" value="${esc(o.part || '')}"></label><label>Získávání<input class="search wide" name="method" maxlength="200" value="${esc(o.method || '')}"></label><label>Typické složky<input class="search wide" name="constituents" maxlength="200" value="${esc(o.constituents || '')}"></label><label>Praktické využití *<textarea class="search wide" name="uses" maxlength="2000" required>${esc(o.uses || '')}</textarea></label><label>Bezpečnostní upozornění *<textarea class="search wide" name="warnings" maxlength="2000" required>${esc(o.warnings || '')}</textarea></label><label>Článek<textarea class="search wide big" name="article" maxlength="8000">${esc(o.article || '')}</textarea></label><label>Zdroje (každý na nový řádek: Název | https://odkaz)<textarea class="search wide" name="sources" maxlength="2000" placeholder="NCCIH – Lavender | https://www.nccih.nih.gov/">${esc(sourcesText(o))}</textarea></label>`;
const guideFieldsHtml = (g = {}) => `<label>Název *<input class="search wide" name="title" maxlength="100" required value="${esc(g.title || '')}"></label><label>Kategorie<input class="search wide" name="category" maxlength="60" value="${esc(g.category || '')}"></label><label>Krátký úvod *<textarea class="search wide" name="intro" maxlength="500" required>${esc(g.intro || '')}</textarea></label><label>Postup (každý krok na nový řádek) *<textarea class="search wide big" name="steps" maxlength="4000" required>${esc(Array.isArray(g.steps) ? g.steps.join('\n') : (g.steps || ''))}</textarea></label><label>Upozornění<textarea class="search wide" name="warning" maxlength="1000">${esc(g.warning || '')}</textarea></label>`;
const safetyFieldsHtml = (b = {}) => `<label>Nadpis *<input class="search wide" name="title" maxlength="100" required value="${esc(b.title || '')}"></label><label>Text *<textarea class="search wide big" name="text" maxlength="2000" required>${esc(b.text || '')}</textarea></label>`;
const recipeFieldsHtml = (r = {}, apps, oilList) => { const sel = Object.fromEntries((r.oils || []).map(x => [x.id, x.drops])); return `<label>Název receptu *<input class="search wide" name="title" maxlength="100" required value="${esc(r.title || '')}"></label>
<label>Aplikace<select class="search wide" name="application">${apps.map(a => `<option${a === r.application ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
<fieldset class="checks" style="border:0;padding:0;margin:0"><legend class="minor" style="margin-bottom:6px">Použité oleje * (zaškrtni a případně zadej počet kapek)</legend>
${oilList.map(x => `<label class="chk card"><input type="checkbox" name="oils" value="${esc(x.id)}"${x.id in sel ? ' checked' : ''}> <span>${iconHtml(x, 'oil-img oil-img-sm')} ${esc(x.name)}</span> <input class="search" style="max-width:72px" type="number" name="drops_${esc(x.id)}" min="1" max="100" placeholder="kapky" aria-label="Počet kapek ${esc(x.name)}" value="${sel[x.id] ? esc(sel[x.id]) : ''}"></label>`).join('')}</fieldset>
<label>Postup přípravy a použití *<textarea class="search wide big" name="steps" maxlength="4000" required>${esc(r.steps || '')}</textarea></label>
<label>Upozornění (ředění, kdo recept nemá používat)<textarea class="search wide" name="note" maxlength="1000">${esc(r.note || '')}</textarea></label>`; };
const edited = x => x && x.updated ? `<p class="minor">Naposledy upraveno ${esc(String(x.updated).slice(0, 10))}${x.updatedBy ? ' (' + esc(x.updatedBy) + ')' : ''}</p>` : '';
const oilCard = (o, lib, hidden = false, isAdmin = false, returnTo = '/oleje', canDelete = false, canEditItem = false) => `<div class="card content-card${hidden ? ' is-hidden' : ''}${lib ? ' has-lib' : ''}" id="o-${esc(o.id)}"><div class="ic">${iconHtml(o)}</div><h3>${esc(o.name)}</h3><i>${esc(o.latin)}</i><br>
<span class="tag">${esc(o.aroma)}</span><br><a class="more" href="${o.mapOnly && !o.edited && !hidden ? '/mapa#'+esc(o.mapAnchor) : '/oleje/'+esc(o.id)}">Detail →</a>${libBtn(o, lib, 'list')}${canEditItem ? editLink('/oleje/' + esc(o.id) + '/upravit') : ''}${canDelete ? `<form method="post" action="/oleje/delete" onsubmit="return confirm('Opravdu olej odstranit?')"><input type="hidden" name="id" value="${esc(o.id)}"><button class="linkbtn danger">Odstranit olej</button></form>` : ''}${isAdmin ? visibilityControl('oils', o.id, hidden, returnTo) : ''}</div>`;
const nl = t => esc(t || '').replace(/\n/g, '<br>');
const note = '<p class="note">Obsah slouží ke vzdělávání a nenahrazuje zdravotní péči ani individuální aromaterapeutickou konzultaci.</p>';

exports.login = (error, info, opts = {}) => layout('Přihlášení', `<div class="page loginbox"><h1>Přihlášení</h1>
${info ? `<p class="note">${esc(info)}</p>` : ''}${error ? `<p class="note">${esc(error)}</p>` : ''}
<form method="post" action="/login" class="card stack">
<label>E-mail (nebo uživatelské jméno)<input class="search" name="username" autocomplete="username" required autofocus></label>
<label>Heslo<input class="search" type="password" name="password" autocomplete="current-password" required></label>
<button class="btn" style="margin:0">Přihlásit se</button></form>
<p class="minor" style="margin-top:14px">${opts.registration ? `První přihlášení nebo zapomenuté heslo? <a href="/registrace">Pošleme ti odkaz e-mailem</a>.` : 'Zapomenuté heslo? Požádej správce o odkaz na obnovu.'}</p></div>`, null);

const tile = (href, icon, title, text) => `<a class="card tile" href="${href}"><span class="ic">${icon}</span><h3>${esc(title)}</h3><span class="minor">${esc(text)}</span></a>`;

exports.home = (u, oils) => layout('Rozcestník', `
<div class="hero"><div class="eyebrow">Tvůj svět éterických olejů</div>
<h1>Ahoj, ${esc(u.greeting || vocative(u.user))}.</h1>
<p>Vyber, kam chceš jít.</p></div>
<section><div class="hub">
 ${tile('/oleje', '🌿', 'Oleje', 'Katalog éterických olejů')}
${tile('/navody', '📖', 'Návody', 'Praktické postupy pro každý den')}
${tile('/recepty', '🧪', 'Recepty', 'Recepty z olejů a jejich použití')}
${aromaMap.allowed(u) ? tile('/mapa', '🌿', 'Mapa EO', 'Mapa těla a Emoční mapa') : ''}
${tile('/knihovna', '📚', 'Moje knihovna', 'Oleje, které mám doma')}
${tile('/bezpecnost', '🛡️', 'Bezpečnost', 'Zásady bezpečného používání')}
 ${tile('/kontakt', '✉️', 'Kontakt', 'Napiš nám')}
${u.role === 'admin' ? tile('/admin', '⚙️', 'Správa', 'Uživatelé a oprávnění') : ''}
</div></section>`, u);

exports.oils = (u, oils, q, lib, visibility = { oils: [] }, allOils = oils, status = {}) => layout('Katalog olejů', `<div class="page"><h1>Katalog olejů</h1><p class="sub">Oleje, rostliny a přípravky z Mapy EO. Označ, co máš doma.</p>
${aromaMap.allowed(u) ? '<p><a class="more" href="/mapa#vune">Procházet rostliny v Mapě EO →</a></p>' : ''}
<form class="sform" action="/oleje" method="get"><input class="search" name="q" value="${esc(q)}" placeholder="Hledat podle názvu…" aria-label="Hledat olej">
<button class="btn" style="margin:0">Hledat</button></form>
${flash(status.ok, status.err)}<p class="sub">${oils.length} záznamů</p>
<div class="grid">${oils.map(o => oilCard(o, lib, visibility.oils.includes(o.id), u.canEdit, '/oleje' + (q ? '?q=' + encodeURIComponent(q) : ''), u.canEdit && o.custom, mayEdit(u, o))).join('') || '<p>Nic nenalezeno.</p>'}</div>
${u.canEdit ? `<details class="card box" style="margin-top:28px"><summary><b>+ Přidat olej</b></summary><form method="post" action="/oleje" class="stack" style="margin-top:14px">
${oilFieldsHtml()}<button class="btn" style="margin:0">Přidat olej</button></form></details>` : ''}</div>`, u);

exports.oil = (u, o, lib, status = {}) => {
  const rows = [['Použitá část', o.part], ['Získávání', o.method], ['Typické složky', o.constituents]].filter(r => r[1]);
  const sources = o.sources || [];
  const related=status.recipes||[];
  return layout(o.name, `<div class="page"><a class="back" href="/oleje">← Zpět do katalogu</a>
${flash(status.ok)}<h1>${esc(o.name)}</h1><p><i>${esc(o.latin || '')}</i></p><span class="tag">${esc(o.aroma || '')}</span>
${aromaMap.allowed(u) && aromaMap.oilAnchor(o.id) ? '<p><a class="more" href="/mapa#' + aromaMap.oilAnchor(o.id) + '">Otevřít v Mapě EO →</a></p>' : ''}
${mayEdit(u, o) ? editBtn('/oleje/' + esc(o.id) + '/upravit', 'Upravit olej') : ''}${edited(o)}
${lib ? `<div style="margin:14px 0">${libBtn(o, lib, 'detail', true)}</div>` : ''}
${o.custom ? `<p class="minor">Článek přidal(a) ${esc(o.by || '?')}, ${esc((o.created || '').slice(0, 10))}</p>` : ''}
${rows.length ? `<div class="card box"><h3>Rychlý přehled</h3>${rows.map(r => `<div class="row"><b>${r[0]}</b><span>${esc(r[1])}</span></div>`).join('')}</div>` : ''}
${(!o.mapOnly || o.edited) ? `<div class="card box"><h3>Praktické využití</h3><p>${nl(o.uses)}</p></div><div class="card box"><h3>Bezpečnost</h3><p>${nl(o.warnings)}</p></div>` : ''}
${related.length ? `<div class="card box"><h3>Recepty s touto položkou</h3>${related.map(r=>`<div class="row"><a class="more" href="/recepty/${esc(r.id)}">${esc(r.title)} →</a></div>`).join('')}<a class="more" href="/recepty?olej=${esc(o.id)}">Všechny recepty s touto položkou →</a></div>` : '<p class="minor">Zatím není přiřazený žádný recept.</p>'}
${o.article ? `<div class="card box"><h3>Článek</h3><p>${nl(o.article)}</p></div>` : ''}
${sources.length ? `<div class="card box"><h3>Odborné zdroje</h3>${sources.map(([n, l]) => `<div class="row"><a href="${esc(l)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗</a></div>`).join('')}</div>` : ''}
${note}</div>`, u);
};

exports.guides = (u, guides, visibility = { guides: [] }, status = {}) => layout('Návody', `<div class="page"><h1>Praktické návody</h1>
<p class="sub">Jednoduché postupy pro bezpečné zacházení, bez míchání směsí.</p>${flash(status.ok, status.err)}
<div class="guides">${guides.map(g => { const hidden = visibility.guides.includes(g.id); return `<div class="card content-card${hidden ? ' is-hidden' : ''}"><span class="tag">${esc(g.category)}</span><h3>${esc(g.title)}</h3><p>${esc(g.intro)}</p><a class="more" href="/navody/${esc(g.id)}">Přečíst návod →</a>${mayEdit(u, g) ? editLink('/navody/' + esc(g.id) + '/upravit') : ''}${u.canEdit && g.custom ? `<form method="post" action="/navody/delete" onsubmit="return confirm('Opravdu návod odstranit?')"><input type="hidden" name="id" value="${esc(g.id)}"><button class="linkbtn danger">Odstranit</button></form>` : u.role === 'admin' && !g.custom ? `<form method="post" action="/admin/content/guides/delete" onsubmit="return confirm('Opravdu tento článek odstranit?')"><input type="hidden" name="id" value="${esc(g.id)}"><button class="linkbtn danger">Odstranit</button></form>` : ''}${u.canEdit ? visibilityControl('guides', g.id, hidden, '/navody') : ''}</div>`; }).join('')}</div>
${u.canEdit ? `<details class="card box" style="margin-top:28px"><summary><b>+ Přidat návod / článek</b></summary><form method="post" action="/navody" class="stack" style="margin-top:14px">${guideFieldsHtml()}<button class="btn" style="margin:0">Přidat návod</button></form></details>` : ''}</div>`, u);

exports.guide = (u, g, status = {}) => layout(g.title, `<div class="page"><a class="back" href="/navody">← Všechny návody</a>
${flash(status.ok)}<h1>${esc(g.title)}</h1>${mayEdit(u, g) ? editBtn('/navody/' + esc(g.id) + '/upravit', 'Upravit návod') : ''}${edited(g)}<p class="sub">${esc(g.intro)}</p>
<div class="card box"><h3>Postup</h3><ol>${g.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
<div class="note">${esc(g.warning)}</div></div>`, u);

exports.safety = (u, items, visibility = { safety: [] }, status = {}) => layout('Bezpečnost', `<div class="page"><h1>Bezpečné používání</h1>
<p class="sub">Základní zásady, které platí vždy.</p>${flash(status.ok, status.err)}
<div class="safe">${items.map(i => { const hidden = (visibility.safety || []).includes(i.id); return `<div class="card content-card${hidden ? ' is-hidden' : ''}"><h3>${esc(i.title)}</h3><p>${nl(i.text)}</p>${mayEdit(u, i) ? editLink('/bezpecnost/' + esc(i.id) + '/upravit') : ''}${u.canEdit && i.custom && (u.role === 'admin' || i.by === u.user) ? `<form method="post" action="/bezpecnost/delete" onsubmit="return confirm('Opravdu blok odstranit?')"><input type="hidden" name="id" value="${esc(i.id)}"><button class="linkbtn danger">Odstranit</button></form>` : ''}${u.canEdit ? visibilityControl('safety', i.id, hidden, '/bezpecnost') : ''}</div>`; }).join('')}</div>
${u.canEdit ? `<details class="card box" style="margin-top:28px"><summary><b>+ Přidat blok</b></summary><form method="post" action="/bezpecnost" class="stack" style="margin-top:14px">${safetyFieldsHtml()}<button class="btn" style="margin:0">Přidat blok</button></form></details>` : ''}
<div style="margin-top:18px">${note}</div></div>`, u);

exports.contact = u => layout('Kontakt', `<div class="page"><h1>Kontakt</h1>
<p class="sub">Máš dotaz nebo tip na další olej? Napiš nám.</p>
<div class="card box contact-card">
<h2>Renáta Šulcová – Aromaterapie ReKaJi</h2>
<p><b>E-mail:</b> <a href="mailto:aromaterapie@rekaji.cz" style="color:var(--green)">aromaterapie@rekaji.cz</a></p>
</div></div>`, u);

exports.admin = (u, users, admins, ok, err, dbError, dbMode, allOils = [], guides = [], visibility = { oils: [], guides: [] }, ex = {}) => layout('Správa uživatelů', `<div class="page"><h1>Správa uživatelů</h1>
<p class="minor">Úložiště uživatelů: <b>${esc(dbMode || 'neznámé')}</b></p>
${ok ? `<p class="note">${esc(ok)}</p>` : ''}${err === 'missing' ? `<p class="note">Uživatel neexistuje.</p>` : ''}${err === 'db' ? `<p class="note">Nepodařilo se připojit k databázi uživatelů. Na Vercelu zkontroluj, že je k projektu připojený Upstash Redis a že existují proměnné KV_REST_API_URL a KV_REST_API_TOKEN.</p>` : ''}${err && err !== 'db' ? `<p class="note">${esc(err)}</p>` : ''}${dbError ? `<div class="card box"><h3>Databáze není dostupná</h3><p>${esc(dbError)}</p><p class="minor">Na Vercelu musí být projekt propojený s Upstash Redis a musí mít KV_REST_API_URL + KV_REST_API_TOKEN.</p></div>` : ''}
${ex.regMode ? `<p class="minor">Registrace nových účtů: <b>${ex.regMode === 'open' ? 'otevřená (účet je hned aktivní)' : ex.regMode === 'off' ? 'vypnutá' : 'vyžaduje schválení správcem'}</b></p>` : ''}
${ex.resetLink ? `<div class="card box"><h3>Odkaz pro obnovu hesla: ${esc(ex.resetLink.username)}</h3><p class="minor">Platí 1 hodinu a jde použít jen jednou. Pošli ho uživateli.</p><input class="search wide" readonly value="${esc(ex.resetLink.link)}" onclick="this.select()"></div>` : ''}
${(() => { const pending = users.filter(x => x.pending); return pending.length ? `<div class="card box"><h3>Čekají na schválení (${pending.length})</h3>${pending.map(x => `<div class="row"><span><b>${esc(x.username)}</b> <span class="minor">${esc((x.created || '').slice(0, 10))}</span></span><span><form method="post" action="/admin/users/approve" class="inl"><input type="hidden" name="username" value="${esc(x.username)}"><button class="linkbtn">Schválit</button></form> · <form method="post" action="/admin/users/delete" class="inl" onsubmit="return confirm('Zamítnout a smazat žádost?');"><input type="hidden" name="username" value="${esc(x.username)}"><button class="linkbtn danger">Zamítnout</button></form></span></div>`).join('')}</div>` : ''; })()}
<div class="card box"><h3>Nový uživatel</h3>
<form method="post" action="/admin/users" class="stack">
<label>E-mail nebo uživatelské jméno (malá písmena, čísla, . _ -, 3–30 znaků)<input class="search" name="username" required></label>
<label>Heslo (alespoň 8 znaků)<input class="search" type="password" name="password" minlength="8" autocomplete="new-password" required></label>
<label class="chk"><input type="checkbox" name="editor" value="1"> Oprávněný přidávat obsah (oleje, recepty)</label>
<button class="btn" style="margin:0">Vytvořit uživatele</button></form></div>
<div class="card box"><h3>Uživatelé (${users.filter(x => !x.pending).length})</h3>
${users.filter(x => !x.pending).map(x => `<div class="row" style="align-items:flex-start;gap:18px"><div style="flex:1"><b>${esc(x.username)}</b> <span class="minor">${x.active ? 'aktivní' : 'deaktivovaný'}${x.editor ? ' · oprávněný' : ''} · vytvořil ${esc(x.by || '?')}, ${esc((x.created || '').slice(0, 10))}</span>
<form method="post" action="/admin/users/password" class="inl" style="margin-top:8px;gap:8px"><input type="hidden" name="username" value="${esc(x.username)}"><input class="search" style="max-width:240px" type="password" name="password" minlength="8" maxlength="200" autocomplete="new-password" placeholder="Nové heslo" required><button class="btn" style="margin:0">Změnit heslo</button></form></div>
<div class="inl">
<form method="post" action="/admin/users/editor"><input type="hidden" name="username" value="${esc(x.username)}"><input type="hidden" name="editor" value="${x.editor ? '0' : '1'}"><button class="linkbtn">${x.editor ? 'Odebrat oprávnění' : 'Udělit oprávnění'}</button></form>
<form method="post" action="/admin/users/reset-link"><input type="hidden" name="username" value="${esc(x.username)}"><button class="linkbtn">Odkaz na obnovu hesla</button></form>
<form method="post" action="/admin/users/status"><input type="hidden" name="username" value="${esc(x.username)}"><input type="hidden" name="active" value="${x.active ? '0' : '1'}"><button class="linkbtn">${x.active ? 'Deaktivovat' : 'Aktivovat'}</button></form>
<form method="post" action="/admin/users/delete" onsubmit="return confirm('Opravdu uživatele smazat? Tuto akci nelze vrátit.');"><input type="hidden" name="username" value="${esc(x.username)}"><button class="linkbtn danger">Smazat</button></form></div></div>`).join('') || '<p>Zatím žádní uživatelé.</p>'}</div>
<div class="card box"><h3>Viditelnost olejů</h3><p class="minor">Skrytý olej se běžným uživatelům nezobrazí v katalogu ani na detailu. Můžeš ho kdykoli znovu zobrazit.</p>
<div class="grid">${allOils.map(o => { const hidden = visibility.oils.includes(o.id); return `<div class="card"><b>${esc(o.name)}</b>${o.latin ? `<div class="minor">${esc(o.latin)}</div>` : ''}<div class="inl" style="margin-top:8px"><span class="badge ${hidden ? 'warn' : ''}">${hidden ? 'skrytý' : 'viditelný'}</span><form method="post" action="/admin/content/visibility"><input type="hidden" name="returnTo" value="/admin"><input type="hidden" name="type" value="oils"><input type="hidden" name="id" value="${esc(o.id)}"><input type="hidden" name="hidden" value="${hidden ? '0' : '1'}"><button class="linkbtn">${hidden ? 'Zobrazit' : 'Skrýt'}</button></form></div></div>`; }).join('') || '<p>Žádné oleje.</p>'}</div></div>
<div class="card box"><h3>Viditelnost článků / návodů</h3><p class="minor">Skrytý článek lze kdykoli znovu zobrazit. Odstraněný článek se z webu trvale vyřadí.</p>
<div class="grid">${guides.map(g => { const hidden = visibility.guides.includes(g.id); return `<div class="card"><span class="tag">${esc(g.category)}</span><h3>${esc(g.title)}</h3><div class="inl" style="margin-top:8px"><span class="badge ${hidden ? 'warn' : ''}">${hidden ? 'skrytý' : 'viditelný'}</span><form method="post" action="/admin/content/visibility"><input type="hidden" name="returnTo" value="/admin"><input type="hidden" name="type" value="guides"><input type="hidden" name="id" value="${esc(g.id)}"><input type="hidden" name="hidden" value="${hidden ? '0' : '1'}"><button class="linkbtn">${hidden ? 'Zobrazit' : 'Skrýt'}</button></form><form method="post" action="/admin/content/guides/delete" onsubmit="return confirm('Opravdu tento článek odstranit? Tuto akci nelze vrátit.');"><input type="hidden" name="id" value="${esc(g.id)}"><button class="linkbtn danger">Odstranit</button></form></div></div>`; }).join('') || '<p>Žádné články.</p>'}</div></div></div>`, u);

const flash = (ok, err) => `${ok ? `<p class="note">${esc(ok)}</p>` : ''}${err ? `<p class="note">${esc(err)}</p>` : ''}`;

exports.register = (error, v = {}) => layout('Nastavit heslo', `<div class="page loginbox"><h1>Nastavit heslo</h1>
<p class="minor">Přístup mají členové naší e-mailové skupiny. Zadej e-mail, na který ti chodí naše zprávy, a pošleme ti odkaz pro nastavení hesla.</p>
${error ? `<p class="note">${esc(error)}</p>` : ''}
<form method="post" action="/registrace" class="card stack">
<label>E-mail<input class="search" type="email" name="email" value="${esc(v.email || '')}" autocomplete="email" maxlength="254" required autofocus></label>
<div class="hp" aria-hidden="true"><label>Nevyplňovat<input name="website" tabindex="-1" autocomplete="off"></label></div>
<button class="btn" style="margin:0">Poslat odkaz</button></form>
<p class="minor"><a href="/login">Zpět na přihlášení</a></p></div>`, null);

exports.registerSent = () => layout('Odkaz odeslán', `<div class="page loginbox"><h1>Zkontroluj e-mail</h1><p class="note">Pokud je tato adresa na seznamu členů, poslali jsme na ni odkaz pro nastavení hesla. Podívej se i do spamu.</p><p class="minor"><a href="/login">Zpět na přihlášení</a></p></div>`, null);

exports.registerOff = () => layout('Registrace', `<div class="page loginbox"><h1>Registrace není otevřená</h1><p class="note">Nové účty zatím zakládá správce. Požádej ho o vytvoření účtu.</p><p class="minor"><a href="/login">Zpět na přihlášení</a></p></div>`, null);

exports.resetForm = (token, error) => layout('Nové heslo', `<div class="page loginbox"><h1>Nové heslo</h1>
${error ? `<p class="note">${esc(error)}</p>` : ''}
<form method="post" action="/obnova-hesla" class="card stack"><input type="hidden" name="token" value="${esc(token)}">
<label>Nové heslo (alespoň 8 znaků)<input class="search" type="password" name="password" minlength="8" maxlength="200" autocomplete="new-password" required autofocus></label>
<label>Nové heslo znovu<input class="search" type="password" name="password2" minlength="8" maxlength="200" autocomplete="new-password" required></label>
<button class="btn" style="margin:0">Uložit nové heslo</button></form></div>`, null);

exports.resetInvalid = () => layout('Odkaz neplatí', `<div class="page loginbox"><h1>Odkaz neplatí</h1><p class="note">Odkaz pro obnovu hesla je neplatný, vypršel, nebo už byl použit.</p><p class="minor">Nový odkaz si můžeš vyžádat <a href="/registrace">e-mailem</a>.</p><p><a class="btn" href="/login">Zpět na přihlášení</a></p></div>`, null);

exports.account = (u, rec, ok, callName, err) => layout('Můj účet', `<div class="page"><h1>Můj účet</h1>
${ok ? `<p class="note">${esc(ok)}</p>` : ''}${err ? `<p class="note">${esc(err)}</p>` : ''}
<div class="card box" style="margin-bottom:14px"><h3>Jak ti máme říkat?</h3>
<p class="minor">Takhle tě oslovíme na úvodní stránce, v 5. pádu: třeba „Jirko“, „Kačenko“ nebo „Honzíku“. Když nic nevyplníš, zkusíme to uhodnout z uživatelského jména (nyní: <b>${esc(vocative(u.user))}</b>).</p>
<form method="post" action="/ucet/osloveni" class="stack" style="margin-top:12px">
<input class="search" type="text" name="callname" value="${esc(callName || '')}" maxlength="30" placeholder="${esc(vocative(u.user))}" autocomplete="off" aria-label="Oslovení">
<button class="btn" style="margin:0;max-width:240px">Uložit oslovení</button></form></div>
<div class="card box"><h3>${esc(u.user)}</h3></div></div>`, u);

exports.welcome = (u, err, value) => layout('Vítej', `<div class="page"><div class="card box" style="max-width:560px;margin:40px auto 0">
<h1 style="font-size:36px">Vítej! 🌿</h1>
<p class="sub" style="margin-top:8px">Jak ti máme říkat? Takhle tě na webu oslovíme (v 5. pádu, třeba „Jirko“ nebo „Kačenko“).</p>
${err ? `<p class="note">${esc(err)}</p>` : ''}
<form method="post" action="/vitej" class="stack" style="margin-top:14px">
<input class="search" type="text" name="callname" value="${esc(value != null ? value : vocative(u.user))}" maxlength="30" autocomplete="off" autofocus aria-label="Oslovení">
<p class="minor" style="margin:0">Navrhli jsme to z tvého uživatelského jména, klidně to přepiš. Změnit to můžeš kdykoli v sekci Můj účet.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center"><button class="btn" style="margin:0">Uložit</button><button class="linkbtn" name="skip" value="1" formnovalidate>Přeskočit</button></div></form></div></div>`, u);

exports.errorPage = (u, msg) => layout('Chyba', `<div class="page"><h1>Něco se nepovedlo</h1><p class="note">${esc(msg)}</p><a class="back" href="/">← Domů</a></div>`, u);

// Knihovna: zobrazí pouze oleje, které si uživatel přidal. Karty fungují stejně jako v katalogu olejů.
exports.library = (u, oils, selected, ok) => {
  const lib = new Set(selected || []);
  const mine = oils.filter(o => lib.has(o.id));
  const total = mine.length;
  return layout('Moje knihovna', `<div class="page"><h1>Moje knihovna olejů</h1>
<p class="sub">${total} ${total === 1 ? 'položka' : total >= 2 && total <= 4 ? 'položky' : 'položek'} v knihovně. Výběr je společný s Mapou EO.</p>
<div style="display:flex;gap:12px;flex-wrap:wrap;margin:18px 0"><a class="btn" href="/oleje">Vybrat oleje v katalogu</a><a class="btn" href="/recepty?filtr=moje">Recepty podle mé knihovny</a><a class="more" href="/mapa#moje">Moje aromalékárnička v mapě →</a></div>
${flash(ok)}
<div class="grid">${mine.map(o => oilCard(o, lib)).join('') || '<div class="card box"><h3>Knihovna je zatím prázdná</h3><p>Přidej si oleje z katalogu nebo mapy; poté uvidíš recepty odpovídající tvému výběru.</p></div>'}</div>
</div>`, u);
};

const oilName = (map, id) => (map[id] ? map[id].name + (map[id].hiddenOil ? ' (skrytý)' : '') : '(nedostupná položka)');
const badge = r => r.missing == null ? '' : r.missing.length === 0
  ? '<span class="badge ok">✔ Máš všechny potřebné oleje</span>'
  : `<span class="badge warn">Chybí: ${r.missing.length}</span>`;

exports.recipes = (u, recipes, oilMap, allOils, o) => layout('Recepty', `<div class="page"><h1>Recepty</h1>
${aromaMap.allowed(u) ? '<p><a class="more" href="/mapa#recepty">Recepty a postupy z Mapy EO →</a></p>' : ''}
<p class="sub">Recepty z Mapy EO i přidané recepty na jednom místě. Výběr podle knihovny ověřuje označené oleje, ne pomůcky, nosné oleje ani vhodnost použití.</p>
${flash(o.ok, o.err)}
<form class="sform" method="get" action="/recepty">${o.oil ? `<input type="hidden" name="olej" value="${esc(o.oil)}"><a class="more" href="/recepty">Zrušit filtr oleje</a>` : ''}
<input class="search" name="q" value="${esc(o.q)}" placeholder="Hledat recept nebo olej…" aria-label="Hledat recept">
<select class="search" name="aplikace" style="max-width:200px" aria-label="Aplikace"><option value="">Všechny aplikace</option>${o.apps.map(a => `<option ${a === o.app ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
${o.hasLib ? `<label class="chk"><input type="checkbox" name="filtr" value="moje" ${o.only ? 'checked' : ''}> Jen recepty, na které mám všechny oleje</label>` : ''}
<button class="btn" style="margin:0">Filtrovat</button></form>
<p class="sub">${recipes.length} receptů${o.hasLib ? ' · <a href="/knihovna" style="color:var(--green)">Upravit moji knihovnu</a>' : ''}</p>
<div class="grid">${recipes.map(r => `<div class="card content-card${r.hidden ? ' is-hidden' : ''}"><span class="tag">${esc(r.application)}</span><h3>${esc(r.title)}</h3>
<p class="minor">${r.oils.map(x => oilMap[x.id]&&!oilMap[x.id].hiddenOil ? `<a href="/oleje/${esc(x.id)}">${esc(oilName(oilMap,x.id))}</a>` : esc(oilName(oilMap,x.id))).join(', ')}</p>${r.supplies ? `<p class="minor">Dále: ${esc(r.supplies)}</p>` : ''}${badge(r)}${r.missing?.length ? `<p class="minor">Chybí: ${r.missing.map(id=>esc(oilName(oilMap,id))).join(', ')}</p>` : ''}<br><a class="more" href="/recepty/${esc(r.id)}">Otevřít recept →</a>${!r.mapAnchor && mayEdit(u, r) ? editLink('/recepty/' + esc(r.id) + '/upravit') : ''}${!r.mapAnchor && u.canEdit && (u.role === 'admin' || r.by === u.user) ? `<form method="post" action="/recepty/delete" onsubmit="return confirm('Opravdu recept odstranit?')"><input type="hidden" name="id" value="${esc(r.id)}"><button class="linkbtn danger">Odstranit</button></form>` : ''}${u.canEdit ? visibilityControl('recipes', r.id, !!r.hidden, '/recepty' + (o.q ? '?q=' + encodeURIComponent(o.q) : '')) : ''}</div>`).join('') || '<p>Žádné recepty neodpovídají.</p>'}</div>
${u.canEdit ? `<details class="card box" style="margin-top:28px"><summary><b>+ Přidat recept</b></summary>
<form method="post" action="/recepty" class="stack" style="margin-top:14px">
${recipeFieldsHtml({}, o.apps, allOils)}
<button class="btn" style="margin:0;max-width:240px">Přidat recept</button></form></details>` : ''}</div>`, u);

exports.recipe = (u, r, oilMap, canDelete, status = {}) => layout(r.title, `<div class="page"><a class="back" href="/recepty">← Všechny recepty</a>
${flash(status.ok)}<h1>${esc(r.title)}</h1><span class="tag">${esc(r.application)}</span> ${badge(r)}
<p class="minor">Přidal(a) ${esc(r.by || '?')}, ${esc((r.created || '').slice(0, 10))}</p>${edited(r)}${mayEdit(u, r) ? editBtn('/recepty/' + esc(r.id) + '/upravit', 'Upravit recept') : ''}
<div class="card box"><h3>Oleje</h3>${r.oils.map(x => `<div class="row"><span>${oilMap[x.id] ? (oilMap[x.id].hiddenOil && !u.canEdit ? esc(oilMap[x.id].name) : `<a href="/oleje/${esc(x.id)}" style="color:var(--green)">${esc(oilMap[x.id].name)}</a>`) : '(smazaný olej)'}${r.missing && r.missing.includes(x.id) ? ' <span class="badge warn">nemám</span>' : ''}</span><span>${x.drops ? x.drops + ' kapek' : ''}</span></div>`).join('')}</div>
<div class="card box"><h3>Postup a použití</h3><p>${nl(r.steps)}</p></div>
${r.note ? `<div class="card box"><h3>Upozornění</h3><p>${nl(r.note)}</p></div>` : ''}
<p class="note">Před použitím na kůži dodržuj zásady ředění a bezpečnosti (viz <a href="/bezpecnost" style="color:var(--green)">Bezpečnost</a>). Recept vložila oprávněná osoba a nenahrazuje odbornou radu.</p>
${canDelete ? `<form method="post" action="/recepty/delete" class="inl" onsubmit="return confirm('Opravdu recept smazat?');"><input type="hidden" name="id" value="${esc(r.id)}"><button class="linkbtn danger">Smazat recept</button></form>` : ''}</div>`, u);

const resetForm = (action, label) => `<form method="post" action="${action}" class="inl" style="margin-top:14px" onsubmit="return confirm('Vrátit původní verzi? Tvoje úpravy se zahodí.');"><input type="hidden" name="reset" value="1"><button class="linkbtn danger">${label}</button></form>`;
exports.oilEdit = (u, o, st = {}) => layout('Upravit olej', `<div class="page"><a class="back" href="/oleje/${esc(o.id)}">← Zpět na detail</a>
<h1>Upravit olej</h1>${flash(null, st.err)}
<form method="post" action="/oleje/${esc(o.id)}/upravit" class="card box stack">${oilFieldsHtml(o)}<button class="btn" style="margin:0;max-width:240px">Uložit změny</button></form>
${!o.custom && o.edited ? resetForm('/oleje/' + esc(o.id) + '/upravit', 'Vrátit původní verzi oleje') : ''}</div>`, u);
exports.guideEdit = (u, g, st = {}) => layout('Upravit návod', `<div class="page"><a class="back" href="/navody/${esc(g.id)}">← Zpět na návod</a>
<h1>Upravit návod / článek</h1>${flash(null, st.err)}
<form method="post" action="/navody/${esc(g.id)}/upravit" class="card box stack">${guideFieldsHtml(g)}<button class="btn" style="margin:0;max-width:240px">Uložit změny</button></form>
${!g.custom && g.edited ? resetForm('/navody/' + esc(g.id) + '/upravit', 'Vrátit původní verzi návodu') : ''}</div>`, u);
exports.safetyEdit = (u, b, st = {}) => layout('Upravit blok', `<div class="page"><a class="back" href="/bezpecnost">← Zpět na Bezpečnost</a>
<h1>Upravit blok</h1>${flash(null, st.err)}
<form method="post" action="/bezpecnost/${esc(b.id)}/upravit" class="card box stack">${safetyFieldsHtml(b)}<button class="btn" style="margin:0;max-width:240px">Uložit změny</button></form>
${edited(b)}${!b.custom && b.edited ? resetForm('/bezpecnost/' + esc(b.id) + '/upravit', 'Vrátit původní verzi bloku') : ''}</div>`, u);
exports.recipeEdit = (u, r, oilList, apps, st = {}) => layout('Upravit recept', `<div class="page"><a class="back" href="/recepty/${esc(r.id)}">← Zpět na recept</a>
<h1>Upravit recept</h1>${flash(null, st.err)}
<form method="post" action="/recepty/${esc(r.id)}/upravit" class="card box stack">${recipeFieldsHtml(r, apps, oilList)}<button class="btn" style="margin:0;max-width:240px">Uložit změny</button></form></div>`, u);

exports.cookies = u => layout('Cookies a soukromí', `<div class="page"><h1>Cookies a soukromí</h1>
<p class="sub">Tento web používá pouze technické prostředky nezbytné pro jeho provoz. Nepoužíváme analytiku, reklamu ani sledování napříč weby, a proto k nim nepotřebujeme souhlas.</p>
<div class="card box"><h3>Co si ukládáme v prohlížeči</h3>
<div class="row"><span><b>session</b> (cookie)</span><span>přihlášení, platí 7 dní, odhlášením se maže</span></div>
<div class="row"><span><b>viewas</b> (cookie)</span><span>jen u správců: přepínač pohledu „jako uživatel“, 7 dní</span></div>
<div class="row"><span><b>theme</b> (úložiště prohlížeče)</span><span>zvolený světlý / tmavý režim</span></div>
<div class="row"><span><b>${GA_ID ? 'cookie-consent' : 'cookie-info'}</b> (úložiště prohlížeče)</span><span>${GA_ID ? 'pamatuje tvoji volbu ohledně analytiky' : 'pamatuje, že jsi zavřel/a informační lištu'}</span></div></div>
${GA_ID ? `<div class="card box" style="margin-top:14px"><h3>Analytika (jen se souhlasem)</h3>
<p>Pokud to povolíš, používáme Google Analytics 4 (Google Ireland Ltd.) k anonymní statistice návštěvnosti. Nastavuje cookies <b>_ga</b> a <b>_ga_*</b> (platnost až 2 roky). Reklamní funkce a personalizaci reklam jsme vypnuli. Bez souhlasu se nic neměří a skript Google se ani nenačte.</p>
<p><a href="#" class="cookie-reopen" style="color:var(--green)">Změnit nastavení cookies</a></p></div>` : ''}
<div class="card box" style="margin-top:14px"><h3>Externí služby</h3>
<p>Písmo Cormorant Garamond se načítá z Google Fonts, takže při zobrazení stránky může Google obdržet tvoji IP adresu.</p></div>
<div class="card box" style="margin-top:14px"><h3>Osobní údaje</h3>
<p>Dotazy k údajům: <a href="mailto:aromaterapie@rekaji.cz" style="color:var(--green)">aromaterapie@rekaji.cz</a>.</p></div></div>`, u);

exports.notFound = u => layout('Nenalezeno', '<div class="page"><h1>404</h1><p>Stránka nenalezena.</p><a class="back" href="/">← Domů</a></div>', u);
