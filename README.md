# Landenkiezer

Een website waarmee een groep vrienden samen kiest waar ze heen reizen voor drie weken. Iedereen vult op zijn telefoon een korte vragenlijst in en ziet zijn eigen top 5 landen. Daarna komt er een groepsuitslag: welke landen passen bij zoveel mogelijk mensen, en waar lopen de meningen uiteen.

Het is een inspiratielijst, geen definitief advies. De groep beslist zelf.

Wat het project moet kunnen, staat in [DevDoc.md](DevDoc.md).

## Hoe het werkt voor je vrienden

1. Je stuurt één link in de groepsapp (WhatsApp of Signal): **https://victorbrito82.github.io/landenkiezer/**
2. Iedereen vult zijn naam in en beantwoordt de vragen (± 5 minuten):
   - **stellingen** met vijf antwoorden, van "helemaal oneens" tot "helemaal eens";
   - **meerkeuzevragen** over landschap, cultuur en activiteiten (maximaal 3 opties aantikken).
3. Aan het eind ziet iedereen zijn eigen top 5 en een **code**, bijvoorbeeld `LK2-Anna-3415224513...`.
4. Iedereen stuurt die code in de groepsapp.
5. Jij plakt alle codes op de beheerpagina en ziet de groepsuitslag.

Er is geen account, database of app nodig. Alle antwoorden zitten in de code.

## Zelf starten en testen

1. Open **Terminal** en plak:
   ```
   cd "/Users/mickeylinskens/Documents/1. PROJECTS/Sri Lanka"
   python3 -m http.server 8000
   ```
2. Open in je browser:
   - **http://localhost:8000**: de vragenlijst
   - **http://localhost:8000/beheer.html**: codes plakken en de groepsuitslag zien
   - **http://localhost:8000/controle.html**: alle landscores in één overzicht, plus fouten in de bestanden
3. Stoppen: klik in Terminal en druk op **Ctrl+C**.

Een `.html`-bestand rechtstreeks openen (dubbelklikken) werkt níét. De pagina's moeten via de webserver geladen worden.

Wil je als meerdere personen testen? Kies na het invullen "Antwoorden wijzigen of opnieuw beginnen" → **Opnieuw beginnen** en vul een andere naam in.

## De inhoud aanpassen

Alle inhoud staat in de map `data/` als gewone Markdown-bestanden: kopjes en opsommingen, geen tabellen. Je kunt ze openen in VS Code of Obsidian. Sla op, herlaad de pagina, en de wijziging is zichtbaar. Een typfout wordt bovenaan de pagina en op `controle.html` gemeld, met het regelnummer.

- [data/categorieen.md](data/categorieen.md): de reisperiodes en alle categorieën (zoals warmte, natuur, bergen), met wat score 1 en 5 betekenen
- [data/stellingen.md](data/stellingen.md): de stellingen en de meerkeuzevragen
- [data/landen.md](data/landen.md): welke landen meedoen
- [data/landen/](data/landen/): één bestand per land of regio, met een score per categorie

### Een stelling aanpassen of toevoegen

In `data/stellingen.md`:

```
### zon
Ik voel me pas echt op vakantie als het warm genoeg is voor korte broek en slippers.
- categorie: warmte
- richting: +
- dealbreaker: 5: warmte >= 3
```

- **richting +**: "eens" betekent: wil méér hiervan. **richting -**: "eens" betekent: wil mínder hiervan.
- **dealbreaker** (mag weg): wie "helemaal eens" (5) antwoordt, sluit landen uit met warmte lager dan 3.

### Een meerkeuzevraag aanpassen

```
### landschap
Welke landschappen wil je deze reis het liefst zien?
- max: 3
- bergen: Bergen en hooglanden, rijstterrassen, theeplantages
- jungle: Regenwoud en jungle
```

Per optie eerst de categorie, dan de tekst die je vrienden zien. Maximaal 8 opties per vraag.

### Een land aanpassen of toevoegen

Een landbestand, bijvoorbeeld `data/landen/sri-lanka.md`:

```
# Sri Lanka

omschrijving: Compact eiland waar je ...
reisadvies: geel
status: onderzocht

## Scores

- betaalbaar: 4 — Middenklasse ca. € 75 p.p. per dag
- warmte (jan): 4 — Gem. 27°C
- warmte (febmrt): 5 — Gem. 27–28°C
- bergen: 4 — Theeplantages rond Ella
...

## Bronnen

- https://reizenmetlynn.nl/sri-lanka-vakantieland-wiki/
```

- Elk land heeft een score van 1 t/m 5 voor **elke** categorie uit `categorieen.md`. Ontbreekt er een, dan meldt `controle.html` dat.
- Weer (warmte, droog) heeft een score per reisperiode: `(jan)` en `(febmrt)`.
- De vaste schalen (hoeveel euro per dag is een 4, hoeveel graden is een 5) staan in `categorieen.md`.
- Een **nieuw land**: maak een bestand in `data/landen/` en zet een regel `- [[landen/bestandsnaam]]` in `data/landen.md`.
- Grote landen worden opgesplitst in regio's die je zonder binnenlandse vluchten kunt bereizen. Gebruik dan `regio: ...` en een eigen bestand per regio.
- Alleen landen met reisadvies **groen** of **geel** doen mee.
- Bron voor de landinformatie: [Reizen met Lynn](https://reizenmetlynn.nl/vakantielanden/). Schrijf teksten in eigen woorden en zet de link onder "Bronnen".

### Let op met de versie

Bovenaan `data/stellingen.md` staat `versie: 2`. Ga je stellingen of opties toevoegen, weghalen of van volgorde veranderen nadat de link al rond is gestuurd? Verhoog dan het versienummer. Oude codes passen dan niet meer bij de vragen, en de beheerpagina meldt dat. Landscores en teksten mag je altijd aanpassen; de uitslag wordt gewoon opnieuw berekend.

## Hoe de score werkt

1. **Wensen per persoon.** De antwoorden op de stellingen per categorie geven aan hoeveel iemand ergens van wil (1–5) en hoe belangrijk het is. Sterke meningen ("helemaal eens/oneens") tellen zwaarder dan "neutraal". Een gekozen meerkeuze-optie telt als "dit wil ik graag".
2. **Pasvorm per land.** Per categorie wordt gekeken hoe dicht de score van het land bij de wens ligt, en dat wordt gewogen naar hoe belangrijk de persoon het vindt. Dat geeft een percentage.
3. **Meer is nooit erg.** Bij categorieën als natuur, eten of goedkoop is "meer dan gewenst" geen nadeel. Bij warmte, uitgaan, rust, afstand en "anders dan thuis" kan te veel wél tegenvallen.
4. **Dealbreakers.** Een land dat iemands dealbreaker raakt, valt af.
5. **Groep.** De groepsscore is het gemiddelde van alle personen. Per land zie je waar het goed bij de groep past en over welke categorie de meningen het meest verschillen.

De berekening staat in [js/scoring.js](js/scoring.js).

## Mappen en bestanden

```
index.html          De vragenlijst
beheer.html         Codes plakken, groepsuitslag
controle.html       Overzicht van alle scores en fouten
css/style.css       Opmaak
js/data.js          Leest de Markdown-bestanden in data/
js/scoring.js       De berekening
js/code.js          Antwoorden ⇄ code
js/vragenlijst.js   Werking van de vragenlijst
js/beheer.js        Werking van de beheerpagina
js/controle.js      Werking van de controlepagina
js/weergave.js      Gedeelde stukjes voor het tonen van resultaten
data/               Alle inhoud (zie hierboven)
tools/test.js       Automatische test van de gegevens en de berekening
tools/doorklik-test.html  Klikt de vragenlijst en beheerpagina automatisch door
```

## Testen

- **Gegevens en berekening:**
  ```
  /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tools/test.js
  ```
  of `node tools/test.js` als Node.js is geïnstalleerd. Elke regel hoort met `OK` te beginnen.
- **De echte pagina's:** start de webserver en open http://localhost:8000/tools/doorklik-test.html. Die vult twee keer de vragenlijst in, plakt de codes op de beheerpagina en controleert de uitkomst.

## Online

De site staat op GitHub Pages:

- **Vragenlijst (link voor de groepsapp):** https://victorbrito82.github.io/landenkiezer/
- **Beheerpagina (codes plakken, groepsuitslag):** https://victorbrito82.github.io/landenkiezer/beheer.html
- **Controlepagina:** https://victorbrito82.github.io/landenkiezer/controle.html
- **Repository op GitHub:** https://github.com/victorbrito82/landenkiezer

Bij elke `git push` naar `main` bouwt GitHub Pages de site automatisch opnieuw; er is geen build-stap of workflow nodig.

## Nog te doen

- De doorklik-test een keer handmatig draaien in de browser als eindcontrole.
