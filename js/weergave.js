// Gedeelde stukjes voor het tonen van resultaten en meldingen op de pagina's.
(function () {
  const LK = (globalThis.LK = globalThis.LK || {});

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function landNaam(land) {
    return `<span class="naam">${esc(land.naam)}${land.regio ? ` <span class="regio">– ${esc(land.regio)}</span>` : ''}</span>`;
  }

  function catNaam(data, cat) {
    return data.categorieen[cat] ? data.categorieen[cat].naam : cat;
  }

  function lijstNamen(namen) {
    return namen.length <= 1 ? namen.join('') : namen.slice(0, -1).join(', ') + ' en ' + namen[namen.length - 1];
  }

  // Waarom past dit land: "Strand en zee (Topstranden in het zuiden)"
  function metWaarom(data, r, cat) {
    const w = r.scores[cat] && r.scores[cat].waarom;
    return `<strong>${esc(catNaam(data, cat))}</strong>${w ? ` (${esc(w)})` : ''}`;
  }

  function statusLabel(land) {
    return land.status && /voorbeeld|nog niet/i.test(land.status) ? ` <span class="label">${esc(land.status)}</span>` : '';
  }

  // Resultaat van één persoon
  function persoonResultaat(data, r, plaats) {
    const regels = [];
    if (r.land.omschrijving) regels.push(`<p class="zacht">${esc(r.land.omschrijving)}</p>`);
    if (r.uitgesloten.length) regels.push(`<p><strong>Valt af:</strong> ${esc(r.uitgesloten.join(', '))}</p>`);
    if (r.goed.length) regels.push(`<p>Past bij je: ${r.goed.map((c) => metWaarom(data, r, c)).join('; ')}</p>`);
    if (r.minder.length) regels.push(`<p>Minder: ${r.minder.map((c) => metWaarom(data, r, c)).join('; ')}</p>`);
    return kaart(plaats, r, regels);
  }

  // Resultaat voor de groep
  function groepResultaat(data, r, plaats) {
    const regels = [];
    if (r.land.omschrijving) regels.push(`<p class="zacht">${esc(r.land.omschrijving)}</p>`);
    if (r.uitgesloten.length) regels.push(`<p><strong>Valt af door dealbreaker:</strong> ${esc(r.uitgesloten.join('; '))}</p>`);
    if (r.goed.length) regels.push(`<p>Past goed bij de groep: ${r.goed.map((c) => metWaarom(data, r, c)).join('; ')}</p>`);
    for (const cat of r.oneens) {
      const c = r.perCat[cat];
      const eenzijdig = data.categorieen[cat] && data.categorieen[cat].meerNooitErg;
      const meervoud = c.wilVeel.length > 1;
      // "Anna vindt dit belangrijk, Bram minder" of "Anna wil veel, Bram liever weinig"
      const veel = eenzijdig ? (meervoud ? 'vinden dit belangrijk' : 'vindt dit belangrijk') : meervoud ? 'willen veel' : 'wil veel';
      const weinig = eenzijdig ? 'minder' : 'liever weinig';
      regels.push(
        `<p>Meningen verschillen over ${metWaarom(data, r, cat)}: ${esc(lijstNamen(c.wilVeel))} ${veel}, ${esc(lijstNamen(c.wilWeinig))} ${weinig}.</p>`
      );
    }
    const perPersoon = r.individueel
      .slice()
      .sort((a, b) => b.score - a.score)
      .map((i) => `${esc(i.naam)}: ${i.score}%${i.uitgesloten.length ? ' (valt af)' : ''}`)
      .join(' · ');
    regels.push(`<details><summary>Score per persoon</summary><p>${perPersoon}</p></details>`);
    return kaart(plaats, r, regels);
  }

  function kaart(plaats, r, regels) {
    return `<div class="kaart resultaat">
      <div class="plaats">${plaats}</div>
      <div>${landNaam(r.land)}${statusLabel(r.land)}</div>
      <div class="score">${r.uitgesloten.length ? '–' : r.score + '%'}</div>
      <div class="uitleg">${regels.join('')}</div>
    </div>`;
  }

  // Knoppen om tussen reisperiodes te wisselen
  function periodeKnoppen(houder, data, gekozen, bijKeuze) {
    houder.innerHTML = data.periodes
      .map((p) => `<button type="button" data-periode="${esc(p.id)}" class="${p.id === gekozen ? 'actief' : ''}">${esc(p.naam)}</button>`)
      .join('');
    houder.querySelectorAll('button').forEach((b) =>
      b.addEventListener('click', () => {
        houder.querySelectorAll('button').forEach((x) => x.classList.toggle('actief', x === b));
        bijKeuze(b.dataset.periode);
      })
    );
  }

  function meldingen(houder, data, toonWaarschuwingen) {
    let html = '';
    if (data.fouten.length)
      html += `<div class="meldingen fout"><strong>Fouten in de gegevensbestanden</strong> (zie controle.html)<ul>${data.fouten.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>`;
    if (toonWaarschuwingen && data.waarschuwingen.length)
      html += `<div class="meldingen waarschuwing"><strong>Waarschuwingen</strong><ul>${data.waarschuwingen.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>`;
    houder.innerHTML = html;
  }

  // Foutmelding als de gegevens helemaal niet geladen kunnen worden
  function laadFout(houder, fout) {
    const lokaal = location.protocol === 'file:';
    houder.innerHTML = `<div class="meldingen fout"><strong>De gegevens konden niet geladen worden.</strong>
      <p>${esc(fout && fout.message ? fout.message : fout)}</p>
      ${lokaal ? '<p>Je hebt het bestand direct geopend. Start in de projectmap een lokale webserver (<code>python3 -m http.server</code>) en ga naar <code>http://localhost:8000</code>. Zie README.md.</p>' : ''}
    </div>`;
  }

  LK.weergave = { esc, persoonResultaat, groepResultaat, periodeKnoppen, meldingen, laadFout, catNaam };
})();
