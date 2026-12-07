// Zet antwoorden om naar een korte code (om via WhatsApp te delen) en terug.
// Vorm: LK<versie>-<naam>-<stellingen>-<keuzes>
//   stellingen: één cijfer 1–5 per stelling, in de volgorde van data/stellingen.md
//   keuzes:     per meerkeuzevraag 2 tekens (hexadecimaal): welke opties gekozen zijn
//               (optie 1 = 01, optie 2 = 02, optie 3 = 04, ... opgeteld)
// Voorbeeld: LK2-Anna-34152245-0a13
(function () {
  const LK = (globalThis.LK = globalThis.LK || {});

  function schoneNaam(naam) {
    return (naam || '')
      .normalize('NFC')
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^\p{L}\p{N}_]/gu, '')
      .slice(0, 20);
  }

  function maakCode(naam, antwoorden, data) {
    const cijfers = data.stellingen.map((s) => antwoorden[s.id] || 0).join('');
    const keuzes = (data.meerkeuze || [])
      .map((v) => {
        const bits = (antwoorden[v.id] || []).reduce((som, i) => som | (1 << i), 0);
        return bits.toString(16).padStart(2, '0');
      })
      .join('');
    return `LK${data.versie}-${schoneNaam(naam) || 'Anoniem'}-${cijfers}${keuzes ? '-' + keuzes : ''}`;
  }

  // Zoekt alle codes in een stuk tekst (bijv. een gekopieerd WhatsApp-gesprek).
  // Geeft { personen: [{naam, antwoorden}], problemen: [tekst] }. Bij dubbele namen telt de laatste code.
  function leesCodes(tekst, data) {
    const meerkeuze = data.meerkeuze || [];
    const perNaam = new Map();
    const problemen = [];
    for (const m of (tekst || '').normalize('NFC').matchAll(/LK(\d+)-([\p{L}\p{N}_]+)-([0-9]+)(?:-([0-9a-fA-F]+))?/gu)) {
      const [code, versie, naamDeel, cijfers, keuzes = ''] = m;
      const naam = naamDeel.replace(/_/g, ' ');
      if (+versie !== data.versie) {
        problemen.push(`Code van ${naam} is van een andere versie van de vragenlijst (versie ${versie}, nu ${data.versie}). Vraag ${naam} de lijst opnieuw in te vullen.`);
        continue;
      }
      const keuzesKloppen = keuzes.length === 2 * meerkeuze.length;
      if (cijfers.length !== data.stellingen.length || /[^1-5]/.test(cijfers) || !keuzesKloppen) {
        problemen.push(`Code van ${naam} klopt niet (${code}). Misschien is hij niet helemaal gekopieerd.`);
        continue;
      }
      const antwoorden = {};
      data.stellingen.forEach((s, i) => (antwoorden[s.id] = +cijfers[i]));
      meerkeuze.forEach((v, j) => {
        const bits = parseInt(keuzes.slice(2 * j, 2 * j + 2), 16);
        antwoorden[v.id] = v.opties.map((_, i) => i).filter((i) => bits & (1 << i));
      });
      const sleutel = cijfers + '-' + keuzes.toLowerCase();
      const vorige = perNaam.get(naam);
      if (vorige && vorige.sleutel !== sleutel) problemen.push(`${naam} heeft meerdere verschillende codes; de laatste telt.`);
      perNaam.set(naam, { naam, antwoorden, sleutel });
    }
    return { personen: [...perNaam.values()], problemen };
  }

  LK.code = { maakCode, leesCodes, schoneNaam };
})();
