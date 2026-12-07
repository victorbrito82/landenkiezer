// Beheerpagina (beheer.html): codes plakken en de groepsuitslag tonen.
(function () {
  const { esc } = LK.weergave;
  const $ = (id) => document.getElementById(id);
  const OPSLAG = 'landenkiezer-beheer-codes';

  let data;
  let personen = [];
  let periode;

  function bereken() {
    const tekst = $('invoer').value;
    try {
      localStorage.setItem(OPSLAG, tekst);
    } catch (e) {}
    const { personen: gevonden, problemen } = LK.code.leesCodes(tekst, data);
    personen = gevonden;
    let html = '';
    if (!personen.length && !problemen.length && tekst.trim()) problemen.push('Geen codes gevonden. Een code begint met "LK", bijvoorbeeld LK1-Anna-34152245.');
    if (problemen.length) html = `<div class="meldingen waarschuwing"><ul>${problemen.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`;
    $('problemen').innerHTML = html;
    $('uitslag').classList.toggle('verborgen', !personen.length);
    if (personen.length) toonUitslag();
  }

  function toonUitslag() {
    $('personen').innerHTML =
      `<strong>${personen.length} ${personen.length === 1 ? 'persoon' : 'personen'}:</strong> ` +
      personen.map((p) => `<span>${esc(p.naam)}</span>`).join('');

    const groep = LK.scoring.rangschikGroep(personen, data, periode);
    const html = groep.map((r, i) => LK.weergave.groepResultaat(data, r, r.uitgesloten.length ? '–' : i + 1));
    const aantalTop = Math.min(5, groep.filter((r) => !r.uitgesloten.length).length);
    $('groep').innerHTML = html.slice(0, aantalTop).join('') || '<p>Elk land valt af door een dealbreaker van iemand.</p>';
    $('rest').innerHTML = html.slice(aantalTop).join('');

    $('perpersoon').innerHTML = personen
      .map((p) => {
        const top = LK.scoring
          .rangschikPersoon(p, data, periode)
          .filter((r) => !r.uitgesloten.length)
          .slice(0, 5)
          .map((r, i) => `${i + 1}. ${esc(r.land.naam)}${r.land.regio ? ` (${esc(r.land.regio)})` : ''} – ${r.score}%`)
          .join('<br>');
        return `<div class="kaart"><strong>${esc(p.naam)}</strong><p>${top || 'Geen land past bij alle dealbreakers.'}</p></div>`;
      })
      .join('');
  }

  async function init() {
    try {
      data = await LK.laad();
    } catch (e) {
      LK.weergave.laadFout($('meldingen'), e);
      return;
    }
    LK.weergave.meldingen($('meldingen'), data, false);
    periode = data.periodes[0] && data.periodes[0].id;
    LK.weergave.periodeKnoppen($('periodes'), data, periode, (p) => {
      periode = p;
      toonUitslag();
    });
    $('bereken').addEventListener('click', bereken);
    $('leeg').addEventListener('click', () => {
      $('invoer').value = '';
      bereken();
    });
    try {
      $('invoer').value = localStorage.getItem(OPSLAG) || '';
    } catch (e) {}
    if ($('invoer').value.trim()) bereken();
  }

  init();
})();
