// tactiek.js: Tactiek/Analyse: overzicht, selectie, zones, presentatie
// ---- Tactiek/Analyse ----
let tactieken = [], _tacId = null, _tacSit = 0, _tacNieuw = true, _tkModus = 'oef', _tkStart = '';
let _bibModus = 'trainingen';
try { if (localStorage.getItem('test_bibModus') === 'tactiek') _bibModus = 'tactiek'; } catch (e) {}
const TAC_CATS = ['Aanvallen', 'Verdedigen', 'Omschakeling', 'Spelhervattingen', 'Teamafspraken', 'Wedstrijdanalyse'];
const TK_433 = [[1, 0.5, 0.06], [5, 0.12, 0.30], [4, 0.37, 0.25], [3, 0.63, 0.25], [2, 0.88, 0.30], [6, 0.5, 0.46], [10, 0.28, 0.60], [8, 0.72, 0.60], [11, 0.15, 0.76], [9, 0.5, 0.78], [7, 0.85, 0.76]];

function bibToon() {
  const t = document.getElementById('bib-trainingen'), a = document.getElementById('bib-tactiek');
  if (!t || !a) return;
  t.style.display = _bibModus === 'tactiek' ? 'none' : '';
  a.style.display = _bibModus === 'tactiek' ? '' : 'none';
  document.querySelectorAll('.bib-sw').forEach(b => b.classList.toggle('active', b.dataset.m === _bibModus));
}

function bibModus(m) {
  _bibModus = m;
  try { localStorage.setItem('test_bibModus', m); } catch (e) {}
  bibToon();
  if (m === 'tactiek') tacRenderLijst();
}

function tacInitSelects() {
  const f = document.getElementById('tac-cat'), g = document.getElementById('tac-f-cat');
  if (f && !f.options.length) f.innerHTML = '<option value="">Alle categorieën</option>' + TAC_CATS.map(c => '<option>' + c + '</option>').join('');
  if (g && !g.options.length) g.innerHTML = TAC_CATS.map(c => '<option>' + c + '</option>').join('');
}

function tacHuidig() { return tactieken.find(a => a.id === _tacId) || null; }

function tacTel(a) {
  const s = a.situaties || [];
  return { s: s.length, sc: s.reduce((n, x) => n + (x.scenarios || []).length, 0) };
}

function tacEerste(a) {
  for (const s of (a.situaties || [])) for (const sc of (s.scenarios || [])) if (tkHeeft({ varianten: [sc] })) return sc;
  return null;
}

function tacCatBadge(c) {
  return c ? '<span style="font-size:11px;color:#3B6D11;background:#EAF3DE;padding:2px 6px;border-radius:99px;">' + tkEsc(c) + '</span>' : '';
}

function tacRenderLijst() {
  const el = document.getElementById('tac-list');
  if (!el) return;
  tacInitSelects();
  const zoek = ((document.getElementById('tac-zoek') || {}).value || '').toLowerCase();
  const cat = (document.getElementById('tac-cat') || {}).value || '';
  let items = tactieken.slice().sort((a, b) => String(a.naam).localeCompare(String(b.naam), 'nl'));
  if (zoek) items = items.filter(a => (a.naam + ' ' + (a.desc || '') + ' ' + (a.cat || '') + ' ' + (a.situaties || []).map(s => s.naam).join(' ')).toLowerCase().includes(zoek));
  if (cat) items = items.filter(a => a.cat === cat);
  if (!items.length) {
    el.innerHTML = '<div class="empty" style="padding:1rem 0;">' + (tactieken.length ? 'Niets gevonden' : 'Nog geen analyses. Maak je eerste met de knop hierboven.') + '</div>';
    return;
  }
  el.innerHTML = items.map(a => {
    const tl = tacTel(a), sc = tacEerste(a);
    const thumb = sc ? tkThumb({ tekening: { varianten: [sc] } }, 56) : '';
    return '<div class="oef-detail-card" onclick="tacOpen(\'' + a.id + '\')"><div class="oef-row">' + thumb + '<div style="flex:1;"><div class="oef-title">' + tkEsc(a.naam) + '</div><div class="oef-sub" style="margin-top:3px;">' + tacCatBadge(a.cat) + ' ' + tl.s + ' situatie' + (tl.s === 1 ? '' : 's') + ', ' + tl.sc + ' scenario' + (tl.sc === 1 ? '' : "'s") + '</div>' + (a.desc ? '<div class="oef-desc-preview" style="margin-top:4px;">' + tkEsc(a.desc) + '</div>' : '') + '</div></div></div>';
  }).join('');
}

function tacOpen(id) {
  _tacId = id;
  tacRenderDetail();
  showScreen('tactiek-detail', { screen: 'tactiek-detail', id: id });
}

function tacTerug() {
  showScreen('overzicht');
  showMainTab('bibliotheek');
}

function tacRenderDetail() {
  const el = document.getElementById('tac-detail-body');
  if (!el) return;
  const a = tacHuidig();
  if (!a) { el.innerHTML = '<div class="empty">Deze analyse bestaat niet meer.</div>'; return; }
  document.getElementById('tac-detail-titel').textContent = a.naam;
  let h = '<div style="margin-bottom:12px;">' + tacCatBadge(a.cat) + (a.desc ? '<div class="delen-desc" style="margin-top:6px;">' + tkEsc(a.desc) + '</div>' : '') + '</div>';
  const sits = a.situaties || [];
  if (sits.some(s => tkHeeft({ varianten: s.scenarios || [] }))) h += '<button class="add-btn" onclick="tacPresenteer()" style="margin-bottom:8px;">▶ Presenteer alle situaties</button>';
  h += '<button class="add-btn" onclick="tacSituatieNieuw()" style="margin-bottom:12px;">+ Nieuwe situatie</button>';
  if (!sits.length) h += '<div class="empty">Nog geen situaties. Voeg er een toe, bijvoorbeeld "Balverlies op de helft van de tegenstander".</div>';
  sits.forEach((s, i) => {
    const sc = s.scenarios || [];
    h += '<div class="delen-oef"><h3>' + tkEsc(s.naam) + '</h3><div class="delen-meta">' + sc.length + ' scenario' + (sc.length === 1 ? '' : "'s") + ': ' + sc.map(x => tkEsc(x.naam)).join(', ') + '</div>' +
      (s.desc ? '<div class="delen-desc">' + tkEsc(s.desc) + '</div>' : '') +
      (tkHeeft({ varianten: sc }) ? tkPrevHtml({ varianten: sc }, 130, a.naam + ': ' + s.naam, true) : '<div class="tk-hint">Nog niets getekend.</div>') +
      '<div class="tk-exp-knoppen"><button type="button" class="tk-btn on" onclick="tacEdit(' + i + ')">✏️ Tekenen</button><button type="button" class="tk-btn" title="Presenteren" onclick="tacPresenteer(' + i + ')">▶</button><button type="button" class="tk-btn" title="Naam en uitleg" onclick="tacSituatieBewerk(' + i + ')">✎</button><button type="button" class="tk-btn" title="Kopie maken" onclick="tacSituatieKopie(' + i + ')">⧉</button><button type="button" class="tk-btn" title="Delen" onclick="deelTactiek(' + i + ')">↗</button><button type="button" class="tk-btn" title="Verwijderen" onclick="tacSituatieWis(' + i + ')">🗑</button></div></div>';
  });
  el.innerHTML = h;
}

function tacFormVul(a) {
  tacInitSelects();
  document.getElementById('tac-form-titel').textContent = a ? 'Analyse aanpassen' : 'Nieuwe analyse';
  document.getElementById('tac-f-naam').value = a ? a.naam : '';
  document.getElementById('tac-f-cat').value = a ? (a.cat || TAC_CATS[0]) : TAC_CATS[0];
  document.getElementById('tac-f-desc').value = a ? (a.desc || '') : '';
}

function tacNieuw() { _tacNieuw = true; tacFormVul(null); showScreen('tactiek-form'); }

function tacBewerkMeta() {
  if (!tacHuidig()) return;
  _tacNieuw = false; tacFormVul(tacHuidig()); showScreen('tactiek-form');
}

function tacFormTerug() {
  if (_tacNieuw || !tacHuidig()) tacTerug();
  else { tacRenderDetail(); showScreen('tactiek-detail', { screen: 'tactiek-detail', id: _tacId }); }
}

async function tacBewaar(a) {
  setSyncStatus('loading', 'Opslaan...');
  try {
    const id = await window._saveTactiekToFirebase(a);
    setSyncStatus('ok', 'Opgeslagen ' + new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }));
    return id;
  } catch (err) {
    setSyncStatus('error', 'Opslaan mislukt: ' + (err.code || err.message || String(err)));
    alert('Opslaan is niet gelukt: ' + (err.message || err) + '\nJe wijzigingen staan nog op het scherm. Probeer het opnieuw.');
    throw err;
  }
}

async function tacFormOpslaan() {
  const naam = document.getElementById('tac-f-naam').value.trim();
  if (!naam) { alert('Geef de analyse een titel.'); return; }
  const cat = document.getElementById('tac-f-cat').value, desc = document.getElementById('tac-f-desc').value.trim();
  let a;
  if (_tacNieuw || !tacHuidig()) a = { naam: naam, cat: cat, desc: desc, situaties: [] };
  else { a = JSON.parse(JSON.stringify(tacHuidig())); a.naam = naam; a.cat = cat; a.desc = desc; }
  let id;
  try { id = await tacBewaar(a); } catch (e) { return; }
  _tacId = id;
  tacRenderDetail();
  showScreen('tactiek-detail', { screen: 'tactiek-detail', id: id });
}

async function tacWijzig(fn) {
  const a0 = tacHuidig();
  if (!a0) return false;
  const a = JSON.parse(JSON.stringify(a0));
  fn(a);
  try { await tacBewaar(a); } catch (e) { return false; }
  tacRenderDetail();
  return true;
}

async function tacKopieer() {
  const a0 = tacHuidig();
  if (!a0) return;
  const a = JSON.parse(JSON.stringify(a0));
  delete a.id; a.naam = a0.naam + ' (kopie)';
  let id;
  try { id = await tacBewaar(a); } catch (e) { return; }
  _tacId = id;
  tacRenderDetail();
  delenToast('Kopie gemaakt');
}

async function tacVerwijder() {
  const a = tacHuidig();
  if (!a) return;
  if (!confirm('Analyse "' + a.naam + "\" met alle situaties en scenario's verwijderen?")) return;
  try { await window._deleteTactiekFromFirebase(a.id); } catch (e) { alert('Verwijderen is niet gelukt: ' + (e.message || e)); return; }
  _tacId = null;
  tacTerug();
}

function tacSituatieNieuw() {
  const n = prompt('Naam van de situatie (bijvoorbeeld: Balverlies op de helft van de tegenstander)', '');
  if (n === null || !n.trim()) return;
  tacWijzig(a => { a.situaties = a.situaties || []; a.situaties.push({ naam: n.trim(), desc: '', scenarios: [tkLeegVar('Scenario 1')] }); });
}

function tacSituatieBewerk(i) {
  const a = tacHuidig();
  if (!a || !a.situaties[i]) return;
  const s = a.situaties[i];
  const n = prompt('Naam van de situatie', s.naam);
  if (n === null) return;
  const d = prompt('Korte uitleg van de situatie (mag leeg)', s.desc || '');
  tacWijzig(x => { x.situaties[i].naam = n.trim() || s.naam; if (d !== null) x.situaties[i].desc = d.trim(); });
}

function tacSituatieKopie(i) {
  tacWijzig(x => {
    const c = JSON.parse(JSON.stringify(x.situaties[i]));
    c.naam += ' (kopie)';
    x.situaties.splice(i + 1, 0, c);
  });
}

function tacSituatieWis(i) {
  const a = tacHuidig();
  if (!a || !a.situaties[i]) return;
  if (!confirm('Situatie "' + a.situaties[i].naam + '" verwijderen?')) return;
  tacWijzig(x => { x.situaties.splice(i, 1); });
}

function tacDirty() { return _tkModus === 'tac' && _tkAll && JSON.stringify(_tkAll) !== _tkStart; }

window.addEventListener('beforeunload', e => {
  const sc = document.getElementById('screen-tekening');
  if (sc && sc.classList.contains('active') && tacDirty()) { e.preventDefault(); e.returnValue = ''; }
});

function tacEdit(i) {
  const a = tacHuidig();
  if (!a || !a.situaties[i]) return;
  _tacSit = i;
  const sc = a.situaties[i].scenarios && a.situaties[i].scenarios.length ? a.situaties[i].scenarios : [tkLeegVar('Scenario 1')];
  _tkModus = 'tac';
  _tkAll = tkNorm({ varianten: JSON.parse(JSON.stringify(sc)) });
  _tkStart = JSON.stringify(_tkAll);
  _tkVi = 0; _tk = _tkAll.varianten[0];
  _tkCat = ''; _tkTool = ''; _tkSel = null; _tkMulti = []; _tkUndo = []; _tkDrag = null; _tkFi = 0;
  const scr = document.getElementById('screen-tekening');
  scr.classList.add('tac');
  tkInitIconen();
  showScreen('tekening');
  tkVarBalk();
  tkRender();
  if (!tkVarHeeft(_tk)) tacStartKeuze();
}

function tacEditorSluit() {
  _tkModus = 'oef';
  const scr = document.getElementById('screen-tekening');
  scr.classList.remove('tac');
}

async function tacKlaar() {
  const a0 = tacHuidig();
  if (!a0) { alert('Deze analyse bestaat niet meer.'); return; }
  const a = JSON.parse(JSON.stringify(a0));
  a.situaties[_tacSit].scenarios = JSON.parse(JSON.stringify(_tkAll.varianten));
  try { await tacBewaar(a); } catch (e) { return; }
  _tkStart = JSON.stringify(_tkAll);
  tacEditorSluit();
  tacRenderDetail();
  showScreen('tactiek-detail', { screen: 'tactiek-detail', id: _tacId });
}

function tacEditorTerug() {
  if (tacDirty() && !confirm('Wijzigingen weggooien?')) return;
  tacEditorSluit();
  tacRenderDetail();
  showScreen('tactiek-detail', { screen: 'tactiek-detail', id: _tacId });
}

function tkSeed433(v) {
  v.veld = 'heel';
  v.elementen = [];
  const pos = {};
  [['rood', 'r'], ['blauw', 'b']].forEach(tm => {
    TK_433.forEach(p => {
      const id = tm[1] + p[0];
      v.elementen.push({ id: id, type: 'speler', kleur: tm[0], nr: p[0] });
      pos[id] = tm[0] === 'rood' ? { x: Math.round(20 + p[1] * 400), y: Math.round(620 - p[2] * 300) } : { x: Math.round(420 - p[1] * 400), y: Math.round(20 + p[2] * 300) };
    });
  });
  v.elementen.push({ id: 'bal', type: 'bal', kleur: '' });
  pos.bal = { x: 220, y: 320 };
  v.frames.forEach(f => { f.pos = JSON.parse(JSON.stringify(pos)); f.vast = {}; f.lijnen = []; f.teksten = []; });
}

function tacStartKeuze() {
  if (document.getElementById('tk-start')) return;
  const ov = document.createElement('div');
  ov.id = 'tk-start';
  ov.innerHTML = '<div class="tk-exp-kaart"><h3>Hoe wil je beginnen?</h3><div class="tk-start-lijst">' +
    '<button type="button" class="tk-btn on" data-k="heel433">Heel veld met 4-3-3 (rood en blauw)</button>' +
    '<button type="button" class="tk-btn" data-k="heel">Heel veld, leeg</button>' +
    '<button type="button" class="tk-btn" data-k="half">Half veld, leeg</button>' +
    '<button type="button" class="tk-btn" data-k="vrij">Vrije ruimte, leeg</button></div></div>';
  document.body.appendChild(ov);
  ov.querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.k;
      ov.remove();
      tkPush();
      if (k === 'heel433') tkSeed433(_tk); else _tk.veld = k;
      tkVarBalk(); tkRender();
    };
  });
}

function tkNrWijzig(id) {
  const el = _tk.elementen.find(x => x.id === id);
  if (!el) return;
  const s = prompt('Rugnummer van deze speler', el.nr || '');
  if (s === null) return;
  const n = parseInt(s, 10);
  if (!(n >= 1 && n <= 99)) return;
  tkPush(); el.nr = n; tkRender();
}

function tkUitlegInvoer(v) {
  _tk.frames[_tkFi].uitleg = v;
  const z = (v.match(/[.!?](\s|$)/g) || []).length;
  document.getElementById('tk-uitleg').style.borderColor = z > 2 ? 'var(--rood)' : '';
  tkPauzeLabel();
}

function tkPauzeLabel() {
  const b = document.getElementById('tk-pauze');
  if (!b || !_tk) return;
  const f = _tk.frames[_tkFi], eff = tkPauze(f), fmt = (ms) => String(Math.round(ms / 100) / 10).replace('.', ',');
  b.textContent = '⏸ ' + (f.pauze != null ? fmt(f.pauze) + ' s' : (eff ? 'auto ' + fmt(eff) + ' s' : 'geen'));
}

function tkPauzeKies() {
  const o = [null, 3000, 5000, 8000, 12000], f = _tk.frames[_tkFi];
  tkPush();
  const i = o.indexOf(f.pauze == null ? null : f.pauze), n = o[(i + 1) % o.length];
  if (n == null) delete f.pauze; else f.pauze = n;
  tkPauzeLabel();
}

try { tacInitSelects(); bibToon(); } catch (e) {}

// ---- Selectie, zones en accent (tactiek) ----
let _tkMulti = [], _zoneKleur = 'geel';
const TK_ZMAAT = { cirkel: [100, 100], ovaal: [150, 90], rechthoek: [130, 80] };

function tkSegment(t, ms) {
  const n = t.frames.length;
  if (ms < TK_HS) return { i: 0, f: 0 };
  ms -= TK_HS;
  for (let i = 0; i < n - 1; i++) {
    const p = tkPauze(t.frames[i]);
    if (ms < p) return { i: i, f: 0 };
    ms -= p;
    const d = t.frames[i].duur || 1200;
    if (ms < d) return { i: i, f: tkEase(ms / d) };
    ms -= d;
  }
  return { i: n - 1, f: 0 };
}

function tkZonesStat(t, fi, edit) {
  const zs = (t.frames[fi] && t.frames[fi].zones) || {};
  return Object.keys(zs).map(id => ({ id: id, x: zs[id].x, y: zs[id].y, w: zs[id].w, h: zs[id].h, o: 1 }));
}

function tkZonesOp(t, ms) {
  const s = tkSegment(t, ms), a = t.frames[s.i].zones || {};
  const b = (s.f > 0 && s.i + 1 < t.frames.length) ? (t.frames[s.i + 1].zones || {}) : a;
  const f = s.f, ids = {}, out = [];
  Object.keys(a).forEach(id => { ids[id] = 1; });
  Object.keys(b).forEach(id => { ids[id] = 1; });
  Object.keys(ids).forEach(id => {
    const za = a[id], zb = b[id];
    let z, o = 1;
    if (za && zb) z = { x: za.x + (zb.x - za.x) * f, y: za.y + (zb.y - za.y) * f, w: za.w + (zb.w - za.w) * f, h: za.h + (zb.h - za.h) * f };
    else if (za) { z = za; o = 1 - f; }
    else { z = zb; o = f; }
    if (o <= 0.001) return;
    out.push({ id: id, x: z.x, y: z.y, w: z.w, h: z.h, o: o });
  });
  return out;
}

function tkZonesSvg(t, lijst) {
  const r1 = (n) => Math.round(n * 10) / 10;
  return lijst.map(z => {
    const e = (t.elementen || []).find(x => x.id === z.id);
    if (!e) return '';
    const k = TK_KLEUREN[e.kleur] || '#FFD400';
    const st = z.ghost ? 'fill="none" stroke="' + k + '" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="5 4"'
      : 'fill="' + k + '" fill-opacity="' + (0.35 * z.o).toFixed(3) + '" stroke="' + k + '" stroke-opacity="' + (0.9 * z.o).toFixed(3) + '" stroke-width="2.5"';
    let s;
    if (e.vorm === 'rechthoek') s = '<rect x="' + r1(z.x - z.w / 2) + '" y="' + r1(z.y - z.h / 2) + '" width="' + r1(z.w) + '" height="' + r1(z.h) + '" rx="4" ' + st + '/>';
    else if (e.vorm === 'cirkel') s = '<circle cx="' + r1(z.x) + '" cy="' + r1(z.y) + '" r="' + r1(Math.max(z.w, z.h) / 2) + '" ' + st + '/>';
    else s = '<ellipse cx="' + r1(z.x) + '" cy="' + r1(z.y) + '" rx="' + r1(z.w / 2) + '" ry="' + r1(z.h / 2) + '" ' + st + '/>';
    return '<g class="tk-zone" data-id="' + z.id + '">' + s + '</g>';
  }).join('');
}

function tkMultiRing() {
  _tkMulti = _tkMulti.filter(id => _tk.elementen.some(e => e.id === id));
  document.querySelectorAll('#tk-svg .tk-mring').forEach(r => r.remove());
  _tkMulti.forEach(id => {
    const g = document.querySelector('#tk-svg .tk-el[data-id="' + id + '"]');
    if (g) g.appendChild(tkMk('circle', { class: 'tk-mring', r: 15, fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '3 3', 'pointer-events': 'none' }));
  });
  const info = document.getElementById('tk-selinfo');
  if (info) info.textContent = _tkMulti.length ? _tkMulti.length + ' geselecteerd' : 'Tik op spelers of sleep een kader.';
  if (_tkMulti.length) document.getElementById('tk-del').disabled = false;
}

function tkWisIds(ids) {
  _tk.elementen = _tk.elementen.filter(e => ids.indexOf(e.id) < 0);
  _tk.frames.forEach(f => {
    ids.forEach(id => { delete f.pos[id]; if (f.zones) delete f.zones[id]; if (f.paden) delete f.paden[id]; });
    f.vast = f.vast || {};
    Object.keys(f.vast).forEach(b => { if (ids.indexOf(b) >= 0 || ids.indexOf(f.vast[b]) >= 0) delete f.vast[b]; });
    if (f.accent) f.accent = f.accent.filter(x => ids.indexOf(x) < 0);
  });
}

function tkSelWis() { _tkMulti = []; tkMultiRing(); }

function tkSelTeam(k) {
  const f = _tk.frames[_tkFi];
  _tkMulti = _tk.elementen.filter(e => e.type === 'speler' && e.kleur === k && f.pos[e.id]).map(e => e.id);
  tkMultiRing();
}

function tkSelVerwijder() {
  if (!_tkMulti.length) return;
  tkPush();
  tkWisIds(_tkMulti.slice());
  _tkMulti = [];
  tkRender();
}

function tkSelKopie() {
  if (!_tkMulti.length) return;
  tkPush();
  const f = _tk.frames[_tkFi], d = tkDim(_tk.veld), nieuw = [];
  _tkMulti.forEach(id => {
    const e = _tk.elementen.find(x => x.id === id), p = f.pos[id];
    if (!e || !p) return;
    const ne = JSON.parse(JSON.stringify(e));
    ne.id = 'e' + Date.now().toString(36) + Math.floor(Math.random() * 10000) + '-' + nieuw.length;
    if (ne.type === 'speler') {
      const bezet = {};
      _tk.elementen.forEach(x => { if (x.type === 'speler' && x.kleur === ne.kleur) bezet[x.nr] = true; });
      let n = 1; while (bezet[n]) n++;
      ne.nr = n;
    }
    _tk.elementen.push(ne);
    const np = { x: Math.min(d.w - 8, p.x + 26), y: Math.min(d.h - 8, p.y + 26) };
    _tk.frames.forEach(fr => { fr.pos[ne.id] = { x: np.x, y: np.y }; });
    nieuw.push(ne.id);
  });
  _tkMulti = nieuw;
  tkRender();
}

function tkAccent() {
  const ids = _tkMulti.length ? _tkMulti.slice() : (_tkSel ? [_tkSel] : []);
  const els = ids.filter(id => { const e = _tk.elementen.find(x => x.id === id); return e && e.type !== 'zone'; });
  if (!els.length) { delenToast('Selecteer eerst een of meer spelers.'); return; }
  tkPush();
  const f = _tk.frames[_tkFi];
  f.accent = f.accent || [];
  if (els.every(id => f.accent.indexOf(id) >= 0)) f.accent = f.accent.filter(id => els.indexOf(id) < 0);
  else els.forEach(id => { if (f.accent.indexOf(id) < 0) f.accent.push(id); });
  tkRender();
}

function tkZoneKleur(k) {
  _zoneKleur = k;
  document.querySelectorAll('.tk-zk').forEach(b => b.classList.toggle('active', b.dataset.zk === k));
  const e = _tkSel && _tk.elementen.find(x => x.id === _tkSel);
  if (e && e.type === 'zone') { tkPush(); e.kleur = k; tkRender(); }
}

function tkZoneVolgend() {
  const e = _tkSel && _tk.elementen.find(x => x.id === _tkSel);
  if (!e || e.type !== 'zone') { delenToast('Selecteer eerst een zone.'); return; }
  if (_tkFi >= _tk.frames.length - 1) { delenToast('Dit is het laatste frame. Maak eerst een nieuw frame.'); return; }
  const z = _tk.frames[_tkFi].zones[e.id];
  if (!z) return;
  tkPush();
  const nf = _tk.frames[_tkFi + 1];
  nf.zones = nf.zones || {};
  nf.zones[e.id] = JSON.parse(JSON.stringify(z));
  delenToast('Zone staat nu ook in het volgende frame.');
  tkRender();
}

function tkZoneMaak(vorm, x, y, w, h) {
  const id = 'z' + Date.now().toString(36) + Math.floor(Math.random() * 10000);
  _tk.elementen.push({ id: id, type: 'zone', vorm: vorm, kleur: _zoneKleur });
  const f = _tk.frames[_tkFi];
  f.zones = f.zones || {};
  f.zones[id] = { x: x, y: y, w: w, h: h };
  _tkSel = id;
  tkRender();
}

function tkZonePreview(dr) {
  const x0 = Math.min(dr.x0, dr.x1), y0 = Math.min(dr.y0, dr.y1), w = Math.abs(dr.x1 - dr.x0), h = Math.abs(dr.y1 - dr.y0);
  const a = (k, v) => dr.pv.setAttribute(k, v);
  if (dr.vorm === 'rechthoek') { a('x', x0); a('y', y0); a('width', w); a('height', h); }
  else {
    const rx = dr.vorm === 'cirkel' ? Math.max(w, h) / 2 : w / 2, ry = dr.vorm === 'cirkel' ? rx : h / 2;
    a('cx', x0 + w / 2); a('cy', y0 + h / 2); a('rx', rx); a('ry', ry);
  }
}

function tkZoneRedraw() {
  const g = document.querySelector('#tk-svg .tk-zones');
  if (g) g.innerHTML = tkZonesSvg(_tk, tkZonesStat(_tk, _tkFi, true));
  tkSetSel(_tkSel);
}

// ---- Presentatiemodus en delen (tactiek) ----
function tkFrameStart(t, i) {
  if (i <= 0) return 0;
  let s = TK_HS;
  for (let k = 0; k < i; k++) s += tkPauze(t.frames[k]) + (t.frames[k].duur || 1200);
  return s;
}

function tacPresenteer(si) {
  const a = tacHuidig();
  if (!a || document.getElementById('tk-full')) return;
  const sits = (a.situaties || []).map((s, i) => ({ s: s, i: i })).filter(x => tkHeeft({ varianten: x.s.scenarios || [] }));
  if (!sits.length) { delenToast('Teken eerst een situatie om te presenteren.'); return; }
  let cur = Math.max(0, sits.findIndex(x => x.i === si));
  const ov = document.createElement('div');
  ov.id = 'tk-full'; ov.className = 'tk-pres';
  ov.innerHTML = '<div class="tk-full-top tk-pres-top"><div class="tk-pres-titel"></div><button type="button" class="tk-btn" id="tk-pres-fs" title="Volledig scherm van de browser">⛶</button><button type="button" class="tk-btn" id="tk-full-x">✕ Sluiten</button></div><div class="tk-chips tk-sitchips"></div><div class="tk-pres-host"></div>';
  document.body.appendChild(ov);
  history.pushState({ screen: 'tkfull' }, '', '');
  const titel = ov.querySelector('.tk-pres-titel'), chips = ov.querySelector('.tk-sitchips'), host = ov.querySelector('.tk-pres-host');
  const toon = (k) => {
    cur = k;
    const x = sits[k], t = tkNorm({ varianten: x.s.scenarios });
    t.titel = a.naam + ': ' + x.s.naam; t.tac = true;
    titel.textContent = a.naam + ': ' + x.s.naam;
    chips.querySelectorAll('.tk-chip').forEach((b, i) => b.classList.toggle('active', i === k));
    host.innerHTML = '<div class="tk-wrap tk-fullwrap" data-act="1"><div class="tk-chips"></div><div class="tk-stage"></div><div class="tk-frametxt"></div><div class="tk-vtxt"></div></div>';
    tkBouwViewer(host.firstChild, t, { full: true, pres: true, vi: 0 });
  };
  if (sits.length > 1) {
    sits.forEach((x, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tk-chip'; b.textContent = x.s.naam;
      b.onclick = () => toon(k);
      chips.appendChild(b);
    });
  } else chips.style.display = 'none';
  ov.querySelector('#tk-full-x').onclick = () => tkFullDicht(true);
  const fs = ov.querySelector('#tk-pres-fs');
  if (document.documentElement.requestFullscreen) {
    fs.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  } else fs.style.display = 'none';
  const onKey = (ev) => {
    if (ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    const doe = (naam) => {
      ev.preventDefault();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      const b = ov.querySelector('[data-k="' + naam + '"]');
      if (b && b.style.display !== 'none') b.click();
    };
    const k = ev.key;
    if (k === 'ArrowRight' || k === 'PageDown') doe('volgend');
    else if (k === 'ArrowLeft' || k === 'PageUp') doe('vorig');
    else if (k === ' ' || k === 'Spacebar') doe('pauze');
    else if (k === 'r' || k === 'R') doe('opnieuw');
    else if (k === 'ArrowDown' && sits.length > 1) { ev.preventDefault(); toon((cur + 1) % sits.length); }
    else if (k === 'ArrowUp' && sits.length > 1) { ev.preventDefault(); toon((cur - 1 + sits.length) % sits.length); }
    else if (k === 'Escape') { ev.preventDefault(); tkFullDicht(true); }
  };
  document.addEventListener('keydown', onKey);
  ov._cleanup = () => {
    document.removeEventListener('keydown', onKey);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  };
  toon(cur);
}

function deelTactiek(si) {
  const a = tacHuidig();
  if (!a || !a.id) return;
  delenDoe(delenUrl('a', a.id, si), a.naam || 'Tactiek');
}

function delenToonTactiek(inh, weg) {
  if (!window._ldA) return;
  const a = tactieken.find(x => x.id === _delen.id);
  if (!a) return weg('Deze analyse bestaat niet meer.');
  const sits = (a.situaties || []).map((s, i) => ({ s: s, i: i })).filter(x => _delen.idx === null || x.i === _delen.idx);
  if (!sits.length) return weg('Deze situatie bestaat niet meer.');
  _delen.getoond = true;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-delen'));
  document.title = a.naam + " | Candia '66";
  inh.innerHTML = '<h2 style="font-size:20px;margin-bottom:4px;">' + tkEsc(a.naam) + '</h2><div class="delen-meta" style="margin-bottom:8px;">' + tkEsc(a.cat || '') + '</div>' +
    (a.desc ? '<div class="delen-desc" style="margin-bottom:12px;">' + tkEsc(a.desc) + '</div>' : '') +
    sits.map(x => '<div class="delen-oef"><h3>' + tkEsc(x.s.naam) + '</h3>' + (x.s.desc ? '<div class="delen-desc">' + tkEsc(x.s.desc) + '</div>' : '') +
      (tkHeeft({ varianten: x.s.scenarios || [] }) ? tkWrapHtml({ varianten: x.s.scenarios }, '', a.naam + ': ' + x.s.naam, true) : '<div class="tk-hint">Nog niets getekend.</div>') + '</div>').join('');
}

let _tkNudgeK = '', _tkNudgeT = 0;

function tkNudge(dx, dy) {
  const d = tkDim(_tk.veld), f = _tk.frames[_tkFi];
  const ids = _tkMulti.length ? _tkMulti.slice() : (_tkSel ? [_tkSel] : []);
  if (!ids.length) return false;
  const sleutel = ids.join(',') + '|' + _tkFi, nu = Date.now();
  if (sleutel !== _tkNudgeK || nu - _tkNudgeT > 800) tkPush();
  _tkNudgeK = sleutel; _tkNudgeT = nu;
  const bew = ids.slice();
  Object.keys(f.vast || {}).forEach(b => { if (ids.indexOf(f.vast[b]) >= 0 && bew.indexOf(b) < 0) bew.push(b); });
  const posIds = [];
  bew.forEach(id => {
    const el = _tk.elementen.find(x => x.id === id);
    if (el && el.type === 'zone') {
      const z = f.zones && f.zones[id];
      if (z) { z.x = Math.max(0, Math.min(d.w, z.x + dx)); z.y = Math.max(0, Math.min(d.h, z.y + dy)); }
    } else if (el && el.type === 'vlak') {
      if (f.pos[id]) f.pos[id] = tkClamp(el, { x: f.pos[id].x + dx, y: f.pos[id].y + dy });
    } else if (el) {
      if (f.pos[id]) posIds.push(id);
    } else {
      const l = (f.lijnen || []).find(x => x.id === id), t = (f.teksten || []).find(x => x.id === id);
      if (l) {
        const al = [l.van, l.naar].concat(l.punten || []);
        const mnx = Math.min.apply(null, al.map(q => q.x)), mxx = Math.max.apply(null, al.map(q => q.x)), mny = Math.min.apply(null, al.map(q => q.y)), mxy = Math.max.apply(null, al.map(q => q.y));
        const lx = Math.max(-mnx, Math.min(d.w - mxx, dx)), ly = Math.max(-mny, Math.min(d.h - mxy, dy));
        l.van = { x: l.van.x + lx, y: l.van.y + ly }; l.naar = { x: l.naar.x + lx, y: l.naar.y + ly };
        if (l.punten) l.punten = l.punten.map(q => ({ x: q.x + lx, y: q.y + ly }));
      } else if (t) {
        t.x = Math.max(10, Math.min(d.w - 10, t.x + dx)); t.y = Math.max(8, Math.min(d.h - 8, t.y + dy));
      }
    }
  });
  if (posIds.length) {
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    posIds.forEach(id => { const q = f.pos[id]; mnx = Math.min(mnx, q.x); mxx = Math.max(mxx, q.x); mny = Math.min(mny, q.y); mxy = Math.max(mxy, q.y); });
    const gx = Math.max(8 - mnx, Math.min(d.w - 8 - mxx, dx)), gy = Math.max(8 - mny, Math.min(d.h - 8 - mxy, dy));
    posIds.forEach(id => { f.pos[id] = { x: f.pos[id].x + gx, y: f.pos[id].y + gy }; });
  }
  tkRender();
  return true;
}

document.addEventListener('keydown', function (ev) {
  const sc = document.getElementById('screen-tekening');
  if (!sc || !sc.classList.contains('active') || !_tk) return;
  if (document.getElementById('tk-full') || document.getElementById('tk-exp') || document.getElementById('tk-start')) return;
  const el = ev.target;
  if (el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)) return;
  const k = ev.key;
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && (k === 'z' || k === 'Z')) {
    ev.preventDefault();
    tkUndo();
    return;
  }
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (k === 'Delete' || k === 'Backspace') {
    if (!(_tkSel || _tkMulti.length)) return;
    ev.preventDefault();
    tkVerwijder();
    return;
  }
  const stap = ev.shiftKey ? 10 : 2;
  const richt = { ArrowLeft: [-stap, 0], ArrowRight: [stap, 0], ArrowUp: [0, -stap], ArrowDown: [0, stap] }[k];
  if (richt && !_tkPlay && (_tkSel || _tkMulti.length)) {
    ev.preventDefault();
    tkNudge(richt[0], richt[1]);
  }
});

