# Aromaterapie ReKaJi

Webová aplikace ReKaJi pro práci s éterickými oleji, připravená pro správu Renátou Šulcovou. Node.js 24, bez externích npm závislostí.

## GitHub

Cílový repozitář: https://github.com/ReKaJi123/AromaterapieReKaJi

Doporučená viditelnost repozitáře: **Private**. Kód a výchozí odborný obsah jsou součástí projektu ReKaJi.

1. Rozbal celý ZIP do běžné složky ve Windows.
2. Pokud repozitář už obsahuje větev `main` (současný stav), spusť přímo z rozbalené složky opravený `git-push.bat`. Vytvoří samostatný klon a přenese do něj soubory ze ZIPu. Pokud se některé liší od GitHubu, vypíše je a zeptá se, zda použít verzi ze ZIPu (A), nebo ponechat verzi z GitHubu a přidat jen nové soubory (N). Před nahráním požádá o potvrzení. Historie GitHubu zůstává zachovaná.
3. Poté pracuj v nové složce `AromaterapieReKaJi-pracovni` (případně s číselnou příponou), jejíž cestu skript vypíše. Z ní můžeš používat `git-pull.bat` a `git-push.bat`.
4. `git-setup.bat` je pouze pro dosud prázdný repozitář. Nyní jej nepoužívej. Všechny skripty vyžadují Git pro Windows a přihlášení k účtu s právem zápisu.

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
