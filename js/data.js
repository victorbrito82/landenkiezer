// Leest de Markdown-bestanden in data/ en zet ze om naar gegevens voor de website.
// De inhoud (stellingen, categorieën, landen) staat in data/*.md, niet in de code.
//
// De bestanden gebruiken geen tabellen, maar kopjes en opsommingen:
//   ### id            ← een categorie, stelling of meerkeuzevraag
//   Gewone tekst      ← bijv. de tekst van een stelling
//   - sleutel: waarde ← eigenschappen
(function () {
  const LK = (globalThis.LK = globalThis.LK || {});

  // ---------- Algemene Markdown-hulpjes ----------

  function zonderCommentaar(tekst) {
    return tekst.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ''));
  }

  // Regels met hun regelnummer (voor duidelijke foutmeldingen)
  function regelsVan(tekst) {
    return zonderCommentaar(tekst || '')
      .split('\n')
      .map((t, i) => ({ t, nr: i + 1 }));
  }

  const kopNiveau = (t) => {
    const m = t.match(/^(#{1,6})\s/);
    return m ? m[1].length : 0;
  };
  const kopTekst = (t) => t.replace(/^#+\s*/, '').trim();
  const schoon = (t) => (t || '').replace(/\*\*|__|`/g, '').trim();

  // Delen onder koppen van een bepaald niveau (bijv. 3 = ###). Een deel loopt tot de volgende kop van dat niveau of hoger.
  function secties(regels, niveau) {
    const uit = [];
    let huidig = null;
    for (const r of regels) {
      const n = kopNiveau(r.t);
      if (n && n <= niveau) {
        huidig = n === niveau ? { titel: kopTekst(r.t), nr: r.nr, regels: [] } : null;
        if (huidig) uit.push(huidig);
      } else if (huidig) {
        huidig.regels.push(r);
      }
    }
    return uit;
  }

  function sectie(regels, niveau, titel) {
    return secties(regels, niveau).find((s) => s.titel.toLowerCase() === titel.toLowerCase());
  }

  // Opsommingstekens "- ..." → [{ tekst, nr }]
  function opsomming(regels) {
    return regels
      .map((r) => ({ m: r.t.match(/^\s*[-*+]\s+(.+)$/), nr: r.nr }))
      .filter((x) => x.m)
      .map((x) => ({ tekst: x.m[1].trim(), nr: x.nr }));
  }

  // "sleutel: waarde" of "sleutel = waarde" (alleen de eerste : of = telt)
  function sleutelWaarde(tekst) {
    const m = tekst.match(/^(.+?)\s*[:=]\s*(.*)$/);
    return m ? { sleutel: schoon(m[1]).toLowerCase(), waarde: schoon(m[2]) } : null;
  }

  // Gewone tekstregels (geen koppen, geen opsomming), samengevoegd
  function lopendeTekst(regels) {
    return regels
      .filter((r) => r.t.trim() && !kopNiveau(r.t) && !/^\s*[-*+]\s/.test(r.t))
      .map((r) => r.t.trim())
      .join(' ');
  }

  // Regels als "versie: 1" of "omschrijving: ..." aan het begin van een regel (geen opsomming).
  function velden(tekst) {
    const v = {};
    for (const { t } of regelsVan(tekst)) {
      const m = t.match(/^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]*?)\s*:\s*(.+)$/);
      if (m) {
        const sleutel = m[1].toLowerCase();
        if (!(sleutel in v)) v[sleutel] = m[2].trim();
      }
    }
    return v;
  }

  function titel(tekst) {
    const m = zonderCommentaar(tekst).match(/^#\s+(.+)$/m);
    return m ? m[1].trim() : '';
  }

  // [[links]] in de tekst, zonder alias (|) en zonder .md
  function links(tekst) {
    return [...zonderCommentaar(tekst).matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)].map((m) =>
      m[1].trim().replace(/\.md$/i, '')
    );
  }

  // Opsomming onder een ##-kop zoals "## Bronnen"
  function lijstOnderKop(tekst, kop) {
    const s = sectie(regelsVan(tekst), 2, kop);
    return s ? opsomming(s.regels).map((x) => x.tekst) : [];
  }

  function jaNee(w) {
    return /^(ja|j|yes|y|true|1)$/i.test((w || '').trim());
  }

  const ID = /^[a-z0-9_-]+$/;

  // ---------- categorieen.md ----------

  function parseCategorieen(tekst, meldingen) {
    const bestand = 'data/categorieen.md';
    const regels = regelsVan(tekst);
    const periodes = [];
    const categorieen = {};

    const sp = sectie(regels, 2, 'Reisperiodes');
    if (!sp) meldingen.fout(bestand, 'Kop "## Reisperiodes" niet gevonden.');
    for (const item of sp ? opsomming(sp.regels) : []) {
      const kv = sleutelWaarde(item.tekst);
      if (!kv || !ID.test(kv.sleutel)) {
        meldingen.fout(bestand, `Reisperiode "${item.tekst}" niet begrepen. Voorbeeld: - jan: 9 – 31 januari`, item.nr);
        continue;
      }
      if (periodes.some((p) => p.id === kv.sleutel)) meldingen.fout(bestand, `Reisperiode "${kv.sleutel}" staat er twee keer in.`, item.nr);
      periodes.push({ id: kv.sleutel, naam: kv.waarde || kv.sleutel });
    }

    // Elke kop "### id: Naam" is een categorie
    for (const s of secties(regels, 3)) {
      const m = s.titel.match(/^([a-z0-9_-]+)\s*:\s*(.+)$/);
      if (!m) continue;
      const [, id, naam] = m;
      if (categorieen[id]) meldingen.fout(bestand, `Categorie "${id}" staat er twee keer in.`, s.nr);
      const v = {};
      for (const item of opsomming(s.regels)) {
        const kv = sleutelWaarde(item.tekst);
        if (kv) v[kv.sleutel] = kv.waarde;
      }
      categorieen[id] = {
        id,
        naam: naam.trim(),
        laag: v['1'] || '',
        hoog: v['5'] || '',
        perPeriode: jaNee(v['per periode']),
        meerNooitErg: jaNee(v['meer is nooit erg']),
      };
    }
    if (!Object.keys(categorieen).length) meldingen.fout(bestand, 'Geen categorieën gevonden (koppen in de vorm "### id: Naam").');
    return { periodes, categorieen };
  }

  // ---------- stellingen.md ----------

  function parseDealbreaker(w) {
    const m = (w || '').trim().match(/^([1-5])\s*:\s*([a-z0-9_-]+)\s*(>=|≥|<=|≤)\s*([1-5])$/i);
    if (!m) return null;
    return {
      vanaf: +m[1],
      categorie: m[2].toLowerCase(),
      soort: m[3] === '>=' || m[3] === '≥' ? 'minimaal' : 'maximaal',
      grens: +m[4],
    };
  }

  function eigenschappen(s) {
    const v = {};
    for (const item of opsomming(s.regels)) {
      const kv = sleutelWaarde(item.tekst);
      if (kv) v[kv.sleutel] = { waarde: kv.waarde, nr: item.nr };
    }
    return v;
  }

  function parseStellingen(tekst, categorieen, meldingen) {
    const bestand = 'data/stellingen.md';
    const regels = regelsVan(tekst);
    const versie = parseInt(velden(tekst).versie, 10);
    if (!(versie >= 1)) meldingen.fout(bestand, 'Regel "versie: <nummer>" ontbreekt of is geen getal.');
    const deel = sectie(regels, 2, 'Stellingen');
    if (!deel) {
      meldingen.fout(bestand, 'Kop "## Stellingen" niet gevonden.');
      return { versie: versie || 1, stellingen: [] };
    }
    const stellingen = [];
    for (const s of secties(deel.regels, 3)) {
      const id = s.titel;
      const v = eigenschappen(s);
      const tekstStelling = lopendeTekst(s.regels);
      const categorie = v.categorie ? v.categorie.waarde : '';
      if (!ID.test(id)) meldingen.fout(bestand, `Id "${id}" mag alleen kleine letters, cijfers, - en _ bevatten.`, s.nr);
      if (stellingen.some((x) => x.id === id)) meldingen.fout(bestand, `Id "${id}" komt twee keer voor.`, s.nr);
      if (!tekstStelling) meldingen.fout(bestand, `Stelling "${id}" heeft geen tekst.`, s.nr);
      if (!categorieen[categorie]) meldingen.fout(bestand, `Stelling "${id}": onbekende of ontbrekende categorie "${categorie}".`, s.nr);
      const r = v.richting ? v.richting.waarde : '';
      const richting = /^\+/.test(r) ? 1 : /^[-−–]/.test(r) ? -1 : 0;
      if (!richting) meldingen.fout(bestand, `Stelling "${id}": "- richting: +" of "- richting: -" ontbreekt.`, s.nr);
      let dealbreaker = null;
      if (v.dealbreaker && v.dealbreaker.waarde) {
        dealbreaker = parseDealbreaker(v.dealbreaker.waarde);
        if (!dealbreaker) meldingen.fout(bestand, `Stelling "${id}": dealbreaker "${v.dealbreaker.waarde}" niet begrepen. Voorbeeld: 5: warmte >= 3`, v.dealbreaker.nr);
        else if (!categorieen[dealbreaker.categorie]) meldingen.fout(bestand, `Stelling "${id}": dealbreaker noemt onbekende categorie "${dealbreaker.categorie}".`, v.dealbreaker.nr);
      }
      stellingen.push({ id, tekst: tekstStelling, categorie, richting, dealbreaker });
    }
    if (!stellingen.length) meldingen.fout(bestand, 'Er staan geen stellingen onder "## Stellingen".');
    return { versie: versie || 1, stellingen };
  }

  // Meerkeuzevragen: onder "## Meerkeuzevragen", per vraag een kop "### id", de vraag als tekst,
  // "- max: 3" en per optie "- categorie: tekst van de optie".
  const MAX_OPTIES = 8; // de code slaat de keuzes per vraag op in 2 hexadecimale tekens (8 bits)

  function parseMeerkeuze(tekst, categorieen, meldingen) {
    const bestand = 'data/stellingen.md';
    const deel = sectie(regelsVan(tekst), 2, 'Meerkeuzevragen');
    if (!deel) return [];
    const vragen = [];
    for (const s of secties(deel.regels, 3)) {
      const vraag = { id: s.titel, tekst: lopendeTekst(s.regels), max: 3, opties: [] };
      if (!ID.test(vraag.id)) meldingen.fout(bestand, `Id "${vraag.id}" mag alleen kleine letters, cijfers, - en _ bevatten.`, s.nr);
      if (!vraag.tekst) meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}" heeft geen vraagtekst.`, s.nr);
      let maxGezien = false;
      for (const item of opsomming(s.regels)) {
        const kv = sleutelWaarde(item.tekst);
        if (!kv) {
          meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}": "${item.tekst}" niet begrepen. Voorbeeld: - bergen: Bergen en hooglanden`, item.nr);
          continue;
        }
        if (kv.sleutel === 'max') {
          vraag.max = parseInt(kv.waarde, 10) >= 1 ? parseInt(kv.waarde, 10) : 3;
          maxGezien = true;
          continue;
        }
        if (!categorieen[kv.sleutel]) meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}": onbekende categorie "${kv.sleutel}".`, item.nr);
        vraag.opties.push({ tekst: kv.waarde, categorie: kv.sleutel });
      }
      if (!maxGezien) meldingen.waarschuwing(bestand, `Meerkeuzevraag "${vraag.id}": "- max: <aantal>" ontbreekt; maximaal 3 keuzes aangenomen.`, s.nr);
      if (!vraag.opties.length) meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}" heeft geen opties.`, s.nr);
      if (vraag.opties.length > MAX_OPTIES) meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}" heeft ${vraag.opties.length} opties; maximaal ${MAX_OPTIES}.`, s.nr);
      if (vragen.some((x) => x.id === vraag.id)) meldingen.fout(bestand, `Meerkeuzevraag "${vraag.id}" komt twee keer voor.`, s.nr);
      vragen.push(vraag);
    }
    return vragen;
  }

  // ---------- landen/*.md ----------

  function parseLand(tekst, bestand, categorieen, periodes, meldingen) {
    const v = velden(tekst);
    const land = {
      id: bestand.replace(/^.*\//, '').replace(/\.md$/, ''),
      bestand,
      naam: titel(tekst),
      regio: v.regio || '',
      omschrijving: v.omschrijving || '',
      status: v.status || '',
      reisadvies: (v.reisadvies || '').toLowerCase(),
      bijgewerkt: v.bijgewerkt || '',
      scores: {},
      bronnen: lijstOnderKop(tekst, 'Bronnen').filter((b) => !/^\(.*\)$/.test(b)),
    };
    if (!land.naam) meldingen.fout(bestand, 'Titel ontbreekt (eerste regel moet "# Landnaam" zijn).');
    // Alleen het eerste woord telt; daarna mag een toelichting staan, bijv. "geel (grensgebied oranje)"
    if (/^(oranje|rood)/.test(land.reisadvies))
      meldingen.waarschuwing(bestand, `Reisadvies is "${land.reisadvies}"; volgens de eisen doen alleen groene en gele landen mee.`);

    const s = sectie(regelsVan(tekst), 2, 'Scores');
    if (!s) {
      meldingen.fout(bestand, 'Kop "## Scores" niet gevonden.');
      return land;
    }
    // "- categorie: 4 — waarom" of "- warmte (jan): 4 — waarom"
    for (const item of opsomming(s.regels)) {
      const m = schoon(item.tekst).match(/^([a-z0-9_-]+)\s*(?:\(\s*([a-z0-9_-]+)\s*\))?\s*:\s*(\S+)\s*(?:[—–-]\s*(.*))?$/i);
      if (!m) {
        meldingen.fout(bestand, `"${item.tekst}" niet begrepen. Voorbeeld: - betaalbaar: 4 — uitleg`, item.nr);
        continue;
      }
      const [, catId, periode, scoreTekst, waarom = ''] = m;
      const cat = categorieen[catId.toLowerCase()];
      if (!cat) {
        meldingen.fout(bestand, `Onbekende categorie "${catId}".`, item.nr);
        continue;
      }
      const score = Number(scoreTekst);
      if (!(score >= 1 && score <= 5)) {
        meldingen.fout(bestand, `Score voor "${catId}" moet tussen 1 en 5 liggen (nu: "${scoreTekst}").`, item.nr);
        continue;
      }
      const waarde = { score, waarom: waarom.trim() };
      if (cat.perPeriode) {
        if (!periode || !periodes.some((p) => p.id === periode)) {
          meldingen.fout(bestand, `"${catId}" heeft een reisperiode nodig, bijv. "- ${cat.id} (${periodes[0] ? periodes[0].id : 'jan'}): 4 — uitleg".`, item.nr);
          continue;
        }
        land.scores[cat.id] = land.scores[cat.id] || {};
        land.scores[cat.id][periode] = waarde;
      } else {
        if (periode) meldingen.waarschuwing(bestand, `"${cat.id}" is niet per periode; "(${periode})" wordt genegeerd.`, item.nr);
        land.scores[cat.id] = waarde;
      }
    }
    for (const cat of Object.values(categorieen)) {
      if (cat.perPeriode) {
        for (const p of periodes) {
          if (!(land.scores[cat.id] && land.scores[cat.id][p.id]))
            meldingen.waarschuwing(bestand, `Score ontbreekt voor "${cat.id} (${p.id})"; deze categorie telt dan niet mee.`);
        }
      } else if (!land.scores[cat.id]) {
        meldingen.waarschuwing(bestand, `Score ontbreekt voor "${cat.id}"; deze categorie telt dan niet mee.`);
      }
    }
    return land;
  }

  // ---------- Alles samen ----------

  function nieuweMeldingen() {
    const fouten = [];
    const waarschuwingen = [];
    const tekst = (bestand, bericht, regel) => `${bestand}${regel ? ` (regel ${regel})` : ''}: ${bericht}`;
    return {
      fouten,
      waarschuwingen,
      fout: (b, m, r) => fouten.push(tekst(b, m, r)),
      waarschuwing: (b, m, r) => waarschuwingen.push(tekst(b, m, r)),
    };
  }

  // Zet de teksten van alle bestanden om naar één gegevensobject.
  // bestanden: { 'categorieen.md': tekst, 'stellingen.md': tekst, 'landen.md': tekst, 'landen/x.md': tekst, ... }
  function verwerk(bestanden) {
    const meldingen = nieuweMeldingen();
    const { periodes, categorieen } = parseCategorieen(bestanden['categorieen.md'] || '', meldingen);
    const { versie, stellingen } = parseStellingen(bestanden['stellingen.md'] || '', categorieen, meldingen);
    const meerkeuze = parseMeerkeuze(bestanden['stellingen.md'] || '', categorieen, meldingen);
    for (const v of meerkeuze) {
      if (stellingen.some((s) => s.id === v.id)) meldingen.fout('data/stellingen.md', `Id "${v.id}" wordt zowel voor een stelling als een meerkeuzevraag gebruikt.`);
    }
    for (const cat of Object.values(categorieen)) {
      const gebruikt = stellingen.some((s) => s.categorie === cat.id) || meerkeuze.some((v) => v.opties.some((o) => o.categorie === cat.id));
      if (!gebruikt) meldingen.waarschuwing('data/stellingen.md', `Categorie "${cat.id}" komt in geen enkele stelling of meerkeuzevraag voor en telt dus niet mee.`);
    }
    const landen = [];
    for (const link of landLinks(bestanden['landen.md'] || '')) {
      const naam = link + '.md';
      if (bestanden[naam] == null) {
        meldingen.fout('data/landen.md', `Bestand data/${naam} niet gevonden.`);
        continue;
      }
      landen.push(parseLand(bestanden[naam], 'data/' + naam, categorieen, periodes, meldingen));
    }
    if (!landen.length) meldingen.fout('data/landen.md', 'Er staan geen landen in de lijst.');
    return { periodes, categorieen, versie, stellingen, meerkeuze, landen, fouten: meldingen.fouten, waarschuwingen: meldingen.waarschuwingen };
  }

  function landLinks(tekst) {
    return [...new Set(links(tekst).filter((l) => /^landen\//.test(l)))];
  }

  // Haalt alle bestanden op via het web (werkt op GitHub Pages en met een lokale webserver).
  async function laad(basis = 'data/') {
    const haal = async (naam) => {
      const antwoord = await fetch(basis + encodeURI(naam), { cache: 'no-cache' });
      if (!antwoord.ok) return null;
      return antwoord.text();
    };
    const bestanden = {};
    for (const naam of ['categorieen.md', 'stellingen.md', 'landen.md']) {
      bestanden[naam] = await haal(naam);
      if (bestanden[naam] == null) throw new Error(`Kon data/${naam} niet laden.`);
    }
    const namen = landLinks(bestanden['landen.md']).map((l) => l + '.md');
    const teksten = await Promise.all(namen.map(haal));
    namen.forEach((n, i) => (bestanden[n] = teksten[i]));
    return verwerk(bestanden);
  }

  LK.markdown = { velden, titel, links, lijstOnderKop };
  LK.verwerk = verwerk;
  LK.laad = laad;
})();
