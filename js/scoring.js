// Berekent hoe goed landen passen bij personen en bij de groep.
// Uitleg van de methode staat in AGENTS.md onder "Hoe de score werkt".
(function () {
  const LK = (globalThis.LK = globalThis.LK || {});

  const gemiddelde = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

  // Scores van een land voor één reisperiode: { categorie: { score, waarom } }
  function landScores(land, categorieen, periode) {
    const uit = {};
    for (const cat of Object.values(categorieen)) {
      const w = land.scores[cat.id];
      const waarde = cat.perPeriode ? w && w[periode] : w;
      if (waarde) uit[cat.id] = waarde;
    }
    return uit;
  }

  // Wensen van één persoon per categorie.
  //   voorkeur: 1–5, hoeveel iemand van deze categorie wil
  //   gewicht:  hoe belangrijk (sterke meningen tellen zwaarder; neutraal telt nauwelijks).
  //             Bij 'meer is nooit erg' telt alleen hoe graag iemand er méér van wil:
  //             'oneens' betekent daar 'maakt me niet uit', niet 'wil ik niet'.
  // Meerkeuzevragen: een gekozen optie telt als 'helemaal eens' voor die categorie;
  // een optie die niet gekozen is telt niet mee (niet gekozen = geen mening).
  // antwoorden: { stellingId: 1..5, meerkeuzeId: [gekozen optie-nummers] }
  function wensen(antwoorden, data) {
    const { stellingen, categorieen, meerkeuze = [] } = data;
    const perCat = {};
    const voegToe = (cat, x) => (perCat[cat] = perCat[cat] || []).push(x);
    for (const s of stellingen) {
      const a = antwoorden[s.id];
      if (!(a >= 1 && a <= 5)) continue;
      voegToe(s.categorie, { voorkeur: s.richting > 0 ? a : 6 - a, sterkte: Math.abs(a - 3) });
    }
    for (const v of meerkeuze) {
      for (const i of antwoorden[v.id] || []) {
        if (v.opties[i]) voegToe(v.opties[i].categorie, { voorkeur: 5, sterkte: 2 });
      }
    }
    const uit = {};
    for (const [cat, lijst] of Object.entries(perCat)) {
      const voorkeur = gemiddelde(lijst.map((x) => x.voorkeur));
      const eenzijdig = categorieen[cat] && categorieen[cat].meerNooitErg;
      uit[cat] = {
        voorkeur,
        gewicht: 0.25 + (eenzijdig ? Math.max(0, voorkeur - 3) : gemiddelde(lijst.map((x) => x.sterkte))),
      };
    }
    return uit;
  }

  // Welke dealbreakers van deze persoon sluiten dit land uit? Geeft een lijst met redenen.
  function dealbreakers(antwoorden, stellingen, scores, categorieen) {
    const redenen = [];
    for (const s of stellingen) {
      const d = s.dealbreaker;
      const a = antwoorden[s.id];
      if (!d || !a) continue;
      const geraakt = d.vanaf >= 3 ? a >= d.vanaf : a <= d.vanaf;
      const w = scores[d.categorie];
      if (!geraakt || !w) continue;
      const naam = categorieen[d.categorie] ? categorieen[d.categorie].naam : d.categorie;
      if (d.soort === 'minimaal' && w.score < d.grens) redenen.push(`${naam} te laag (${w.score})`);
      if (d.soort === 'maximaal' && w.score > d.grens) redenen.push(`${naam} te hoog (${w.score})`);
    }
    return redenen;
  }

  // Score (0–100) van één land voor één persoon, met de pasvorm per categorie (0–1).
  function beoordeel(persoonWensen, scores, categorieen) {
    let som = 0;
    let gewichten = 0;
    const perCat = {};
    for (const [cat, w] of Object.entries(persoonWensen)) {
      if (!scores[cat]) continue;
      const verschil = scores[cat].score - w.voorkeur;
      const meerIsGoed = categorieen[cat] && categorieen[cat].meerNooitErg && verschil >= 0;
      const pasvorm = meerIsGoed ? 1 : 1 - Math.abs(verschil) / 4;
      perCat[cat] = pasvorm;
      som += w.gewicht * pasvorm;
      gewichten += w.gewicht;
    }
    return { score: gewichten ? Math.round((100 * som) / gewichten) : 0, perCat };
  }

  // Ranglijst voor één persoon. persoon = { naam, antwoorden: { stellingId: 1..5 } }
  function rangschikPersoon(persoon, data, periode) {
    const w = wensen(persoon.antwoorden, data);
    const lijst = data.landen.map((land) => {
      const scores = landScores(land, data.categorieen, periode);
      const { score, perCat } = beoordeel(w, scores, data.categorieen);
      const uitgesloten = dealbreakers(persoon.antwoorden, data.stellingen, scores, data.categorieen);
      // Uitleg: categorieën die zwaar wegen en goed passen / slecht passen
      const bijdragen = Object.keys(perCat).map((cat) => ({ cat, pasvorm: perCat[cat], gewicht: w[cat].gewicht }));
      const goed = bijdragen
        .filter((b) => b.pasvorm >= 0.75 && b.gewicht >= 1)
        .sort((a, b) => b.gewicht * b.pasvorm - a.gewicht * a.pasvorm)
        .slice(0, 2)
        .map((b) => b.cat);
      const minder = bijdragen
        .filter((b) => b.pasvorm <= 0.5 && b.gewicht >= 1)
        .sort((a, b) => b.gewicht * (1 - b.pasvorm) - a.gewicht * (1 - a.pasvorm))
        .slice(0, 1)
        .map((b) => b.cat);
      return { land, scores, score, perCat, uitgesloten, goed, minder };
    });
    return sorteer(lijst);
  }

  function sorteer(lijst) {
    return lijst.sort((a, b) => (a.uitgesloten.length > 0) - (b.uitgesloten.length > 0) || b.score - a.score);
  }

  // Ranglijst voor de groep: gemiddelde van alle personen.
  function rangschikGroep(personen, data, periode) {
    const perPersoon = personen.map((p) => ({ persoon: p, wensen: wensen(p.antwoorden, data) }));
    const lijst = data.landen.map((land) => {
      const scores = landScores(land, data.categorieen, periode);
      const individueel = perPersoon.map(({ persoon, wensen: w }) => ({
        naam: persoon.naam,
        wensen: w,
        ...beoordeel(w, scores, data.categorieen),
        uitgesloten: dealbreakers(persoon.antwoorden, data.stellingen, scores, data.categorieen),
      }));
      const score = Math.round(gemiddelde(individueel.map((i) => i.score)));
      const uitgesloten = individueel
        .filter((i) => i.uitgesloten.length)
        .map((i) => `${i.naam}: ${i.uitgesloten.join(', ')}`);

      // Per categorie: hoe goed past het gemiddeld, hoe belangrijk vindt de groep het, en hoe groot is de onenigheid
      const perCat = {};
      for (const cat of Object.keys(scores)) {
        const mee = individueel.filter((i) => i.perCat[cat] != null);
        if (!mee.length) continue;
        const pasvormen = mee.map((i) => i.perCat[cat]);
        perCat[cat] = {
          pasvorm: gemiddelde(pasvormen),
          gewicht: gemiddelde(mee.map((i) => i.wensen[cat].gewicht)),
          spreiding: Math.max(...pasvormen) - Math.min(...pasvormen),
          wilVeel: mee.filter((i) => i.wensen[cat].voorkeur >= 3.5).map((i) => i.naam),
          wilWeinig: mee.filter((i) => i.wensen[cat].voorkeur <= 2.5).map((i) => i.naam),
        };
      }
      const cats = Object.entries(perCat);
      const goed = cats
        .filter(([, c]) => c.pasvorm >= 0.75 && c.gewicht >= 0.6)
        .sort(([, a], [, b]) => b.gewicht * b.pasvorm - a.gewicht * a.pasvorm)
        .slice(0, 2)
        .map(([cat]) => cat);
      const oneens = cats
        .filter(([, c]) => c.spreiding >= 0.5 && c.wilVeel.length && c.wilWeinig.length)
        .sort(([, a], [, b]) => b.spreiding * b.gewicht - a.spreiding * a.gewicht)
        .slice(0, 1)
        .map(([cat]) => cat);
      return { land, scores, score, perCat, individueel, uitgesloten, goed, oneens };
    });
    return sorteer(lijst);
  }

  LK.scoring = { landScores, wensen, dealbreakers, beoordeel, rangschikPersoon, rangschikGroep };
})();
