# Audit propojení aplikace ReKaJi – 28. 12. 2026

## Výchozí stav (ověřeno na nasazené aplikaci)
Kontrola v přihlášeném prohlížeči v režimu „Zobrazit jako uživatel“ a kontrola správcovského katalogu. Bez zápisů do produkční databáze.

| Oblast | Zjištění |
|---|---|
| Oleje | 7 viditelných, 8 ve správě (levandule EO001 byla skrytá) |
| Knihovna | 0 vybraných; položky mapy mimo katalog tvořily zvláštní skupinu |
| Recepty | 0; samostatná mapa obsahuje 18 receptů |
| Mapa EO | 66 profilů, 43 tělesných obtíží, 62 emočních témat a Stres; funkční hledání a navigace |
| Návody | 3; zobrazení funkční |
| Bezpečnost | 6 bloků; zobrazení funkční |
| Kontakt, účet, správa | stránky dostupné |
| Kontrolní cesta | Mapa → Nos → Rýma; emoční hledání „klid“; recept Na ztuhlá ramena; vyhledání Majoránky |

## Nesrovnalosti zjištěné v aplikaci a zdrojovém kódu
- majoránka existovala v mapě, nikoli v katalogu; pouze osm profilů mělo společné identifikátory
- recept Na ztuhlá ramena byl v mapě, ale Recepty jej vůbec neznaly
- mapové profily mimo původní katalog byly ukládány jako map:…; v editoru receptů nebyly dostupné
- dostupnost receptů nebyla propojena mezi mapou a katalogem
- skrytí levandule v administraci neplatilo konzistentně v mapě

## Cíl změny
Společné identifikátory, jedna osobní knihovna, jeden seznam receptů, stejná dostupnost podle knihovny a zachování původních odborných textů. Skrytí a původní uživatelská data zachovat. Vlastnictví olejů nevyplňovat automaticky.

## Výsledná architektura a uživatelské cesty
- Jádro sdíleného katalogu: 66 různých profilů, bez duplicitních identifikátorů; 8 původních karet a 58 profilů odvozených z mapy. Různé druhy přípravků zůstávají rozlišené.
- Jedna knihovna na účet; výběr v mapě i katalogu vede na stejný záznam. Stará ID map:… se čtou i nadále; při dalším uložení se převedou na společná ID. Žádné mazání dosavadních dat.
- Recepty: 18 původních receptů v obou rozhraních, jeden zdroj postupu. Kontrola všech 18 seznamů složek proti skutečným odkazům na profilech v původní mapě. Cvičení (47) zachována jako cvičení, nikoli duplicitní recepty.
- Katalog → označit olej → Knihovna → Recepty podle mé knihovny → recept → příslušná karta v mapě včetně bezpečnosti. Opačně mapa → označit olej → knihovna a recepty. Z karty oleje vede odkaz na recepty s touto položkou.
- Nově vložené vlastní oleje a recepty jsou zahrnuté v mapě a doporučeních podle zásob. Při shodném názvu se zabrání vytvoření druhého katalogového záznamu; při shodě názvu a složek nelze přidat duplicitní recept. Odborné texty původních receptů nejsou součástí generického editoru.
- Skryté položky respektovány; skrytí levandule v původní databázi zůstává beze změny. Výběr se neztrácí a po odskrytí je opět dostupný.
- Dostupnost podle olejů neznamená automaticky možnost bezpečného použití; nosný olej, pomůcky a omezení zůstávají v původním receptu.

## Technické ověření nové verze
Node.js 24, npm ci, npm test (4 testovací sady s mnoha kontrolami; všechny prošly). Testy pokrývají navigaci každé sekce mapy v testovacím DOM, všechny 66 detailů a 18 receptů přes HTTP, 18 vazeb složek, hledání, obousměrné ukládání, konverzi starých ID, dva nezávislé účty, skryté položky, správce a režim uživatele, nové vlastní záznamy, výpadek zápisu a přístup bez přihlášení. Simulace Upstash Redis používá stejné REST příkazy a názvy proměnných jako Vercel. Původní CSS a odborné karty byly porovnány s výchozím ZIPem; nezměnily se.
Omezení: nová verze zatím není nasazená; její vykreslení v reálném prohlížeči a produkční Redis nebylo testováno (výchozí živá aplikace byla proklikána). Windows BAT soubory zde nejdou přímo spustit. Odbornou správnost a vhodnost receptů je třeba schválit před jejich zveřejněním.
