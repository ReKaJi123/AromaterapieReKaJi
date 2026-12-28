'use strict';
// Oslovení (5. pád) z přihlašovacího jména. Uživatelská jména jsou bez diacritiky (a-z 0-9 . _ -),
// proto se nejdřív hledá ve slovníku běžných jmen (ten doplní i diakritiku), potom platí jen jistá
// pravidla. Když si program není jistý, použije 1. pád („Ahoj, Tobiáš.“), ne špatný tvar.
const DICT = {
  // ženská jména
  renata: 'Renáto', jana: 'Jano', eva: 'Evo', hana: 'Hano', lenka: 'Lenko', petra: 'Petro', lucie: 'Lucie',
  katerina: 'Kateřino', tereza: 'Terezo', veronika: 'Veroniko', alena: 'Aleno', zuzana: 'Zuzano',
  monika: 'Moniko', ivana: 'Ivano', barbora: 'Barboro', klara: 'Klaro', anna: 'Anno', anezka: 'Anežko',
  jitka: 'Jitko', dana: 'Dano', kamila: 'Kamilo', marie: 'Marie', martina: 'Martino', simona: 'Simono',
  michaela: 'Michaelo', nikola: 'Nikolo', adela: 'Adélo', eliska: 'Alžběto', alzbeta: 'Alžběto', lada: 'Lado',
  vera: 'Věro', ludmila: 'Ludmilo', miroslava: 'Miroslavo', olga: 'Olgo', radka: 'Radko', romana: 'Romano',
  pavla: 'Pavlo', sarka: 'Šárko', sona: 'Soňo', irena: 'Ireno', iveta: 'Iveto', gabriela: 'Gabrielo',
  denisa: 'Deniso', natalie: 'Natalie', kristyna: 'Kristýno', andrea: 'Andreo', daniela: 'Danielo',
  // mužská jména
  jirka: 'Jirko', jiri: 'Jiří', petr: 'Petře', pavel: 'Pavle', martin: 'Martine', tomas: 'Tomáši',
  jan: 'Jene', honza: 'Honzo', lukas: 'Lukáši', karel: 'Karle', david: 'Davide', michal: 'Michale',
  marek: 'Marku', ondrej: 'Ondřeji', jakub: 'Jakube', kuba: 'Kubo', milan: 'Milane', vojtech: 'Vojtěchu',
  filip: 'Filipe', josef: 'Josefe', adam: 'Adame', radek: 'Radku', zdenek: 'Zdeňku', stanislav: 'Stanislave',
  roman: 'Romane', vladimir: 'Vladimíre', miroslav: 'Miroslave', frantisek: 'Františku', vaclav: 'Václave',
  ladislav: 'Ladislave', lubos: 'Luboši', ales: 'Aleši', patrik: 'Patriku', dominik: 'Dominiku',
  matej: 'Matěji', matyas: 'Matyáši', daniel: 'Danieli', robert: 'Roberte', richard: 'Richarde',
  jaroslav: 'Jaroslave', ivan: 'Ivane', rostislav: 'Rostislave', libor: 'Libore', vit: 'Vite', viktor: 'Viktore',
  tom: 'Tome', tomik: 'Tomíku', pepa: 'Pepo', franta: 'Franto', vasek: 'Vaško', mirek: 'Mirku', zdenda: 'Zdendo',
  // bez skloňování
  ondra: 'Ondro', sasa: 'Sašo', sasha: 'Sašo'
};

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

exports.vocative = username => {
  const raw = String(username || '').trim().split('@')[0];
  // první část jména: „petr.novak“ → „petr“, „jana_88“ → „jana“
  const first = fold(raw).split(/[._-]+/).find(x => /[a-z]/.test(x)) || '';
  const word = first.replace(/[0-9]+$/, '');
  if (!word) return raw;
  if (DICT[word]) return DICT[word];
  // jistá pravidla pro nezachycená jména
  if (/(ek)$/.test(word) && word.length > 4) return cap(word.slice(0, -2)) + 'ku'; // Radek → Radku
  if (/a$/.test(word) && word.length > 2) return cap(word.slice(0, -1)) + 'o';    // Nikola → Nikolo
  return cap(word);                                                              // jinak 1. pád
};
