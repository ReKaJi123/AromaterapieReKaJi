'use strict';
// Ecomail: kdo je na seznamu členů + odeslání transakčního e-mailu.
// Potřebné proměnné prostředí: ECOMAIL_API_KEY, ECOMAIL_LIST_ID.
// Volitelné: MAIL_FROM (výchozí aromaterapie@rekaji.cz), MAIL_FROM_NAME (výchozí „Aromaterapie ReKaJi“).
const API = process.env.ECOMAIL_API_URL || 'https://api2.ecomailapp.cz';

const KEY = () => process.env.ECOMAIL_API_KEY || '';
const LIST = () => process.env.ECOMAIL_LIST_ID || '';
exports.configured = () => !!(KEY() && LIST());

async function call(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { key: KEY(), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000)
  });
  let json = null;
  try { json = await r.json(); } catch { /* prázdná odpověď */ }
  return { status: r.status, ok: r.ok, json };
}

// true = e-mail je na seznamu jako přihlášený odběratel (stav 1); jinak false.
// Při chybě komunikace vyhodí výjimku (volající ji zaloguje a odpoví stejně jako u neznámého e-mailu).
exports.isMember = async email => {
  if (!exports.configured()) throw new Error('Chybí ECOMAIL_API_KEY nebo ECOMAIL_LIST_ID');
  const r = await call('GET', '/lists/' + encodeURIComponent(LIST()) + '/subscriber/' + encodeURIComponent(email));
  if (r.status === 404) return false;
  if (!r.ok) throw new Error('Ecomail vrátil ' + r.status);
  const sub = (r.json && (r.json.subscriber || r.json)) || {};
  const st = String(sub.status == null ? '' : sub.status).toLowerCase();
  return st === '1' || st === 'subscribed';
};

// Transakční e-mail (vyžaduje placený účet Ecomailu a ověřenou odesílací doménu).
exports.send = async (to, subject, text, html) => {
  if (!exports.configured()) throw new Error('Chybí ECOMAIL_API_KEY nebo ECOMAIL_LIST_ID');
  const r = await call('POST', '/transactional/send-message', {
    message: {
      subject,
      from_name: process.env.MAIL_FROM_NAME || 'Aromaterapie ReKaJi',
      from_email: process.env.MAIL_FROM || 'aromaterapie@rekaji.cz',
      text,
      html,
      to: [{ email: to }]
    }
  });
  const res = r.json && r.json.results;
  if (!r.ok || (res && res.total_accepted_recipients === 0)) throw new Error('Ecomail neodeslal e-mail (' + r.status + ')');
};
