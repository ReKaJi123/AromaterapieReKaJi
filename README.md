# Aromaterapie ReKaJi

Webová aplikace ReKaJi pro práci s éterickými oleji, připravená pro správu Renátou Šulcovou. Node.js 24, bez externích npm závislostí.

## Mapa EO – Aromaterapeutická mapa ReKaJi

Výchozí projekt je dodaný archiv „pro chat.zip“. Záložka Mapa EO je propojením s aktuálním souborem ReKaJi_Mapa_tela.html (revize 16, 28. 12. 2026), který již obsahuje Mapu těla i celou Emoční mapu. Původní odborné karty, jejich vazby, vyhledávání a bezpečnostní upozornění zůstaly zachované.

- 43 tělesných témat, 62 emočních karet + zkratka Stres, 18 receptů a postupů, 66 profilů rostlin a přípravků.
- Vstup z rozcestníku a menu, odkazy z katalogu, karet olejů a receptů.
- Jeden katalog: všech 66 profilů je odvozeno z mapy; zachováno osm původních ID EO001–EO008, zbytek má stabilní ID MAP_… . Zahrnuje i hydroláty, výtažky a další profily, které nejsou nutně éterické oleje.
- Jedna osobní knihovna (Redis `library`): označení v katalogu i mapě platí pro stejný účet. Staré položky `map:...` se při čtení převedou na společná ID, při běžném uložení se normalizovaný výběr zapíše. Neprovádí se hromadná migrace, neznámé položky zůstanou uložené.
- Jedna sada 18 původních receptů. Metadata jsou v `data/map.json` a odborný postup zůstává jedinou kartou mapy; záložka Recepty zobrazuje i recepty uložené v Redis. Nově přidané recepty a oleje se promítají i do seznamů mapy. Při výběru receptu se porovnávají ID olejů, ne názvy.
- Knihovna → Recepty podle mé knihovny; u receptu jsou vidět chybějící oleje, nosné oleje/pomůcky a odkaz na postup. Označené zásoby samy nezaručují vhodnost použití. Původních 47 krátkých cvičení zůstává v mapě (nepřidávají se podruhé jako recepty).
- Skryté katalogové položky se nepočítají do dostupných zásob, skryté recepty se uživatelům nenabízejí. Původní stav viditelnosti a databáze se nemění. Správce může původní mapové recepty skrývat a zobrazovat, ale jejich odborný postup se upravuje ve zdrojové mapě, nikoli generickým editorem.
- Původní samostatná mapa ukládala zásoby do prohlížeče. Pokud máš uložený starý kód RK1, importuj jej v mapě přes Moje domácí aromalékárnička → Mám uložený kód. Výběr se přidá k aktuální knihovně. Kód RK1 zálohuje původní profily mapy, nikoli nově přidané vlastní oleje; ty jsou uložené pod účtem. Žádné automatické přenášení ze zařízení do cizího účtu.
- `data/map.json` obsahuje verzi mapy a vazby na katalog. Uživatelům se poskytuje až po ověření přihlášení. Interní odborné pracovní podklady zůstaly oddělené a nejsou součástí balíčku.
- **Mapa EO je dostupná všem přihlášeným uživatelům i správcům**, bez dalšího nastavení ve Vercelu. Původní proměnná `MAP_ACCESS` už přístup neovlivňuje. Nepřihlášeným se mapa nezobrazí. Placené členství zatím nebylo implementováno. Mapa je určena pro dospělé, není náhradou zdravotní péče.
- Mapu nezveřejňuj před autorskou a odbornou kontrolou. Nezávislé nové posouzení odborných zdrojů ani účinnosti receptů nebylo součástí programové integrace.

### Kontroly

`npm ci` a `npm test`: automatické testy ověřují původní HTTP smoke test, úplnost karet a vnitřních odkazů, JavaScript mapy v testovacím DOM, vyhledávání, navigaci, kód RK1, bezpečnostní stav hledání, ochranu přístupů, viditelnost záložky Mapa EO běžným uživatelům a správci (i v náhledu jako uživatel), izolaci knihoven dvou účtů, obousměrné sdílení s katalogem, normalizaci starého výběru, všech 66 detailů a 18 receptů, jejich dostupnost, viditelnost, nové vlastní záznamy a neúspěšný zápis. V režimu VERCEL=1 testy používají lokální simulaci REST Upstash Redis s proměnnými KV_REST_API_URL a KV_REST_API_TOKEN (stejné názvy jako integrace na Vercelu), nikoli produkční účet. Žádné testy neposílají e-maily.

Výchozí živá aplikace byla proklikána v přihlášeném prohlížeči; výsledky jsou v AUDIT.md. Testy nové verze neověřují skutečné nasazení Vercel, živé přihlášení k GitHubu, skutečnou databázi ani provedení BAT pod Windows. V tomto prostředí chybí spustitelné Chromium; zobrazení a interakce v reálném prohlížeči proto ještě vyžadují kontrolu. Git kroky a úplnost ZIPu jsou kontrolovány lokálně.

## GitHub

Cílový repozitář: https://github.com/ReKaJi123/AromaterapieReKaJi

**Před nahráním nastav repozitář jako Private.** Tato verze zahrnuje dosud neveřejnou autorskou Mapu těla a Emoční mapu. Přihlášení do aplikace chrání stránku, ale neobsah veřejného GitHub repozitáře. Vercel může pracovat i se soukromým repozitářem, pokud jeho GitHub aplikace dostane přístup.

1. Rozbal celý ZIP do běžné složky ve Windows.
2. Pokud repozitář už obsahuje větev `main` (současný stav), spusť přímo z rozbalené složky opravený `git-push.bat`. Vytvoří samostatný klon a přenese do něj soubory ze ZIPu. Pokud se některé liší od GitHubu, vypíše je a zeptá se, zda použít verzi ze ZIPu (A), nebo aktualizaci zrušit (N). U této verze se soubory nahrávají společně, aby nevzniklo nefunkční spojení staré aplikace s novými soubory. Před nahráním požádá o potvrzení. Historie GitHubu zůstává zachovaná.
3. Poté pracuj v nové složce `AromaterapieReKaJi-pracovni` (případně s číselnou příponou), jejíž cestu skript vypíše. Z ní můžeš používat `git-pull.bat` a `git-push.bat`.
4. `git-setup.bat` je pouze pro dosud prázdný repozitář. Nyní jej nepoužívej. Všechny skripty vyžadují Git pro Windows a přihlášení k účtu s právem zápisu. Push v nové pracovní kopii preferuje účet ReKaJi123; pokud se Git Credential Manager přihlásí pod jiným účtem, ověř správnou identitu v přihlašovacím okně. Skript nemění globální přihlášení ani nepoužívá force-push.

Na GitHub patří pouze vzor `.env.example`. Skutečná hesla, tokeny, lokální databáze a výstupy logů nepatří do historie. Existující produkční databáze není součástí tohoto ZIPu.

## Lokální spuštění

- nainstaluj Node.js 24 LTS
- spusť `npm ci` a `npm test`
- pro vlastní lokální nastavení zkopíruj `.env.example` do `.env` a vyplň pouze testovací hodnoty
- spusť `npm run dev` (s .env), nebo `npm start` (bez .env)
- otevři http://localhost:3000

Bez databáze používá lokální vývoj soubory `data/users.local.json` a `data/content.local.json`. Nepoužívej produkční klíče pro testy.

## Vercel – samostatný krok po nahrání

Importuj nový repozitář v samostatném testovacím projektu, s kořenem v adresáři repozitáře a Node.js 24. Zachován je původní vstupní soubor `server.ts`.
Proměnné prostředí přidej v konfiguraci projektu Vercel podle `.env.example`; skutečné hodnoty nevkládej do GitHubu. Pro Vercel je nezbytný silný, náhodný `SESSION_SECRET`. Výchozí správkyně je `renata` (nastavení `ADMIN_USERS=renata`); heslo je pouze v tajné proměnné `ADMIN_RENATA_PASSWORD`. Další správce lze povolit výslovným přidáním jeho jména do `ADMIN_USERS` a vlastní tajné proměnné `ADMIN_<JMENO>_PASSWORD`. Původní přístup druhého správce není ve výchozím nastavení aktivní. Použij nový SESSION_SECRET pro oddělené nasazení.
Pro test použij oddělené Upstash Redis a bezpečné testovací přístupy; `REGISTRATION_MODE=off`. Přepojení produkční databáze či domény je samostatný krok až po ověření dat, konfigurace a bezpečnosti. Registraci a placenou úroveň zatím nerozšiřujeme.

## Fungující vlastnosti původní verze

Knihovna olejů je dostupná všem přihlášeným uživatelům, nejen editorům.

- Knihovna je v horním menu pro každého přihlášeného.
- Každý uživatel má vlastní seznam olejů.
- Přidání/odebrání oleje funguje pro každého přihlášeného.
- Recepty mohou všichni filtrovat podle své knihovny.
- Přidávání obsahu je přímo v záložkách Oleje, Návody a Recepty (pro účty s oprávněním editor/admin).
- Vlastní přidaný obsah lze odstranit; správce může obsah v příslušné záložce skrýt a znovu zobrazit.
- Správa uživatelů zůstává pouze pro adminy.

## Účty, vstup přes Ecomail a obnova hesla

- **Kdo smí dovnitř:** členové seznamu v Ecomailu (`ECOMAIL_LIST_ID`), ve stavu přihlášeného odběratele. Hesla se do Ecomailu nikdy neposílají, web ukládá jen hash.
- **První přihlášení** (`/registrace`): člověk zadá e-mail. Pokud je na seznamu, Ecomail mu pošle (transakční e-mail) odkaz platný 24 hodin. Po kliknutí si nastaví heslo, účet se založí a je přihlášen. Uživatelské jméno je jeho e-mail.
- **Zapomenuté heslo:** stejná stránka. Pro existující účet pošle odkaz na obnovu (platí 1 hodinu, jde použít jednou).
- Odpověď na stránce je vždy stejná, takže se nedá zjistit, kdo je na seznamu. Počet žádostí je omezen podle IP a e-mailu.
- Při nastavení hesla se členství v Ecomailu ověří znovu. Kdo se mezitím odhlásil, účet nezíská.
- **Proměnné na Vercelu:** `ECOMAIL_API_KEY`, `ECOMAIL_LIST_ID`, případně `MAIL_FROM` a `MAIL_FROM_NAME`.
- **Požadavek Ecomailu:** transakční e-maily jdou jen z placeného účtu s ověřenou odesílací doménou.
- Stávající běžné účty fungují po bezpečném připojení původní databáze; migrace databáze není součástí tohoto ZIPu. V nové konfiguraci je výchozí správkyní pouze Renáta. Správce může účty zakládat i ručně (jméno nebo e-mail) a posílat odkaz na obnovu ze Správy.
- `REGISTRATION_MODE=off` vstup přes e-mail vypne.
- **Světlý / tmavý režim**: přepínač v záhlaví funguje i bez přihlášení, volba se pamatuje v prohlížeči.
