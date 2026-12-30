// editor.js: Tekeneditor: toetsen, varianten, bewegingslijnen, aanraken en slepen
function tkVarBalk() {
  const bar = document.getElementById('tk-var'), tac = _tkModus === 'tac';
  bar.innerHTML = '';
  _tkAll.varianten.forEach((v, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tk-chip' + (i === _tkVi ? ' active' : ''); b.textContent = v.naam;
    b.onclick = () => tkVariantKies(i);
    bar.appendChild(b);
  });
  const knoppen = [[tac ? '+ Scenario' : '+ Variant', tkVariantNieuw, tac ? 'Nieuw scenario vanaf de beginstand van dit scenario' : 'Nieuwe variant vanaf de beginstand van deze'],
    ['⧉', tkVariantKopie, tac ? 'Kopie van dit scenario met alle frames' : 'Kopie van deze variant met frames en pijlen'],
    ['✎', tkVariantNaam, 'Naam en toelichting aanpassen']];
  knoppen.push(['⬇', tkExpEditor, 'Opslaan als GIF of video']);
  knoppen.push(['🗑', tkVariantWis, tac ? 'Dit scenario verwijderen' : 'Deze variant verwijderen']);
  knoppen.forEach(a => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tk-btn'; b.textContent = a[0]; b.title = a[2]; b.onclick = a[1];
    bar.appendChild(b);
  });
}

function tkVariantKies(i) {
  if (i === _tkVi) return;
  _tkVi = i; _tk = _tkAll.varianten[i];
  _tkFi = 0; _tkSel = null; _tkMulti = []; _tkUndo = []; _tkDrag = null;
  tkVarBalk(); tkRender();
}

function tkVariantNieuw() {
  const f0 = JSON.parse(JSON.stringify(_tk.frames[0]));
  f0.lijnen = []; f0.teksten = []; f0.uitleg = ''; f0.paden = {}; delete f0.pauze;
  _tkAll.varianten.push({ naam: (_tkModus === 'tac' ? 'Scenario ' : 'Variant ') + (_tkAll.varianten.length + 1), tekst: '', veld: _tk.veld, elementen: JSON.parse(JSON.stringify(_tk.elementen)), frames: [f0] });
  tkVariantKies(_tkAll.varianten.length - 1);
}

function tkVariantKopie() {
  const v = JSON.parse(JSON.stringify(_tk));
  v.naam = _tk.naam + ' (kopie)';
  _tkAll.varianten.splice(_tkVi + 1, 0, v);
  tkVariantKies(_tkVi + 1);
}

function tkVariantNaam() {
  const n = prompt(_tkModus === 'tac' ? 'Naam van dit scenario (bijvoorbeeld: Gewenste reactie)' : 'Naam van deze variant', _tk.naam);
  if (n === null) return;
  _tk.naam = n.trim() || _tk.naam;
  const t = prompt(_tkModus === 'tac' ? 'Korte toelichting op dit scenario (mag leeg)' : 'Korte uitleg voor de spelers (mag leeg)', _tk.tekst || '');
  if (t !== null) _tk.tekst = t.trim();
  tkVarBalk();
}

function tkVariantWis() {
  if (_tkAll.varianten.length < 2) { alert(_tkModus === 'tac' ? 'Een situatie heeft minimaal een scenario.' : 'Een tekening heeft minimaal een variant.'); return; }
  if (!confirm((_tkModus === 'tac' ? 'Scenario "' : 'Variant "') + _tk.naam + '" verwijderen?')) return;
  _tkAll.varianten.splice(_tkVi, 1);
  _tkVi = Math.min(_tkVi, _tkAll.varianten.length - 1);
  _tk = _tkAll.varianten[_tkVi];
  _tkFi = 0; _tkSel = null; _tkMulti = []; _tkUndo = []; _tkDrag = null;
  tkVarBalk(); tkRender();
}

function tkTop(el) {
  let y = 0;
  while (el) { y += el.offsetTop; el = el.offsetParent; }
  return y;
}

function tkPas(w) {
  const sv = w.querySelector('svg');
  if (!sv || w.offsetParent === null) return;
  if (w.closest('#screen-oefening-edit')) { sv.style.maxHeight = Math.round(window.innerHeight * 0.45) + 'px'; return; }
  const tx = w.querySelector('.tk-vtxt'), bar = w.querySelector('.tk-anim-bar'), ftx = w.querySelector('.tk-frametxt');
  const rest = ((bar && bar.style.display !== 'none') ? bar.offsetHeight + 12 : 0) + ((tx && tx.style.display !== 'none') ? tx.offsetHeight + 8 : 0) + ((ftx && ftx.style.display !== 'none') ? ftx.offsetHeight + 8 : 0) + 20;
  sv.style.maxHeight = Math.max(220, Math.floor(window.innerHeight - tkTop(w.querySelector('.tk-stage')) - rest)) + 'px';
}
window.addEventListener('resize', () => { document.querySelectorAll('.tk-wrap').forEach(x => { if (x._refit) x._refit(); }); });

const _tkPadCache = new WeakMap();

function tkLijnPad(l) {
  const pts = [l.van].concat(l.punten || [], [l.naar]);
  if (pts.length === 2 || l.hoek) return pts.map(q => ({ x: q.x, y: q.y }));
  const out = [{ x: pts[0].x, y: pts[0].y }];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    for (let k = 1; k <= 14; k++) {
      const t = k / 14, u = 1 - t;
      out.push({ x: u * u * u * p1.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p2.x, y: u * u * u * p1.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p2.y });
    }
  }
  return out;
}

function tkLijnMid(l) {
  const pts = [l.van].concat(l.punten || [], [l.naar]), out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i], p2 = pts[i + 1];
    if (l.hoek || pts.length === 2) { out.push({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, k: i }); continue; }
    const p0 = pts[Math.max(0, i - 1)], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    out.push({ x: 0.125 * p1.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * p2.x, y: 0.125 * p1.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * p2.y, k: i });
  }
  return out;
}

function tkPadMaak(l) {
  const pts = tkLijnPad(l), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  return { pts: pts, cum: cum, len: cum[cum.length - 1] || 1 };
}

function tkPadOp(pad, s) {
  const c = pad.cum;
  s = Math.max(0, Math.min(pad.len, s));
  let i = 1;
  while (i < c.length - 1 && c[i] < s) i++;
  const a = pad.pts[i - 1], b = pad.pts[i], seg = (c[i] - c[i - 1]) || 1, u = (s - c[i - 1]) / seg;
  const tx = (b.x - a.x) / seg, ty = (b.y - a.y) / seg;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, nx: -ty, ny: tx };
}

function tkPolyD(pad, Lb, stap, offFn, eindOff) {
  const P = (s, off) => { const q = tkPadOp(pad, s); return (q.x + q.nx * off).toFixed(1) + ',' + (q.y + q.ny * off).toFixed(1); };
  let d = 'M' + P(0, offFn(0));
  for (let s = stap; s < Lb; s += stap) d += ' L' + P(s, offFn(s));
  return d + ' L' + P(Lb, eindOff);
}

function tkPadLijn(t, fi, id) {
  if (fi < 1) return null;
  const a = t.frames[fi - 1], b = t.frames[fi];
  const el = (t.elementen || []).find(x => x.id === id);
  if (!el || el.type === 'zone' || el.type === 'vlak' || !a.pos[id] || !b.pos[id]) return null;
  const pa = a.pos[id], pb = b.pos[id];
  if (Math.hypot(pb.x - pa.x, pb.y - pa.y) < 6) return null;
  const va = a.vast || {}, vb = b.vast || {};
  if (el.type === 'bal' && va[id] && va[id] === vb[id]) return null;
  const pd = (b.paden || {})[id] || {};
  const std = el.type === 'bal' ? 'pas' : (Object.keys(vb).some(bid => vb[bid] === id && va[bid] === id) ? 'dribbel' : 'loop');
  return { id: id, type: pd.type || std, std: std, van: { x: pa.x, y: pa.y }, naar: { x: pb.x, y: pb.y }, punten: pd.punten, hoek: pd.hoek };
}

function tkPadSeg(t, i) {
  let m = _tkPadCache.get(t);
  if (!m) { m = {}; _tkPadCache.set(t, m); }
  if (m[i]) return m[i];
  const b = t.frames[i + 1], res = {};
  if (b) Object.keys(b.paden || {}).forEach(id => {
    const pd = b.paden[id];
    if (!pd.punten || !pd.punten.length) return;
    const l = tkPadLijn(t, i + 1, id);
    if (l) res[id] = { pad: tkPadMaak(l), o0: { x: 0, y: 0 }, o1: { x: 0, y: 0 } };
  });
  m[i] = res;
  return res;
}

function tkLijnGeo(l) {
  const pad = tkPadMaak(l), L = pad.len, hl = Math.min(11, L * 0.6), hw = 5, Lb = L - hl;
  const B = tkPadOp(pad, Lb), E = pad.pts[pad.pts.length - 1];
  let ux = E.x - B.x, uy = E.y - B.y;
  const ul = Math.hypot(ux, uy) || 1;
  ux /= ul; uy /= ul;
  const nx = -uy, ny = ux, f1 = (n) => n.toFixed(1);
  const head = f1(E.x) + ',' + f1(E.y) + ' ' + f1(B.x + nx * hw) + ',' + f1(B.y + ny * hw) + ' ' + f1(B.x - nx * hw) + ',' + f1(B.y - ny * hw);
  const recht = pad.pts.length === 2;
  let d1, d2 = '';
  if (l.type === 'dribbel') d1 = tkPolyD(pad, Lb, 2, s => 3.5 * Math.sin(s / 14 * 2 * Math.PI), 0);
  else if (l.type === 'schot') { d1 = tkPolyD(pad, Lb, recht ? Lb : 3, () => -2, -2); d2 = tkPolyD(pad, Lb, recht ? Lb : 3, () => 2, 2); }
  else d1 = tkPolyD(pad, Lb, recht ? Lb : 4, () => 0, 0);
  return { d1: d1, d2: d2, head: head, hit: 'M' + pad.pts.map(q => f1(q.x) + ',' + f1(q.y)).join(' L') };
}

function tkPadenSvg(t, fi) {
  if (!(fi >= 1)) return '';
  let s = '';
  Object.keys(t.frames[fi].pos || {}).forEach(id => {
    const l = tkPadLijn(t, fi, id);
    if (l) s += tkLijnSvg(l, '#FFE27A', 'tk-pad');
  });
  return s;
}

function tkPadKnoppen(aan) {
  const k = document.getElementById('tk-padknoppen'), h = document.getElementById('tk-hint0');
  if (k) k.style.display = aan ? 'inline-flex' : 'none';
  if (h) h.style.display = aan ? 'none' : '';
}

function tkPadHandvatten(id) {
  const g = document.querySelector('#tk-svg .tk-pad[data-id="' + id + '"]'), l = tkPadLijn(_tk, _tkFi, id);
  tkPadKnoppen(!!(g && l));
  if (!g || !l) return;
  tkLijnMid(l).forEach(m => {
    g.appendChild(tkMk('circle', { class: 'tk-ring', cx: m.x, cy: m.y, r: 6.5, fill: '#fff', 'fill-opacity': 0.9, stroke: '#333', 'stroke-width': 1.5, 'pointer-events': 'none' }));
    g.appendChild(tkMk('circle', { class: 'tk-ring tk-lm', 'data-k': m.k, cx: m.x, cy: m.y, r: 15, fill: 'transparent' }));
  });
  (l.punten || []).forEach((q, k) => {
    g.appendChild(tkMk('circle', { class: 'tk-ring', cx: q.x, cy: q.y, r: 8, fill: '#FFD400', stroke: '#333', 'stroke-width': 1.5, 'pointer-events': 'none' }));
    g.appendChild(tkMk('circle', { class: 'tk-ring tk-lpt', 'data-k': k, cx: q.x, cy: q.y, r: 15, fill: 'transparent' }));
  });
}

function tkPadenVerf() {
  const g = document.querySelector('#tk-svg .tk-paden');
  if (!g) return;
  g.innerHTML = tkPadenSvg(_tk, _tkFi);
  if (_tkSel) tkSetSel(_tkSel);
}

function tkPadOpruim(id) {
  const f = _tk.frames[_tkFi], pd = f.paden && f.paden[id];
  if (pd && !pd.punten && !pd.hoek && !pd.type) delete f.paden[id];
}

function tkKrommeSel() {
  const l = _tkSel && tkLn().find(x => x.id === _tkSel);
  if (l) return { k: l, pad: false };
  const el = _tkSel && _tk.elementen.find(x => x.id === _tkSel);
  if (el && tkPadLijn(_tk, _tkFi, el.id)) {
    const f = _tk.frames[_tkFi];
    f.paden = f.paden || {};
    f.paden[el.id] = f.paden[el.id] || {};
    return { k: f.paden[el.id], pad: true, id: el.id };
  }
  return null;
}

function tkKrommeUpdate(dr) {
  if (dr.pad) tkPadenVerf();
  else { tkLijnUpdate(dr.l); tkSetSel(dr.l.id); }
}

function tkPadSoort() {
  const el = _tkSel && _tk.elementen.find(x => x.id === _tkSel), l = el && tkPadLijn(_tk, _tkFi, el.id);
  if (!l) { delenToast('Selecteer eerst een speler of bal met een beweginglijn.'); return; }
  tkPush();
  const f = _tk.frames[_tkFi];
  f.paden = f.paden || {};
  const pd = (f.paden[el.id] = f.paden[el.id] || {}), nieuw = { loop: 'dribbel', dribbel: 'loop', pas: 'schot', schot: 'pas' }[l.type];
  if (nieuw === l.std) delete pd.type; else pd.type = nieuw;
  tkPadOpruim(el.id);
  tkRender();
}

function tkLijnHoek() {
  const s = tkKrommeSel();
  if (!s) { delenToast('Selecteer eerst een lijn, of een speler met een beweginglijn.'); return; }
  tkPush();
  if (s.k.hoek) delete s.k.hoek; else s.k.hoek = true;
  if (s.pad) tkPadOpruim(s.id);
  tkRender();
}

function tkLijnRecht() {
  const s = tkKrommeSel();
  if (!s) { delenToast('Selecteer eerst een lijn, of een speler met een beweginglijn.'); return; }
  if (!s.k.punten || !s.k.punten.length) { if (s.pad) tkPadOpruim(s.id); return; }
  tkPush();
  delete s.k.punten;
  if (s.pad) tkPadOpruim(s.id);
  tkRender();
}

function tkLijnSvg(l, kl, cls) {
  const g = tkLijnGeo(l), k = kl || '#fff';
  const st = 'fill="none" stroke="' + k + '" stroke-width="' + (l.type === 'schot' ? 1.6 : 2) + '" stroke-linejoin="round"' + (l.type === 'loop' ? ' stroke-dasharray="6 5"' : '');
  return '<g class="' + (cls || 'tk-lijn') + '" data-id="' + l.id + '"><path class="tk-lhit" d="' + g.hit + '" fill="none" stroke="transparent" stroke-width="18"/><path class="tk-l1" d="' + g.d1 + '" ' + st + '/><path class="tk-l2" d="' + g.d2 + '" ' + st + '/><polygon class="tk-lp" points="' + g.head + '" fill="' + k + '"/></g>';
}

function tkLijnUpdate(l) {
  const g = document.querySelector('#tk-svg .tk-lijn[data-id="' + l.id + '"]');
  if (!g) return;
  const ge = tkLijnGeo(l);
  g.querySelector('.tk-lhit').setAttribute('d', ge.hit);
  g.querySelector('.tk-l1').setAttribute('d', ge.d1);
  g.querySelector('.tk-l2').setAttribute('d', ge.d2);
  g.querySelector('.tk-lp').setAttribute('points', ge.head);
}

function tkInitIconen() {
  document.querySelectorAll('.tk-ic').forEach(s => {
    s.innerHTML = '<svg width="46" height="16" viewBox="0 0 46 16">' + tkLijnSvg({ id: 'ic', type: s.dataset.ic, van: { x: 3, y: 8 }, naar: { x: 43, y: 8 } }, 'currentColor') + '</svg>';
  });
}

function tkHitR(el) {
  return (el.type === 'doel' ? 14 : ((el.type === 'speler' || el.type === 'trainer' || el.type === 'bal') ? 13 : 16)) * (el.s || 1);
}

function tkElSvg(el, p, acc) {
  const k = TK_KLEUREN[el.kleur] || '#fff';
  const r = el.rot || 0, sc = el.s || 1;
  let f = '';
  if (el.type === 'vlak') {
    return '<g class="tk-el" data-id="' + el.id + '" transform="translate(' + p.x + ',' + p.y + ')"><rect class="tk-vlak" width="' + el.w + '" height="' + el.h + '" fill="' + k + '" fill-opacity="0.35" stroke="' + k + '" stroke-opacity="0.9" stroke-width="2"/></g>';
  }
  if (el.type === 'speler' || el.type === 'trainer') {
    f = '<circle r="10" fill="' + k + '" stroke="#fff" stroke-width="1.5"/>';
    const tx = el.type === 'trainer' ? 'T' : el.nr;
    if (tx) f += '<text transform="rotate(' + (-r) + ') translate(0,4)" text-anchor="middle" font-size="' + (String(tx).length > 1 ? 9 : 11) + '" font-weight="700" fill="#fff"' + (el.type === 'trainer' ? '' : ' stroke="#000" stroke-width="0.4"') + ' font-family="sans-serif" pointer-events="none">' + tx + '</text>';
    f = '<g transform="scale(0.8)">' + f + '</g>';
  } else if (el.type === 'pion') f = '<polygon points="0,-7 6,5 -6,5" fill="' + k + '" stroke="#fff" stroke-width="1"/>';
  else if (el.type === 'pop') f = '<ellipse cy="9" rx="7" ry="2" fill="#000" fill-opacity="0.25"/><path d="M-5 9 L-6 -3 Q-6 -6 0 -6 Q6 -6 6 -3 L5 9 Z" fill="' + k + '" stroke="#333" stroke-width="1"/><circle cy="-10" r="3.6" fill="' + k + '" stroke="#333" stroke-width="1"/>';
  else if (el.type === 'bal') f = '<g transform="scale(0.8)"><circle r="6.5" fill="#fff" stroke="#111" stroke-width="1.2"/><polygon points="0,-2.7 2.6,-0.8 1.6,2.2 -1.6,2.2 -2.6,-0.8" fill="#111"/><path d="M0 -2.7 L0 -6.2 M2.6 -0.8 L6 -1.9 M1.6 2.2 L3.7 5.2 M-1.6 2.2 L-3.7 5.2 M-2.6 -0.8 L-6 -1.9" stroke="#111" stroke-width="1" fill="none"/></g>';
  else if (el.type === 'doel') f = tkGoalSvg();
  const hit = '<circle r="' + tkHitR(el) + '" fill="transparent"/>';
  const accR = (el.type === 'speler' || el.type === 'trainer') ? 12.5 : (el.type === 'bal' ? 10 : 0);
  const accC = accR ? '<circle class="tk-acc" r="' + accR + '" fill="none" stroke="#FFD400" stroke-width="3" display="' + (acc ? 'inline' : 'none') + '" pointer-events="none"/>' : '';
  return '<g class="tk-el" data-id="' + el.id + '" transform="translate(' + p.x + ',' + p.y + ')">' + hit + accC + '<g class="tk-body" transform="rotate(' + r + ') scale(' + sc + ')">' + f + '</g></g>';
}

function tekeningSvg(t, fi, edit) {
  const d = tkDim(t.veld);
  const fr = (t.frames && t.frames[fi || 0]) || { pos: {} };
  const els = (t.elementen || []).filter(e => fr.pos[e.id])
    .sort((a, b) => (TK_VOLGORDE[a.type] || 0) - (TK_VOLGORDE[b.type] || 0));
  const vl = els.filter(e => e.type === 'vlak').map(e => tkElSvg(e, fr.pos[e.id])).join('');
  const rest = els.filter(e => e.type !== 'vlak').map(e => tkElSvg(e, fr.pos[e.id], (fr.accent || []).indexOf(e.id) >= 0)).join('');
  const ln = '<g class="tk-lijnen">' + (fr.lijnen || []).map(l => tkLijnSvg(l)).join('') + '</g>';
  const zg = '<g class="tk-zones">' + tkZonesSvg(t, tkZonesStat(t, fi || 0, edit)) + '</g>';
  const pg = '<g class="tk-paden">' + (edit ? tkPadenSvg(t, fi || 0) : '') + '</g>';
  const tx = '<g class="tk-teksten">' + (fr.teksten || []).map(x => tkTekstSvg(x)).join('') + '</g>';
  return '<svg ' + (edit ? 'id="tk-svg" ' : '') + 'viewBox="0 0 ' + d.w + ' ' + d.h + '" class="tk-svg' + (edit ? ' tk-edit' : '') + '" xmlns="http://www.w3.org/2000/svg">' + tkVeldSvg(t.veld) + vl + zg + pg + ln + rest + tx + '</svg>';
}

function tekeningHtml(o) {
  if (!o || !tkHeeft(o.tekening)) return '';
  return tkWrapHtml(o.tekening, 'margin-bottom:12px;', o.naam);
}

function renderTempTekening() {
  const el = document.getElementById('od-tk-preview');
  if (!el) return;
  el.innerHTML = tempTekening
    ? tkWrapHtml(tempTekening, '', (document.getElementById('od-naam') || {}).value) + '<button type="button" class="btn-secondary tk-rm" onclick="verwijderTempTekening()">Tekening verwijderen</button>'
    : '';
  document.getElementById('od-tk-btn').textContent = tempTekening ? '✏️ Tekening aanpassen' : '✏️ Tekening maken';
}

function verwijderTempTekening() {
  if (!confirm('Tekening verwijderen?')) return;
  tempTekening = null; renderTempTekening();
}

function openTekening() {
  _tkModus = 'oef';
  document.getElementById('screen-tekening').classList.remove('tac');
  _tkAll = tempTekening ? tkNorm(tempTekening) : tkLeeg();
  _tkVi = 0; _tk = _tkAll.varianten[0];
  _tkCat = ''; tkInitIconen();
  _tkTool = ''; _tkSel = null; _tkMulti = []; _tkUndo = []; _tkDrag = null; _tkFi = 0;
  showScreen('tekening');
  tkVarBalk();
  tkRender();
}

function tekeningKlaar() {
  tkPlayReset();
  if (_tkModus === 'tac') return tacKlaar();
  tempTekening = _tkAll.varianten.some(tkVarHeeft) ? _tkAll : null;
  renderTempTekening();
  showScreen('oefening-edit');
}

function tekeningTerug() {
  tkPlayReset();
  if (_tkModus === 'tac') { tacEditorTerug(); return; }
  if (_tkUndo.length && !confirm('Wijzigingen weggooien?')) return;
  showScreen('oefening-edit');
}

function tkFit() {
  const c = document.getElementById('tk-canvas'), svg = document.getElementById('tk-svg');
  if (!c || !svg || !_tk || !c.clientWidth || !c.clientHeight) return;
  const d = tkDim(_tk.veld);
  const s = Math.min(c.clientWidth / d.w, c.clientHeight / d.h);
  const w = Math.floor(d.w * s), h = Math.floor(d.h * s);
  svg.style.width = w + 'px'; svg.style.height = h + 'px';
  svg.style.left = Math.floor((c.clientWidth - w) / 2) + 'px';
  svg.style.top = Math.floor((c.clientHeight - h) / 2) + 'px';
}
window.addEventListener('resize', tkFit);

function tkRender() {
  tkPlayReset();
  document.getElementById('tk-canvas').innerHTML = tekeningSvg(_tk, _tkFi, true);
  document.getElementById('tk-veld').value = _tk.veld;
  document.getElementById('tk-flabel').textContent = (_tkFi + 1) + '/' + _tk.frames.length;
  tkDuurLabel();
  tkPauzeLabel();
  const ui = document.getElementById('tk-uitleg');
  if (ui) { ui.value = _tk.frames[_tkFi].uitleg || ''; ui.style.borderColor = ''; }
  tkMarkeer();
  document.getElementById('tk-undo').disabled = !_tkUndo.length;
  const svg = document.getElementById('tk-svg');
  svg.addEventListener('pointerdown', tkDown);
  svg.addEventListener('pointermove', tkMove);
  svg.addEventListener('pointerup', tkUp);
  svg.addEventListener('pointercancel', tkUp);
  tkFit();
  tkSetSel(_tkSel);
  tkMultiRing();
}

function tkMk(naam, attrs) {
  const n = document.createElementNS(SVGNS, naam);
  Object.keys(attrs).forEach(k => n.setAttribute(k, attrs[k]));
  return n;
}

function tkSetSel(id) {
  _tkSel = id;
  document.querySelectorAll('#tk-svg .tk-ring').forEach(r => r.remove());
  tkPadKnoppen(false);
  const el = id ? _tk.elementen.find(e => e.id === id) : null;
  const ln = (id && !el) ? tkLn().find(l => l.id === id) : null;
  const tt = (id && !el && !ln) ? tkTx().find(x => x.id === id) : null;
  const g = el ? document.querySelector('#tk-svg ' + (el.type === 'zone' ? '.tk-zone' : '.tk-el') + '[data-id="' + id + '"]') : (ln ? document.querySelector('#tk-svg .tk-lijn[data-id="' + id + '"]') : (tt ? document.querySelector('#tk-svg .tk-tekst[data-id="' + id + '"]') : null));
  if (g && el && el.type === 'zone') {
    const z = _tk.frames[_tkFi].zones && _tk.frames[_tkFi].zones[id];
    if (z) {
      g.appendChild(tkMk('rect', { class: 'tk-ring', x: z.x - z.w / 2, y: z.y - z.h / 2, width: z.w, height: z.h, fill: 'none', stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }));
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-zh', cx: z.x + z.w / 2, cy: z.y + z.h / 2, r: 9, fill: '#fff', stroke: '#555', 'stroke-width': 1.5 }));
    }
  } else if (g && tt) {
    const w = tkTekstBreed(tt);
    g.appendChild(tkMk('rect', { class: 'tk-ring', x: -w / 2, y: -12, width: w, height: 24, rx: 6, fill: 'none', stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' }));
  } else if (g && ln) {
    tkLijnMid(ln).forEach(m => {
      g.appendChild(tkMk('circle', { class: 'tk-ring', cx: m.x, cy: m.y, r: 6.5, fill: '#fff', 'fill-opacity': 0.9, stroke: '#333', 'stroke-width': 1.5, 'pointer-events': 'none' }));
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-lm', 'data-k': m.k, cx: m.x, cy: m.y, r: 15, fill: 'transparent' }));
    });
    (ln.punten || []).forEach((q, k) => {
      g.appendChild(tkMk('circle', { class: 'tk-ring', cx: q.x, cy: q.y, r: 8, fill: '#FFD400', stroke: '#333', 'stroke-width': 1.5, 'pointer-events': 'none' }));
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-lpt', 'data-k': k, cx: q.x, cy: q.y, r: 15, fill: 'transparent' }));
    });
    ['van', 'naar'].forEach(k => {
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-lh', 'data-end': k, cx: ln[k].x, cy: ln[k].y, r: 8, fill: '#fff', stroke: '#555', 'stroke-width': 1.5 }));
    });
  } else if (g) {
    const dash = { fill: 'none', stroke: '#fff', 'stroke-width': '1.5', 'stroke-dasharray': '4 3', 'pointer-events': 'none', class: 'tk-ring' };
    if (el.type === 'vlak') {
      g.appendChild(tkMk('rect', Object.assign({ width: el.w, height: el.h }, dash)));
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-handle', cx: el.w, cy: el.h, r: 8, fill: '#fff', stroke: '#555', 'stroke-width': 1.5 }));
    } else {
      const hd = TK_HANDLE[el.type] || TK_HANDLE.speler;
      const r = (el.rot || 0) * Math.PI / 180, sc = el.s || 1, dd = hd.y * sc + 20;
      const hr = { x: dd * Math.sin(r), y: -dd * Math.cos(r) };
      if (el.type !== 'doel') g.appendChild(tkMk('circle', Object.assign({ r: (hd.y + 4) * sc }, dash)));
      if (_tkModus !== 'tac') {
      g.appendChild(tkMk('line', { class: 'tk-ring', x1: 0, y1: 0, x2: hr.x, y2: hr.y, stroke: '#fff', 'stroke-width': 1, 'stroke-dasharray': '3 3', 'pointer-events': 'none' }));
      g.appendChild(tkMk('circle', { class: 'tk-ring tk-hr', cx: hr.x, cy: hr.y, r: 11, fill: '#FFD400', stroke: '#555', 'stroke-width': 1.5 }));
      const tx = tkMk('text', { class: 'tk-ring', x: hr.x, y: hr.y + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#222', 'font-family': 'sans-serif', 'pointer-events': 'none' });
      tx.textContent = '↻'; g.appendChild(tx);
      }
    }
  }
  if (el && el.type !== 'zone' && el.type !== 'vlak') tkPadHandvatten(id);
  document.getElementById('tk-del').disabled = !id;
}

function tkDoelUpdate(el) {
  const g = document.querySelector('#tk-svg .tk-el[data-id="' + el.id + '"]');
  if (g) {
    const r = el.rot || 0, sc = el.s || 1;
    const b = g.querySelector('.tk-body');
    if (b) b.setAttribute('transform', 'rotate(' + r + ') scale(' + sc + ')');
    const t = g.querySelector('text');
    if (t) t.setAttribute('transform', 'rotate(' + (-r) + ') translate(0,4)');
    const h = g.querySelector('circle:not(.tk-ring)');
    if (h) h.setAttribute('r', tkHitR(el));
  }
  tkSetSel(el.id);
}

function tkPt(e) {
  const svg = document.getElementById('tk-svg');
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const d = tkDim(_tk.veld);
  return { x: Math.max(0, Math.min(d.w, Math.round(p.x))), y: Math.max(0, Math.min(d.h, Math.round(p.y))) };
}

function tkClamp(el, p) {
  const d = tkDim(_tk.veld);
  if (el && el.type === 'vlak') return { x: Math.max(0, Math.min(d.w - el.w, p.x)), y: Math.max(0, Math.min(d.h - el.h, p.y)) };
  return { x: Math.max(8, Math.min(d.w - 8, p.x)), y: Math.max(8, Math.min(d.h - 8, p.y)) };
}

function tkPush(snap) {
  _tkUndo.push(snap || JSON.stringify(_tk));
  if (_tkUndo.length > 50) _tkUndo.shift();
  const u = document.getElementById('tk-undo'); if (u) u.disabled = false;
}

function tkDown(e) {
  const hand = _tkSel && e.target && e.target.closest && e.target.closest('.tk-lm, .tk-lpt, .tk-lh, .tk-zh, .tk-hr, .tk-handle');
  if (hand && _tkTool) {
    const t0 = _tkTool;
    _tkTool = '';
    try { tkDownKern(e); } finally { _tkTool = t0; }
    return;
  }
  tkDownKern(e);
}

function tkDownKern(e) {
  const p = tkPt(e), svg = e.currentTarget;
  if (_tkTool.indexOf('pijl:') === 0) {
    const pv = tkMk('line', { x1: p.x, y1: p.y, x2: p.x, y2: p.y, stroke: '#fff', 'stroke-width': 2, 'stroke-dasharray': '4 3', 'pointer-events': 'none' });
    svg.appendChild(pv);
    _tkDrag = { mode: 'pijl', x1: p.x, y1: p.y, x2: p.x, y2: p.y, pv: pv, snap: JSON.stringify(_tk), tool: _tkTool };
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  if (_tkTool.indexOf('vlak') === 0) {
    const r = tkMk('rect', { x: p.x, y: p.y, width: 0, height: 0, fill: TK_KLEUREN[_tkTool.split(':')[1]], 'fill-opacity': 0.35, stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' });
    svg.appendChild(r);
    _tkDrag = { mode: 'create', x0: p.x, y0: p.y, rect: r, snap: JSON.stringify(_tk), tool: _tkTool };
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  if (_tkTool.indexOf('tekst:') === 0) {
    const gt0 = e.target.closest('.tk-tekst');
    e.preventDefault();
    if (gt0) { const tid = gt0.dataset.id; tkSetSel(tid); setTimeout(() => tkTekstWijzig(tid), 0); }
    else { const kl = _tkTool.split(':')[1], q = tkClamp(null, p); setTimeout(() => tkTekstNieuw(kl, q), 0); }
    return;
  }
  if (_tkTool.indexOf('zone:') === 0) {
    const vorm = _tkTool.split(':')[1];
    const pv = tkMk(vorm === 'rechthoek' ? 'rect' : 'ellipse', { fill: TK_KLEUREN[_zoneKleur], 'fill-opacity': 0.3, stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' });
    svg.appendChild(pv);
    _tkDrag = { mode: 'zonenieuw', vorm: vorm, x0: p.x, y0: p.y, x1: p.x, y1: p.y, pv: pv, snap: JSON.stringify(_tk) };
    tkZonePreview(_tkDrag);
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  if (_tkTool === 'sel') {
    const gs = e.target.closest('.tk-el');
    if (gs) {
      const sid = gs.dataset.id, was = _tkMulti.indexOf(sid) >= 0;
      if (!was) { _tkMulti.push(sid); tkMultiRing(); }
      const fr = _tk.frames[_tkFi], ids = _tkMulti.slice();
      Object.keys(fr.vast || {}).forEach(b => { if (ids.indexOf(fr.vast[b]) >= 0 && ids.indexOf(b) < 0) ids.push(b); });
      const start = {};
      ids.forEach(i => { if (fr.pos[i]) start[i] = { x: fr.pos[i].x, y: fr.pos[i].y }; });
      _tkDrag = { mode: 'groep', start: start, p0: p, moved: false, toggle: was, id: sid, snap: JSON.stringify(_tk) };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    const kr = tkMk('rect', { x: p.x, y: p.y, width: 0, height: 0, fill: '#fff', 'fill-opacity': 0.15, stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'pointer-events': 'none' });
    svg.appendChild(kr);
    _tkDrag = { mode: 'kader', x0: p.x, y0: p.y, x1: p.x, y1: p.y, rect: kr };
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  if (_tkTool) { tkPush(); tkPlace(_tkTool, tkClamp(null, p)); e.preventDefault(); return; }
  const lmH = _tkSel ? e.target.closest('.tk-lm') : null, lpH = _tkSel ? e.target.closest('.tk-lpt') : null;
  if (lmH || lpH) {
    const snap0 = JSON.stringify(_tk), sk = tkKrommeSel();
    if (sk) {
      const ll = sk.k;
      let kk, nw = false;
      if (lmH) { kk = +lmH.dataset.k; ll.punten = ll.punten || []; ll.punten.splice(kk, 0, { x: p.x, y: p.y }); nw = true; tkKrommeUpdate({ l: ll, pad: sk.pad, id: sk.id }); }
      else kk = +lpH.dataset.k;
      _tkDrag = { mode: 'lijnpunt', l: ll, pad: sk.pad, id: sk.id, k: kk, nieuw: nw, p0: { x: p.x, y: p.y }, moved: false, snap: snap0 };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
  }
  const lh = _tkSel ? e.target.closest('.tk-lh') : null;
  if (lh) {
    _tkDrag = { mode: 'lijnend', end: lh.dataset.end, l: tkLn().find(x => x.id === _tkSel), moved: false, snap: JSON.stringify(_tk) };
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  const hm = !_tkSel ? '' : e.target.closest('.tk-handle') ? 'resize' : e.target.closest('.tk-hr') ? 'rot' : '';
  if (hm) {
    _tkDrag = { mode: hm, el: _tk.elementen.find(x => x.id === _tkSel), moved: false, snap: JSON.stringify(_tk) };
    svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
  }
  const g = e.target.closest('.tk-el');
  if (!g) {
    const zfr = _tk.frames[_tkFi].zones || {};
    if (_tkSel && zfr[_tkSel] && e.target.closest('.tk-zh')) {
      _tkDrag = { mode: 'zoneresize', id: _tkSel, z: zfr[_tkSel], moved: false, snap: JSON.stringify(_tk) };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    const gz = e.target.closest('.tk-zone');
    if (gz && zfr[gz.dataset.id]) {
      tkSetSel(gz.dataset.id);
      const zz = zfr[gz.dataset.id];
      _tkDrag = { mode: 'zonemove', id: gz.dataset.id, z: zz, off: { x: p.x - zz.x, y: p.y - zz.y }, moved: false, snap: JSON.stringify(_tk) };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    const gt = e.target.closest('.tk-tekst');
    if (gt) {
      const wasSel = _tkSel === gt.dataset.id;
      tkSetSel(gt.dataset.id);
      const tt = tkTx().find(x => x.id === gt.dataset.id);
      _tkDrag = { mode: 'tekstmove', t: tt, g: gt, off: { x: p.x - tt.x, y: p.y - tt.y }, moved: false, tapEdit: wasSel, snap: JSON.stringify(_tk) };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    const gp = e.target.closest('.tk-pad');
    if (gp) { tkSetSel(gp.dataset.id); e.preventDefault(); return; }
    const gl = e.target.closest('.tk-lijn');
    if (gl) {
      tkSetSel(gl.dataset.id);
      const l = tkLn().find(x => x.id === gl.dataset.id);
      _tkDrag = { mode: 'lijnmove', l: l, p0: p, van: { x: l.van.x, y: l.van.y }, naar: { x: l.naar.x, y: l.naar.y }, punten: (l.punten || []).map(q => ({ x: q.x, y: q.y })), moved: false, snap: JSON.stringify(_tk) };
      svg.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    tkSetSel(null); return;
  }
  const wasSelEl = _tkSel === g.dataset.id;
  tkSetSel(g.dataset.id);
  const el = _tk.elementen.find(x => x.id === g.dataset.id);
  const pos = _tk.frames[_tkFi].pos[g.dataset.id];
  const fr = _tk.frames[_tkFi], vast = fr.vast || {};
  const balls = el.type === 'speler' ? Object.keys(vast).filter(b => vast[b] === el.id && fr.pos[b]).map(b => ({ id: b, off: { x: fr.pos[b].x - pos.x, y: fr.pos[b].y - pos.y } })) : [];
  _tkDrag = { mode: 'move', el: el, g: g, balls: balls, tapEdit: wasSelEl, off: { x: p.x - pos.x, y: p.y - pos.y }, moved: false, snap: JSON.stringify(_tk) };
  svg.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function tkMove(e) {
  if (!_tkDrag) return;
  const p = tkPt(e), dr = _tkDrag;
  if (dr.mode === 'create') {
    dr.rect.setAttribute('x', Math.min(dr.x0, p.x)); dr.rect.setAttribute('y', Math.min(dr.y0, p.y));
    dr.rect.setAttribute('width', Math.abs(p.x - dr.x0)); dr.rect.setAttribute('height', Math.abs(p.y - dr.y0));
  } else if (dr.mode === 'resize') {
    const pos = _tk.frames[_tkFi].pos[dr.el.id];
    dr.el.w = Math.max(14, p.x - pos.x); dr.el.h = Math.max(14, p.y - pos.y);
    const d = tkDim(_tk.veld);
    dr.el.w = Math.min(dr.el.w, d.w - pos.x); dr.el.h = Math.min(dr.el.h, d.h - pos.y);
    dr.moved = true;
    const r = document.querySelector('#tk-svg .tk-el[data-id="' + dr.el.id + '"] .tk-vlak');
    if (r) { r.setAttribute('width', dr.el.w); r.setAttribute('height', dr.el.h); }
    tkSetSel(dr.el.id);
  } else if (dr.mode === 'pijl') {
    dr.x2 = p.x; dr.y2 = p.y;
    dr.pv.setAttribute('x2', p.x); dr.pv.setAttribute('y2', p.y);
  } else if (dr.mode === 'lijnpunt') {
    if (!dr.moved && Math.hypot(p.x - dr.p0.x, p.y - dr.p0.y) < 4) return;
    dr.l.punten[dr.k] = { x: p.x, y: p.y };
    dr.moved = true; tkKrommeUpdate(dr);
  } else if (dr.mode === 'lijnend') {
    dr.l[dr.end] = { x: p.x, y: p.y };
    dr.moved = true; tkLijnUpdate(dr.l); tkSetSel(dr.l.id);
  } else if (dr.mode === 'lijnmove') {
    const d = tkDim(_tk.veld);
    const alle = [dr.van, dr.naar].concat(dr.punten || []);
    const minx = Math.min.apply(null, alle.map(q => q.x)), maxx = Math.max.apply(null, alle.map(q => q.x));
    const miny = Math.min.apply(null, alle.map(q => q.y)), maxy = Math.max.apply(null, alle.map(q => q.y));
    const dx = Math.max(-minx, Math.min(d.w - maxx, p.x - dr.p0.x)), dy = Math.max(-miny, Math.min(d.h - maxy, p.y - dr.p0.y));
    dr.l.van = { x: dr.van.x + dx, y: dr.van.y + dy }; dr.l.naar = { x: dr.naar.x + dx, y: dr.naar.y + dy };
    if (dr.punten && dr.punten.length) dr.l.punten = dr.punten.map(q => ({ x: q.x + dx, y: q.y + dy }));
    dr.moved = true; tkLijnUpdate(dr.l); tkSetSel(dr.l.id);
  } else if (dr.mode === 'groep') {
    const d = tkDim(_tk.veld), ids = Object.keys(dr.start);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    ids.forEach(i => { const s = dr.start[i]; minx = Math.min(minx, s.x); maxx = Math.max(maxx, s.x); miny = Math.min(miny, s.y); maxy = Math.max(maxy, s.y); });
    const dx = Math.max(8 - minx, Math.min(d.w - 8 - maxx, p.x - dr.p0.x)), dy = Math.max(8 - miny, Math.min(d.h - 8 - maxy, p.y - dr.p0.y));
    if (Math.abs(p.x - dr.p0.x) + Math.abs(p.y - dr.p0.y) > 3) dr.moved = true;
    if (dr.moved) ids.forEach(i => {
      const q = { x: dr.start[i].x + dx, y: dr.start[i].y + dy };
      _tk.frames[_tkFi].pos[i] = q;
      const gg = document.querySelector('#tk-svg .tk-el[data-id="' + i + '"]');
      if (gg) gg.setAttribute('transform', 'translate(' + q.x + ',' + q.y + ')');
    });
    if (dr.moved) tkPadenVerf();
  } else if (dr.mode === 'kader') {
    dr.x1 = p.x; dr.y1 = p.y;
    dr.rect.setAttribute('x', Math.min(dr.x0, p.x)); dr.rect.setAttribute('y', Math.min(dr.y0, p.y));
    dr.rect.setAttribute('width', Math.abs(p.x - dr.x0)); dr.rect.setAttribute('height', Math.abs(p.y - dr.y0));
  } else if (dr.mode === 'zonenieuw') {
    dr.x1 = p.x; dr.y1 = p.y; tkZonePreview(dr);
  } else if (dr.mode === 'zonemove') {
    const d = tkDim(_tk.veld);
    dr.z.x = Math.max(0, Math.min(d.w, Math.round(p.x - dr.off.x))); dr.z.y = Math.max(0, Math.min(d.h, Math.round(p.y - dr.off.y)));
    dr.moved = true; tkZoneRedraw();
  } else if (dr.mode === 'zoneresize') {
    const el = _tk.elementen.find(x => x.id === dr.id);
    dr.z.w = Math.max(30, Math.round(Math.abs(p.x - dr.z.x) * 2)); dr.z.h = Math.max(30, Math.round(Math.abs(p.y - dr.z.y) * 2));
    if (el && el.vorm === 'cirkel') { dr.z.w = dr.z.h = Math.max(dr.z.w, dr.z.h); }
    dr.moved = true; tkZoneRedraw();
  } else if (dr.mode === 'tekstmove') {
    const d = tkDim(_tk.veld);
    dr.t.x = Math.max(10, Math.min(d.w - 10, p.x - dr.off.x)); dr.t.y = Math.max(8, Math.min(d.h - 8, p.y - dr.off.y));
    dr.moved = true;
    dr.g.setAttribute('transform', 'translate(' + dr.t.x + ',' + dr.t.y + ')');
  } else if (dr.mode === 'rot') {
    const pos = _tk.frames[_tkFi].pos[dr.el.id];
    let a = Math.atan2(p.y - pos.y, p.x - pos.x) * 180 / Math.PI + 90;
    a = ((Math.round(a) % 360) + 360) % 360;
    const sn = Math.round(a / 15) * 15;
    if (Math.abs(a - sn) <= 4) a = sn % 360;
    dr.el.rot = a;
    dr.moved = true; tkDoelUpdate(dr.el);
  } else {
    const q = tkClamp(dr.el, { x: p.x - dr.off.x, y: p.y - dr.off.y });
    dr.moved = true;
    _tk.frames[_tkFi].pos[dr.el.id] = q;
    dr.g.setAttribute('transform', 'translate(' + q.x + ',' + q.y + ')');
    (dr.balls || []).forEach(b => {
      const bq = tkClamp({ type: 'bal' }, { x: q.x + b.off.x, y: q.y + b.off.y });
      _tk.frames[_tkFi].pos[b.id] = bq;
      const bg = document.querySelector('#tk-svg .tk-el[data-id="' + b.id + '"]');
      if (bg) bg.setAttribute('transform', 'translate(' + bq.x + ',' + bq.y + ')');
    });
    tkPadenVerf();
  }
}

function tkUp() {
  if (!_tkDrag) return;
  const dr = _tkDrag; _tkDrag = null;
  if (dr.mode === 'lijnpunt') {
    if (dr.moved) tkPush(dr.snap);
    else {
      if (!dr.nieuw) tkPush(dr.snap);
      dr.l.punten.splice(dr.k, 1);
      if (!dr.l.punten.length) delete dr.l.punten;
      if (dr.pad) tkPadOpruim(dr.id);
      tkKrommeUpdate(dr);
    }
    return;
  }
  if (dr.mode === 'groep') {
    if (dr.moved) tkPush(dr.snap);
    else if (dr.toggle) { _tkMulti = _tkMulti.filter(i => i !== dr.id); tkMultiRing(); }
    return;
  }
  if (dr.mode === 'kader') {
    dr.rect.remove();
    const x0 = Math.min(dr.x0, dr.x1), x1 = Math.max(dr.x0, dr.x1), y0 = Math.min(dr.y0, dr.y1), y1 = Math.max(dr.y0, dr.y1);
    if (x1 - x0 < 8 && y1 - y0 < 8) _tkMulti = [];
    else {
      const fr = _tk.frames[_tkFi];
      _tkMulti = _tk.elementen.filter(e => e.type !== 'zone' && fr.pos[e.id] && fr.pos[e.id].x >= x0 && fr.pos[e.id].x <= x1 && fr.pos[e.id].y >= y0 && fr.pos[e.id].y <= y1).map(e => e.id);
    }
    tkMultiRing();
    return;
  }
  if (dr.mode === 'zonenieuw') {
    dr.pv.remove();
    let w = Math.abs(dr.x1 - dr.x0), h = Math.abs(dr.y1 - dr.y0), cx = (dr.x0 + dr.x1) / 2, cy = (dr.y0 + dr.y1) / 2;
    if (w < 14 && h < 14) { const m = TK_ZMAAT[dr.vorm]; w = m[0]; h = m[1]; cx = dr.x0; cy = dr.y0; }
    else if (dr.vorm === 'cirkel') w = h = Math.max(w, h);
    tkPush(dr.snap);
    tkZoneMaak(dr.vorm, Math.round(cx), Math.round(cy), Math.round(Math.max(30, w)), Math.round(Math.max(30, h)));
    return;
  }
  if (dr.mode === 'tekstmove' && !dr.moved && dr.tapEdit) { const tid = dr.t.id; setTimeout(() => tkTekstWijzig(tid), 0); return; }
  if (dr.mode === 'pijl') {
    dr.pv.remove();
    if (Math.hypot(dr.x2 - dr.x1, dr.y2 - dr.y1) < 20) return;
    tkPush(dr.snap);
    const id = 'l' + Date.now().toString(36) + Math.floor(Math.random() * 100);
    tkLn().push({ id: id, type: dr.tool.split(':')[1], van: { x: dr.x1, y: dr.y1 }, naar: { x: dr.x2, y: dr.y2 } });
    _tkSel = id; tkRender();
    if (!window._tkTipLijn) { window._tkTipLijn = true; delenToast('Tip: sleep het kleine bolletje op de lijn om hem te buigen.'); }
    return;
  }
  if (dr.mode === 'create') {
    const w = +dr.rect.getAttribute('width'), h = +dr.rect.getAttribute('height');
    const x = +dr.rect.getAttribute('x'), y = +dr.rect.getAttribute('y');
    dr.rect.remove();
    if (w < 14 || h < 14) return;
    tkPush(dr.snap);
    const id = 'e' + Date.now().toString(36) + Math.floor(Math.random() * 100);
    _tk.elementen.push({ id: id, type: 'vlak', kleur: dr.tool.split(':')[1], w: w, h: h });
    _tk.frames.forEach(f => { f.pos[id] = { x: x, y: y }; });
    _tkSel = id; tkRender();
    return;
  }
  if (dr.moved) {
    tkPush(dr.snap);
    if (dr.mode === 'move' && !window._tkTipPad && _tkFi >= 1 && tkPadLijn(_tk, _tkFi, dr.el.id)) { window._tkTipPad = true; delenToast('Tip: sleep het bolletje op de gele lijn om de beweging te buigen.'); }
    if (dr.mode === 'move' && dr.el.type === 'bal') { tkKoppel(dr.el); tkRender(); }
  } else if (dr.mode === 'move' && dr.tapEdit && _tkModus === 'tac' && dr.el.type === 'speler') {
    const sid = dr.el.id; setTimeout(() => tkNrWijzig(sid), 0);
  }
}

function tkPlace(tool, p) {
  const parts = tool.split(':');
  const id = 'e' + Date.now().toString(36) + Math.floor(Math.random() * 100);
  const el = { id: id, type: parts[0], kleur: parts[1] || '' };
  if (el.type === 'speler') {
    if (_tkModus === 'tac') {
      const bezet = {};
      _tk.elementen.forEach(x => { if (x.type === 'speler' && x.kleur === el.kleur) bezet[x.nr] = true; });
      let nn = 1; while (bezet[nn]) nn++;
      el.nr = nn;
    } else el.nr = _tk.elementen.filter(x => x.type === 'speler').reduce((m, x) => Math.max(m, x.nr || 0), 0) + 1;
  }
  if (el.type === 'doel') { el.s = TK_GOAL[parts[1]] || 1.22; el.kleur = ''; }
  _tk.elementen.push(el);
  _tk.frames.forEach(f => { f.pos[id] = { x: p.x, y: p.y }; });
  if (el.type === 'bal') tkKoppel(el);
  _tkSel = id;
  tkRender();
}

function tkMarkeer() {
  document.querySelectorAll('.tk-cat').forEach(b => b.classList.toggle('active', b.dataset.cat === _tkCat));
  document.querySelectorAll('.tk-sub').forEach(s => s.classList.toggle('on', s.dataset.cat === _tkCat));
  document.querySelectorAll('.tk-opt').forEach(b => b.classList.toggle('active', b.dataset.tool === _tkTool));
  tkFit();
}

function tkCat(cat) {
  if (cat && _tkCat === cat) cat = '';
  _tkCat = cat;
  _tkTool = cat ? _tkLast[cat] : '';
  if (_tkTool !== 'sel') _tkMulti = [];
  if (cat === 'select') _tkSel = null;
  tkMarkeer();
  if (_tk && document.getElementById('tk-svg')) { tkSetSel(_tkSel); tkMultiRing(); }
}

function tkKies(t) {
  _tkTool = t;
  if (_tkCat) _tkLast[_tkCat] = t;
  tkMarkeer();
}





function tkUndo() {
  if (!_tkUndo.length) return;
  _tk = JSON.parse(_tkUndo.pop());
  _tkAll.varianten[_tkVi] = _tk;
  _tkFi = Math.min(_tkFi, _tk.frames.length - 1);
  const fr = _tk.frames[_tkFi];
  const bestaat = (id) => _tk.elementen.some(e => e.id === id) || (fr.lijnen || []).some(l => l.id === id) || (fr.teksten || []).some(x => x.id === id);
  if (_tkSel && !bestaat(_tkSel)) _tkSel = null;
  _tkNudgeK = '';
  tkRender();
}

function tkVerwijder() {
  if (_tkMulti.length && _tkTool === 'sel') { tkSelVerwijder(); return; }
  if (!_tkSel) return;
  tkPush();
  const id = _tkSel, e = _tk.elementen.find(x => x.id === id);
  _tk.frames[_tkFi].lijnen = tkLn().filter(l => l.id !== id);
  _tk.frames[_tkFi].teksten = tkTx().filter(t => t.id !== id);
  if (e && e.type === 'zone') {
    delete _tk.frames[_tkFi].zones[id];
    if (!_tk.frames.some(f => f.zones && f.zones[id])) tkWisIds([id]);
  } else tkWisIds([id]);
  _tkSel = null;
  tkRender();
}

function tkWis() {
  if (!_tk.elementen.length && !_tk.frames.some(f => (f.lijnen || []).length || (f.teksten || []).length)) return;
  if (!confirm('Alles van het veld halen?')) return;
  tkPush();
  _tk.elementen = [];
  _tk.frames.forEach(f => { f.pos = {}; f.vast = {}; f.lijnen = []; f.teksten = []; });
  _tkSel = null; tkRender();
}

function tkVeld(v) {
  if (v === _tk.veld) return;
  if (_tkAll.varianten.length === 1) tkPush(); else _tkUndo = [];
  const cur = _tk, d = tkDim(v);
  _tkAll.varianten.forEach(vr => {
    _tk = vr; vr.veld = v;
    vr.elementen.forEach(el => { if (el.type === 'vlak') { el.w = Math.min(el.w, d.w); el.h = Math.min(el.h, d.h); } });
    vr.frames.forEach(f => {
      vr.elementen.forEach(el => { if (f.pos[el.id]) f.pos[el.id] = tkClamp(el, f.pos[el.id]); });
    });
    vr.frames.forEach(f => Object.keys(f.zones || {}).forEach(id => { const z = f.zones[id]; z.x = Math.min(d.w, z.x); z.y = Math.min(d.h, z.y); }));
    vr.frames.forEach(f => (f.teksten || []).forEach(t => { t.x = Math.max(10, Math.min(d.w - 10, t.x)); t.y = Math.max(8, Math.min(d.h - 8, t.y)); }));
    vr.frames.forEach(f => (f.lijnen || []).forEach(l => { ['van', 'naar'].forEach(k => { l[k] = { x: Math.min(d.w, l[k].x), y: Math.min(d.h, l[k].y) }; }); if (l.punten) l.punten = l.punten.map(q => ({ x: Math.min(d.w, q.x), y: Math.min(d.h, q.y) })); }));
  });
  _tk = cur;
  tkRender();
}

