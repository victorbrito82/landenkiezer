// De vragenlijst (index.html): naam, vragen één voor één, en het persoonlijke resultaat met code.
// Er zijn twee soorten vragen: stellingen (schaal 1–5) en meerkeuzevragen (meerdere opties aantikken).
(function () {
  const { esc } = LK.weergave;
  const $ = (id) => document.getElementById(id);
  const OPSLAG = 'landenkiezer-voortgang';
  const ANTWOORDEN = ['Helemaal oneens', 'Oneens', 'Neutraal', 'Eens', 'Helemaal eens'];

  let data;
  let vragen = []; // [{ soort: 'stelling' | 'keuze', vraag }]
  let stand = { versie: 0, naam: '', antwoorden: {}, positie: 0 };
  let periode;

  // Meerkeuzevragen gelijkmatig tussen de stellingen zetten, zodat het afwisselend blijft.
  function bouwVolgorde() {
    const L = data.stellingen.length;
    const M = data.meerkeuze.length;
    const posities = data.meerkeuze.map((_, j) => Math.round(((j + 1) * L) / (M + 1)));
    vragen = [];
    data.stellingen.forEach((s, i) => {
      vragen.push({ soort: 'stelling', vraag: s });
      data.meerkeuze.forEach((v, j) => posities[j] === i + 1 && vragen.push({ soort: 'keuze', vraag: v }));
    });
    if (!L) data.meerkeuze.forEach((v) => vragen.push({ soort: 'keuze', vraag: v }));
  }

  const beantwoord = (item) =>
    item.soort === 'stelling' ? stand.antwoorden[item.vraag.id] >= 1 : Array.isArray(stand.antwoorden[item.vraag.id]);
  const alles = () => vragen.every(beantwoord);
  const eersteOpen = () => vragen.findIndex((v) => !beantwoord(v));

  function bewaar() {
    try {
      localStorage.setItem(OPSLAG, JSON.stringify(stand));
    } catch (e) {
      /* privémodus: dan geen opslag, verder geen probleem */
    }
  }

  function laadStand() {
    try {
      const s = JSON.parse(localStorage.getItem(OPSLAG));
      if (s && s.versie === data.versie && s.naam) return s;
    } catch (e) {}
    return null;
  }

  function toon(sectie) {
    ['start', 'vragen', 'resultaat'].forEach((s) => $(s).classList.toggle('verborgen', s !== sectie));
    window.scrollTo(0, 0);
  }

  // ---------- Start ----------

  function startScherm() {
    $('aantal').textContent = vragen.length;
    $('minuten').textContent = Math.max(1, Math.round((data.stellingen.length * 9 + data.meerkeuze.length * 25) / 60));
    const opgeslagen = laadStand();
    $('hervat').classList.toggle('verborgen', !opgeslagen);
    if (opgeslagen) $('naam').value = opgeslagen.naam;
    $('begin').disabled = !$('naam').value.trim();
    toon('start');
  }

  function begin(nieuw) {
    const opgeslagen = laadStand();
    stand = !nieuw && opgeslagen ? opgeslagen : { versie: data.versie, naam: $('naam').value.trim(), antwoorden: {}, positie: 0 };
    bewaar();
    if (alles()) return resultaatScherm();
    stand.positie = eersteOpen();
    vraagScherm();
  }

  // ---------- Vragen ----------

  function vraagScherm() {
    const i = Math.max(0, Math.min(stand.positie, vragen.length - 1));
    const { soort, vraag } = vragen[i];
    $('teller').textContent = `${i + 1} van ${vragen.length}`;
    $('balk').style.width = `${(100 * i) / vragen.length}%`;
    $('stelling').textContent = vraag.tekst;
    const keuze = soort === 'keuze';
    $('antwoorden').classList.toggle('verborgen', keuze);
    $('keuzes').classList.toggle('verborgen', !keuze);
    $('verder').classList.toggle('verborgen', !keuze);
    $('hint').classList.toggle('verborgen', !keuze);
    if (keuze) {
      const gekozen = stand.antwoorden[vraag.id] || [];
      $('keuzes').innerHTML = vraag.opties
        .map((o, j) => `<button type="button" data-optie="${j}" class="${gekozen.includes(j) ? 'gekozen' : ''}">${esc(o.tekst)}</button>`)
        .join('');
      werkKeuzesBij();
    } else {
      $('antwoorden').innerHTML = ANTWOORDEN.map(
        (t, j) => `<button type="button" data-waarde="${j + 1}" class="${stand.antwoorden[vraag.id] === j + 1 ? 'gekozen' : ''}">${esc(t)}</button>`
      ).join('');
    }
    toon('vragen');
  }

  function huidigeKeuzes() {
    return [...$('keuzes').querySelectorAll('button.gekozen')].map((b) => +b.dataset.optie);
  }

  function werkKeuzesBij() {
    const vraag = vragen[stand.positie].vraag;
    const n = huidigeKeuzes().length;
    $('hint').textContent = `Kies er maximaal ${vraag.max}${n ? ` (${n} gekozen)` : ''}. Niets van je gading? Tik op Verder.`;
    $('verder').textContent = n ? 'Verder' : 'Verder zonder keuze';
    // Bij het maximum: de overige opties uitgrijzen
    $('keuzes').querySelectorAll('button').forEach((b) => (b.disabled = n >= vraag.max && !b.classList.contains('gekozen')));
  }

  function gaVerder() {
    let volgende = stand.positie + 1;
    if (volgende >= vragen.length) volgende = eersteOpen();
    stand.positie = volgende;
    bewaar();
    stand.positie < 0 ? resultaatScherm() : vraagScherm();
  }

  let bezig = false; // voorkomt dat snel dubbel tikken een stelling overslaat

  function kies(waarde) {
    if (bezig) return;
    bezig = true;
    stand.antwoorden[vragen[stand.positie].vraag.id] = waarde;
    $('antwoorden').querySelectorAll('button').forEach((b) => b.classList.toggle('gekozen', +b.dataset.waarde === waarde));
    setTimeout(() => {
      bezig = false;
      gaVerder();
    }, 180);
  }

  function bevestigKeuzes() {
    stand.antwoorden[vragen[stand.positie].vraag.id] = huidigeKeuzes();
    gaVerder();
  }

  function terug() {
    if (stand.positie <= 0) return startScherm();
    stand.positie--;
    bewaar();
    vraagScherm();
  }

  // ---------- Resultaat ----------

  function resultaatScherm() {
    stand.positie = vragen.length - 1;
    bewaar();
    const code = LK.code.maakCode(stand.naam, stand.antwoorden, data);
    $('naam-klaar').textContent = stand.naam;
    $('code').textContent = code;
    $('gekopieerd').textContent = '';
    periode = periode || data.periodes[0].id;
    LK.weergave.periodeKnoppen($('periodes'), data, periode, (p) => {
      periode = p;
      toonTop5();
    });
    toonTop5();
    toon('resultaat');
  }

  function toonTop5() {
    const lijst = LK.scoring.rangschikPersoon({ naam: stand.naam, antwoorden: stand.antwoorden }, data, periode);
    $('top5').innerHTML =
      lijst
        .filter((r) => !r.uitgesloten.length)
        .slice(0, 5)
        .map((r, i) => LK.weergave.persoonResultaat(data, r, i + 1))
        .join('') || '<p>Geen enkel land past bij al je dealbreakers.</p>';
  }

  function berichtTekst() {
    return `Mijn Landenkiezer-code: ${$('code').textContent}`;
  }

  async function kopieer() {
    try {
      await navigator.clipboard.writeText($('code').textContent);
      $('gekopieerd').textContent = 'Gekopieerd!';
    } catch (e) {
      // Oude browsers: selecteer de code zodat je hem zelf kunt kopiëren
      const r = document.createRange();
      r.selectNodeContents($('code'));
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      $('gekopieerd').textContent = 'Kopieer de geselecteerde code.';
    }
  }

  async function deel() {
    if (navigator.share) {
      try {
        await navigator.share({ text: berichtTekst() });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    // Geen deelmenu: open WhatsApp met het bericht
    window.open('https://wa.me/?text=' + encodeURIComponent(berichtTekst()), '_blank');
  }

  // ---------- Opstarten ----------

  async function init() {
    try {
      data = await LK.laad();
    } catch (e) {
      LK.weergave.laadFout($('meldingen'), e);
      return;
    }
    LK.weergave.meldingen($('meldingen'), data, false);
    bouwVolgorde();
    if (!vragen.length || !data.periodes.length) return;

    $('naam').addEventListener('input', () => ($('begin').disabled = !$('naam').value.trim()));
    $('naam').addEventListener('keydown', (e) => e.key === 'Enter' && !$('begin').disabled && begin(true));
    $('begin').addEventListener('click', () => begin(true));
    $('ga-verder').addEventListener('click', () => begin(false));
    $('opnieuw-start').addEventListener('click', () => {
      localStorage.removeItem(OPSLAG);
      startScherm();
    });
    $('antwoorden').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b) kies(+b.dataset.waarde);
    });
    $('keuzes').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      b.classList.toggle('gekozen');
      werkKeuzesBij();
    });
    $('verder').addEventListener('click', bevestigKeuzes);
    $('terug').addEventListener('click', terug);
    $('kopieer').addEventListener('click', kopieer);
    $('deel').addEventListener('click', deel);
    $('opnieuw').addEventListener('click', () => {
      stand.positie = 0;
      bewaar();
      vraagScherm();
    });

    startScherm();
  }

  init();
})();
