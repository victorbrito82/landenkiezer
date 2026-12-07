// Test de gegevensbestanden en de berekening zonder browser.
//
// Uitvoeren vanuit de projectmap, met één van:
//   node tools/test.js
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tools/test.js   (macOS, ingebouwd)
//
// Controleert: fouten in data/*.md, of een code heen en terug hetzelfde oplevert,
// en of de berekening logische uitkomsten geeft.

const isNode = typeof require === 'function' && typeof process !== 'undefined';
const lees = isNode ? (p) => require('fs').readFileSync(p, 'utf8') : (p) => readFile(p);
const laadScript = isNode ? (p) => require('vm').runInThisContext(lees(p), { filename: p }) : (p) => load(p);
const log = typeof console !== 'undefined' && console.log ? (...a) => console.log(...a) : (...a) => print(...a);

['js/data.js', 'js/scoring.js', 'js/code.js'].forEach(laadScript);
const LK = globalThis.LK;

let mislukt = 0;
function check(beschrijving, ok) {
  log(`${ok ? 'OK  ' : 'FOUT'}  ${beschrijving}`);
  if (!ok) mislukt++;
}

// ---- Gegevens inlezen ----
const bestanden = {};
for (const n of ['categorieen.md', 'stellingen.md', 'landen.md']) bestanden[n] = lees('data/' + n);
for (const l of LK.markdown.links(bestanden['landen.md']).filter((l) => l.startsWith('landen/'))) {
  try {
    bestanden[l + '.md'] = lees('data/' + l + '.md');
  } catch (e) {
    /* ontbrekend bestand wordt door verwerk() gemeld */
  }
}
const data = LK.verwerk(bestanden);
log(`\n${data.stellingen.length} stellingen + ${data.meerkeuze.length} meerkeuzevragen (versie ${data.versie}),${Object.keys(data.categorieen).length} categorieën, ${data.periodes.length} reisperiodes, ${data.landen.length} landen\n`);
data.fouten.forEach((f) => log('  fout: ' + f));
data.waarschuwingen.forEach((w) => log('  waarschuwing: ' + w));
check('geen fouten in de gegevensbestanden', data.fouten.length === 0);

// ---- Code heen en terug ----
const antw = {};
data.stellingen.forEach((s, i) => (antw[s.id] = (i % 5) + 1));
data.meerkeuze.forEach((v, j) => (antw[v.id] = j === 0 ? [] : [0, v.opties.length - 1]));
const code = LK.code.maakCode('Anna Maria', antw, data);
const terug = LK.code.leesCodes(`[19:03] Anna: hier is mijn code ${code} groetjes`, data);
check(`code ${code} wordt weer gelezen`, terug.personen.length === 1 && terug.personen[0].naam === 'Anna Maria');
check('antwoorden blijven gelijk', JSON.stringify(terug.personen[0].antwoorden) === JSON.stringify(antw));
check('oude versie wordt gemeld', LK.code.leesCodes(code.replace(/^LK\d+/, 'LK999'), data).problemen.length === 1);
check('afgekapte code wordt gemeld', LK.code.leesCodes(code.slice(0, -2), data).problemen.length === 1);

// ---- Meerkeuze ----
if (data.meerkeuze.length) {
  // Iemand die bij elke meerkeuzevraag kiest wat het eerste land het best heeft, moet dat land hoger zetten
  const neutraalMK = {};
  data.stellingen.forEach((s) => (neutraalMK[s.id] = 3));
  data.meerkeuze.forEach((v) => (neutraalMK[v.id] = []));
  const land = data.landen[0];
  const sc = LK.scoring.landScores(land, data.categorieen, data.periodes[0].id);
  const kiezer = { ...neutraalMK };
  data.meerkeuze.forEach((v) => {
    const beste = v.opties
      .map((o, i) => ({ i, s: sc[o.categorie] ? sc[o.categorie].score : 0 }))
      .sort((a, b) => b.s - a.s)
      .slice(0, v.max)
      .map((x) => x.i);
    kiezer[v.id] = beste;
  });
  const voor = LK.scoring.rangschikPersoon({ antwoorden: neutraalMK }, data, data.periodes[0].id).find((r) => r.land === land).score;
  const na = LK.scoring.rangschikPersoon({ antwoorden: kiezer }, data, data.periodes[0].id).find((r) => r.land === land).score;
  check(`meerkeuze: kiezen wat ${land.naam} biedt verhoogt de score (${voor} → ${na})`, na > voor);
}

// ---- Berekening ----
// Iemand die alles neutraal invult: alle landen ongeveer even goed
const neutraal = {};
data.stellingen.forEach((s) => (neutraal[s.id] = 3));
const rNeutraal = LK.scoring.rangschikPersoon({ naam: 'N', antwoorden: neutraal }, data, data.periodes[0].id);
check('neutrale persoon: geen land uitgesloten', rNeutraal.every((r) => !r.uitgesloten.length));

// Persoon die precies de scores van het eerste land als voorkeur heeft, met sterke meningen
const doel = data.landen[0];
const scoresDoel = LK.scoring.landScores(doel, data.categorieen, data.periodes[0].id);
const fan = {};
data.stellingen.forEach((s) => {
  const sc = scoresDoel[s.categorie] ? scoresDoel[s.categorie].score : 3;
  fan[s.id] = s.richting > 0 ? sc : 6 - sc;
});
const rFan = LK.scoring.rangschikPersoon({ naam: 'F', antwoorden: fan }, data, data.periodes[0].id);
check(`persoon met precies het profiel van ${doel.naam} krijgt dat land bovenaan`, rFan[0].land === doel);

// Dealbreaker werkt
const metDealbreaker = data.stellingen.find((s) => s.dealbreaker);
if (metDealbreaker) {
  const d = metDealbreaker.dealbreaker;
  const nep = {
    ...data,
    landen: [{ id: 'nep', naam: 'Nepland', scores: {} }],
  };
  const cat = data.categorieen[d.categorie];
  const waarde = { score: d.soort === 'minimaal' ? 1 : 5, waarom: '' };
  nep.landen[0].scores[d.categorie] = cat.perPeriode ? { [data.periodes[0].id]: waarde } : waarde;
  const a = { ...neutraal, [metDealbreaker.id]: d.vanaf };
  const r = LK.scoring.rangschikPersoon({ naam: 'D', antwoorden: a }, nep, data.periodes[0].id);
  check(`dealbreaker "${metDealbreaker.id}" sluit een land uit`, r[0].uitgesloten.length === 1);
}

// Groep: gemiddelde van de personen
const groep = LK.scoring.rangschikGroep(
  [{ naam: 'N', antwoorden: neutraal }, { naam: 'F', antwoorden: fan }],
  data,
  data.periodes[0].id
);
const g = groep.find((r) => r.land === doel);
const verwacht = Math.round((rNeutraal.find((r) => r.land === doel).score + rFan.find((r) => r.land === doel).score) / 2);
check('groepsscore is het gemiddelde van de personen', g.score === verwacht);

log(mislukt ? `\n${mislukt} test(s) mislukt.` : '\nAlles in orde.');
if (isNode && mislukt) process.exitCode = 1;
