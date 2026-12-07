// Controlepagina (controle.html): fouten, waarschuwingen en een overzicht van alle scores.
(function () {
  const { esc, catNaam } = LK.weergave;
  const $ = (id) => document.getElementById(id);
  let data;
  let periode;

  function landenTabel() {
    const cats = Object.keys(data.categorieen);
    const kop = `<tr><th>Land</th>${cats.map((c) => `<th title="1 = ${esc(data.categorieen[c].laag)}, 5 = ${esc(data.categorieen[c].hoog)}">${esc(catNaam(data, c))}</th>`).join('')}<th>Status</th><th>Bronnen</th></tr>`;
    const rijen = data.landen
      .map((land) => {
        const scores = LK.scoring.landScores(land, data.categorieen, periode);
        const cellen = cats
          .map((c) => {
            const w = scores[c];
            if (!w) return '<td>?</td>';
            return `<td class="s${w.score}" title="${esc(w.waarom)}" data-waarom="${esc(land.naam + ' – ' + catNaam(data, c) + ': ' + w.waarom)}">${w.score}</td>`;
          })
          .join('');
        const naam = `${esc(land.naam)}${land.regio ? ` – ${esc(land.regio)}` : ''}<br><span class="zacht">${esc(land.bestand)}</span>`;
        return `<tr><td>${naam}</td>${cellen}<td>${esc(land.status)}</td><td>${land.bronnen.length}</td></tr>`;
      })
      .join('');
    $('landen').innerHTML = `<table class="overzicht">${kop}${rijen}</table>`;
  }

  function stellingenTabel() {
    const rijen = data.stellingen
      .map(
        (s, i) => `<tr><td>${i + 1}. ${esc(s.tekst)}</td><td>${esc(catNaam(data, s.categorie))}</td><td>${s.richting > 0 ? '+' : '−'}</td>
        <td>${s.dealbreaker ? esc(`bij ${s.dealbreaker.vanaf}: ${s.dealbreaker.categorie} ${s.dealbreaker.soort === 'minimaal' ? '≥' : '≤'} ${s.dealbreaker.grens}`) : ''}</td></tr>`
      )
      .join('');
    $('stellingen').innerHTML = `<table class="overzicht"><tr><th>Stelling</th><th>Categorie</th><th>Richting</th><th>Dealbreaker</th></tr>${rijen}</table>`;
  }

  async function init() {
    try {
      data = await LK.laad();
    } catch (e) {
      LK.weergave.laadFout($('meldingen'), e);
      return;
    }
    LK.weergave.meldingen($('meldingen'), data, true);
    const minuten = Math.round((data.stellingen.length * 9) / 60);
    $('samenvatting').innerHTML = `<div class="kaart">${data.fouten.length ? '' : '✅ Geen fouten. '}
      Vragenlijst versie ${data.versie}: ${data.stellingen.length} stellingen (± ${minuten} min invullen) ·
      ${Object.keys(data.categorieen).length} categorieën · ${data.landen.length} landen/regio's</div>`;
    periode = data.periodes[0] && data.periodes[0].id;
    LK.weergave.periodeKnoppen($('periodes'), data, periode, (p) => {
      periode = p;
      landenTabel();
    });
    landenTabel();
    stellingenTabel();
    // Op een telefoon werkt 'hover' niet: tik op een score toont de uitleg
    $('landen').addEventListener('click', (e) => {
      const td = e.target.closest('td[data-waarom]');
      if (td) $('waarom').textContent = td.dataset.waarom;
    });
  }

  init();
})();
