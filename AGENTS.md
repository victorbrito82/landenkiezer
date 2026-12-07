# AGENTS.md — afspraken voor AI-hulpen

Landenkiezer: een statische site (geen build-stap, geen dependencies) waarmee een groep vrienden kiest welk land ze in drie weken bezoeken. Alle inhoud staat in Markdown in `data/`, alle logica in `js/`. Alles in het Nederlands.

## Starten en testen

- Webserver: `python3 -m http.server 8000` in de projectmap. Een `.html`-bestand dubbelklikken werkt niet (fetch van `data/` lukt dan niet).
- Gegevenstest: `/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tools/test.js` (elke regel begint met `OK`).
- Doorkliktest: start de webserver en open `http://localhost:8000/tools/doorklik-test.html`. Let op: die wist de opgeslagen voortgang van de vragenlijst in die browser.
- Controle van de gegevens: `http://localhost:8000/controle.html` toont alle landscores én fouten in de bestanden, met regelnummer.

## Bestandsstructuur

- `index.html` vragenlijst, `beheer.html` codes plakken + groepsuitslag, `controle.html` gegevenscontrole.
- `js/data.js` leest de Markdown in, `js/scoring.js` rekent, `js/code.js` maakt/leest codes, `js/vragenlijst.js`, `js/beheer.js`, `js/controle.js` zijn de pagina-logica, `js/weergave.js` gedeelde weergave-hulpjes.
- Inhoud: `data/categorieen.md` (reisperiodes + categorieën met vaste schalen), `data/stellingen.md` (vragen), `data/landen.md` (welke landen meedoen), `data/landen/*.md` (één bestand per land of regio).

## Data-formaat — vaste regels

- Een landbestand moet voor **elke** categorie uit `categorieen.md` een score 1–5 hebben; weer-categorieën (`per periode: ja`) een score voor **elke reisperiode** in `categorieen.md`, vorm `- warmte (jan): 4 — uitleg`. De categorie `afstand` kent alleen de scores 1, 3 en 5 (dichtbij / met de auto te doen / alleen per vliegtuig); vliegtijd speelt geen rol.
- Nieuw land: maak `data/landen/<slug>.md` en voeg `- [[landen/<slug>]]` toe in de Lijst-sectie van `data/landen.md`.
- Alleen landen met reisadvies **groen of geel** op nederlandwereldwijd.nl doen mee; zet het advies in de header (`reisadvies: groen|geel`).
- Grote landen splitsen in regio's die in drie weken zonder (of met weinig) binnenlandse vluchten te bereizen zijn: `regio: ...` in de header en een bestand per regio.
- Bronvermelding onder `## Bronnen`; teksten in eigen woorden (bron: reizenmetlynn.nl, Nederland wereldwijd voor het reisadvies).
- Versie in `data/stellingen.md` alleen verhogen bij inhoudelijke vragenwijzigingen (toevoegen/weghalen/volgorde/opties) nadat de link rond is — niet bij tekstverbeteringen of landscores.

## Hoe de score werkt (referentie voor `js/scoring.js`)

1. **Wensen per persoon.** Elke stelling hoort bij een categorie. `richting: +` betekent: eens = wil méér; `richting: -`: eens = wil mínder (voorkeur = 6 − antwoord). De voorkeur is het gemiddelde per categorie; het **gewicht** groeit met de sterkte van de meningen (`|antwoord − 3|`, minimaal 0.25). Een gekozen meerkeuze-optie telt als voorkeur 5 met sterkte 2; niet gekozen = geen mening.
2. **Pasvorm per land.** `pasvorm = 1 − |landscore − voorkeur| / 4` per categorie; de score is het gewogen gemiddelde × 100.
3. **Meer is nooit erg.** Categorieën met `meer is nooit erg: ja` krijgen pasvorm 1 zodra het land minstens zo veel biedt als gewild. Bij de rest (warmte, nachtleven, rust, afstand, anders) is te veel wél een nadeel.
4. **Dealbreakers.** `- dealbreaker: 5: warmte >= 3` betekent: wie 5 of sterker antwoordt, sluit landen met warmte onder de 3 uit. `vanaf < 3` werkt gespiegeld (`a <= vanaf`).
5. **Groep.** De groepsscore is het gemiddelde over personen; per categorie worden pasvorm, gewicht en spreiding getoond, plus wie er veel/weinig van wil.
