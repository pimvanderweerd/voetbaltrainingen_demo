// tekenen.js: Tekenmodule: veld, animatie, viewer, delen
// ---- Tekenmodule ----
let tempTekening = null;
let _tk = null, _tkTool = '', _tkSel = null, _tkUndo = [], _tkDrag = null, _tkFi = 0;
const TK_VELDEN = { heel: { w: 440, h: 640 }, half: { w: 440, h: 340 }, vrij: { w: 500, h: 400 } };
let _tkGid = 0;
const TK_KLEUREN = { zwart: '#111111', rood: '#E31E24', blauw: '#1E5FD6', roze: '#FF6FAE', groen: '#7ED321', oranje: '#FF8A00', geel: '#FFD400', wit: '#FFFFFF' };
let _tkAll = null, _tkVi = 0;
let _tkCat = '', _tkLast = { select: 'sel', zones: 'zone:cirkel', rood: 'speler:rood', blauw: 'speler:blauw', bal: 'bal', spelers: 'speler:roze', materialen: 'pion:oranje', vlakken: 'vlak:geel', pijlen: 'pijl:pas', tekst: 'tekst:wit' };
const TK_HANDLE = { doel: { x: 24, y: 7 }, speler: { x: 13, y: 8 }, trainer: { x: 13, y: 8 }, pion: { x: 12, y: 7 }, pop: { x: 14, y: 14 }, bal: { x: 10, y: 6 } };
const TK_GOAL = { groot: 1.22, middel: 0.85, klein: 0.49 };
const TK_VOLGORDE = { vlak: 0, doel: 1, pion: 2, pop: 2, speler: 3, trainer: 3, bal: 4 };
const SVGNS = 'http://www.w3.org/2000/svg';

function tkLeegVar(naam) {
  return { naam: naam, tekst: '', veld: 'half', elementen: [], frames: [{ pos: {}, vast: {}, lijnen: [], teksten: [], duur: 1200 }] };
}

function tkLeeg() { return { varianten: [tkLeegVar('Variant 1')] }; }

function tkNorm(t) {
  const o = JSON.parse(JSON.stringify(t || {}));
  if (!o.varianten) o.varianten = [{ naam: 'Variant 1', veld: o.veld, elementen: o.elementen, lijnen: o.lijnen, frames: o.frames }];
  o.varianten.forEach((v, i) => {
    v.naam = v.naam || ('Variant ' + (i + 1));
    v.tekst = v.tekst || '';
    if (!TK_VELDEN[v.veld]) v.veld = 'half';
    v.elementen = v.elementen || [];
    v.frames = (v.frames && v.frames.length) ? v.frames : [{ pos: {}, vast: {}, duur: 1200 }];
    v.frames.forEach(f => { f.pos = f.pos || {}; f.vast = f.vast || {}; f.duur = f.duur || 1200; f.lijnen = f.lijnen || []; f.teksten = f.teksten || []; f.zones = f.zones || {}; f.accent = f.accent || []; Object.keys(f.zones).forEach(zid => { if (f.zones[zid].aan === false) delete f.zones[zid]; else delete f.zones[zid].aan; }); f.paden = f.paden || {}; Object.keys(f.paden).forEach(pid => { if (!Object.keys(f.paden[pid]).length) delete f.paden[pid]; }); });
    if (v.lijnen && v.lijnen.length) v.frames[0].lijnen = v.frames[0].lijnen.concat(v.lijnen);
    delete v.lijnen;
    v.elementen = v.elementen.filter(e => e.type !== 'zone' || v.frames.some(f => f.zones[e.id]));
  });
  return { varianten: o.varianten };
}

function tkHeeft(t) {
  if (!t) return false;
  return tkNorm(t).varianten.some(tkVarHeeft);
}
function tkDim(veld) { return TK_VELDEN[veld] || TK_VELDEN.half; }

function tkGoalSvg() {
  let s = '<path d="M-18 7 L-18 -7 L18 -7 L18 7" fill="#fff" fill-opacity="0.22" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>';
  for (let x = -12; x <= 12; x += 6) s += '<line x1="' + x + '" y1="-7" x2="' + x + '" y2="7" stroke="#fff" stroke-opacity="0.55" stroke-width="0.6"/>';
  for (let y = -2; y <= 3; y += 5) s += '<line x1="-18" y1="' + y + '" x2="18" y2="' + y + '" stroke="#fff" stroke-opacity="0.55" stroke-width="0.6"/>';
  s += '<circle cx="-18" cy="7" r="2.4" fill="#fff" stroke="#555" stroke-width="0.6"/><circle cx="18" cy="7" r="2.4" fill="#fff" stroke="#555" stroke-width="0.6"/>';
  return s;
}

function tkEindSvg() {
  const L = 'stroke="#fff" stroke-width="1.5" fill="none"';
  let s = '<rect x="100" y="20" width="240" height="96" ' + L + '/><rect x="166" y="20" width="108" height="32" ' + L + '/>';
  s += '<circle cx="220" cy="82" r="2" fill="#fff"/><path d="M193.7 116 A43 43 0 0 0 246.3 116" ' + L + '/>';
  s += '<g transform="translate(220,11.5) scale(1.22)">' + tkGoalSvg() + '</g>';
  return s;
}

function tkVeldSvg(veld) {
  const d = tkDim(veld), gid = 'tkv' + (++_tkGid);
  const L = 'stroke="#fff" stroke-width="1.5" fill="none"';
  let s = '<defs><radialGradient id="' + gid + '" cx="50%" cy="50%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.5"/></radialGradient></defs>';
  s += '<rect width="' + d.w + '" height="' + d.h + '" fill="#2F7D32"/>';
  for (let y = 30; y < d.h; y += 60) s += '<rect y="' + y + '" width="' + d.w + '" height="30" fill="#3E9B42"/>';
  s += '<rect width="' + d.w + '" height="' + d.h + '" fill="url(#' + gid + ')"/>';
  if (veld === 'heel') {
    s += '<rect x="20" y="20" width="400" height="600" ' + L + '/>';
    s += '<line x1="20" y1="320" x2="420" y2="320" ' + L + '/><circle cx="220" cy="320" r="54" ' + L + '/><circle cx="220" cy="320" r="2" fill="#fff"/>';
    s += tkEindSvg() + '<g transform="translate(0,640) scale(1,-1)">' + tkEindSvg() + '</g>';
    s += '<path d="M20 30 A10 10 0 0 0 30 20 M410 20 A10 10 0 0 0 420 30 M20 610 A10 10 0 0 1 30 620 M410 620 A10 10 0 0 1 420 610" ' + L + '/>';
  } else if (veld !== 'vrij') {
    s += '<rect x="20" y="20" width="400" height="300" ' + L + '/>';
    s += '<path d="M166 320 A54 54 0 0 1 274 320" ' + L + '/><circle cx="220" cy="320" r="2" fill="#fff"/>';
    s += tkEindSvg();
    s += '<path d="M20 30 A10 10 0 0 0 30 20 M410 20 A10 10 0 0 0 420 30" ' + L + '/>';
  }
  return s;
}

const _tkReg = {};
let _tkRegN = 0, _tkPlay = null, _tkMo = false;
const TK_HS = 600, TK_HE = 900;

function tkEase(f) { return f < 0.5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f); }

function tkMix(a, b, f) {
  const o = {};
  Object.keys(a).forEach(id => {
    const q = b[id] || a[id];
    o[id] = { x: a[id].x + (q.x - a[id].x) * f, y: a[id].y + (q.y - a[id].y) * f };
  });
  return o;
}

function tkPauze(f) {
  if (f.pauze != null) return f.pauze;
  const u = String(f.uitleg || '').trim();
  return u ? Math.min(14000, Math.round(2000 + 60 * u.length)) : 0;
}

function tkCyclus(t) {
  const n = t.frames.length;
  let s = TK_HS;
  for (let i = 0; i < n - 1; i++) s += tkPauze(t.frames[i]) + (t.frames[i].duur || 1200);
  return s + Math.max(tkPauze(t.frames[n - 1]), TK_HE);
}

function tkStandOp(t, ms) {
  const s = tkSegment(t, ms), a = t.frames[s.i];
  if (s.f === 0 || s.i >= t.frames.length - 1) return a.pos;
  const b = t.frames[s.i + 1], f = s.f, pos = tkMix(a.pos, b.pos, f), pc = tkPadSeg(t, s.i);
  Object.keys(pc).forEach(id => {
    const k = pc[id], q = tkPadOp(k.pad, f * k.pad.len);
    pos[id] = { x: q.x + k.o0.x * (1 - f) + k.o1.x * f, y: q.y + k.o0.y * (1 - f) + k.o1.y * f };
  });
  const va = a.vast || {}, vb = b.vast || {};
  Object.keys(va).forEach(bid => {
    const cr = va[bid];
    if (vb[bid] !== cr || !pc[cr] || pc[bid] || !a.pos[bid] || !b.pos[bid] || !a.pos[cr] || !b.pos[cr]) return;
    pos[bid] = {
      x: pos[cr].x + (a.pos[bid].x - a.pos[cr].x) * (1 - f) + (b.pos[bid].x - b.pos[cr].x) * f,
      y: pos[cr].y + (a.pos[bid].y - a.pos[cr].y) * (1 - f) + (b.pos[bid].y - b.pos[cr].y) * f
    };
  });
  return pos;
}

function tkToon(svg, pos) {
  Object.keys(pos).forEach(id => {
    const g = svg.querySelector('.tk-el[data-id="' + id + '"]');
    if (g) g.setAttribute('transform', 'translate(' + pos[id].x.toFixed(1) + ',' + pos[id].y.toFixed(1) + ')');
  });
}

function tkWrapHtml(t, stijl, titel, tac) {
  const k = 'a' + (++_tkRegN), n = tkNorm(t);
  n.titel = titel || '';
  n.tac = !!tac;
  _tkReg[k] = n;
  return '<div class="tk-wrap" data-tk="' + k + '" style="' + (stijl || '') + '"><div class="tk-chips"></div><div class="tk-stage">' + tekeningSvg(n.varianten[0], 0, false) + '</div><div class="tk-frametxt"></div><div class="tk-vtxt"></div></div>';
}

function tkActiveer() {
  document.querySelectorAll('.tk-wrap[data-tk]:not([data-act])').forEach(w => {
    w.setAttribute('data-act', '1');
    const t = _tkReg[w.dataset.tk];
    if (t) tkBouwViewer(w, t, {});
  });
}

function tkObs() {
  new MutationObserver(() => {
    if (_tkMo) return;
    _tkMo = true;
    requestAnimationFrame(() => { _tkMo = false; tkActiveer(); });
  }).observe(document.body, { childList: true, subtree: true });
}
if (document.body) tkObs(); else document.addEventListener('DOMContentLoaded', tkObs);

function tkPlayReset() {
  if (_tkPlay) { _tkPlay.stop = true; _tkPlay = null; }
  const b = document.getElementById('tk-play');
  if (b) b.textContent = '▶ Speel';
}

function tkSpeelEditor() {
  if (_tkPlay) { tkPlayReset(); tkRender(); return; }
  if (_tk.frames.length < 2) { alert('Maak eerst een tweede frame met + Frame.'); return; }
  tkSetSel(null);
  _tkPadCache.delete(_tk);
  const pgr = document.querySelector('#tk-svg .tk-paden');
  if (pgr) pgr.innerHTML = '';
  const st = _tkPlay = { stop: false, acc: 0, last: 0 };
  document.getElementById('tk-play').textContent = '⏸ Stop';
  const tot = tkCyclus(_tk), svg = document.getElementById('tk-svg');
  const tick = (now) => {
    if (st.stop) return;
    if (st.last) st.acc += (now - st.last) * _tkSnel;
    st.last = now;
    tkToonAlles(svg, _tk, st.acc % tot);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function tkFrameNav(d) {
  const i = Math.max(0, Math.min(_tk.frames.length - 1, _tkFi + d));
  if (i === _tkFi) return;
  _tkFi = i; tkRender();
}

function tkFrameNieuw() {
  tkPush();
  const kopie = JSON.parse(JSON.stringify(_tk.frames[_tkFi]));
  kopie.lijnen = []; kopie.teksten = []; kopie.uitleg = ''; kopie.paden = {}; delete kopie.pauze;
  _tk.frames.splice(_tkFi + 1, 0, kopie);
  _tkFi++; tkRender();
}

function tkFrameWis() {
  if (_tk.frames.length < 2) return;
  if (!confirm('Dit frame verwijderen?')) return;
  tkPush();
  _tk.frames.splice(_tkFi, 1);
  _tkFi = Math.min(_tkFi, _tk.frames.length - 1);
  tkRender();
}

function tkKoppel(bal) {
  const f = _tk.frames[_tkFi], bp = f.pos[bal.id];
  f.vast = f.vast || {};
  let best = null, bd = 1e9;
  _tk.elementen.forEach(e => {
    if (e.type !== 'speler' || !f.pos[e.id]) return;
    const d = Math.hypot(f.pos[e.id].x - bp.x, f.pos[e.id].y - bp.y);
    if (d < 11 * (e.s || 1) + 8 && d < bd) { bd = d; best = e; }
  });
  if (best) {
    const pp = f.pos[best.id], sc = best.s || 1;
    f.vast[bal.id] = best.id;
    f.pos[bal.id] = tkClamp(bal, { x: pp.x + 9 * sc, y: pp.y + 6 * sc });
  } else delete f.vast[bal.id];
}

let _tkSkip = false, _tkSnel = 1;

function tkVarHeeft(v) { return v.elementen.length > 0 || v.frames.some(f => (f.lijnen || []).length > 0 || (f.teksten || []).length > 0); }

function tkTx() {
  const f = _tk.frames[_tkFi];
  f.teksten = f.teksten || [];
  return f.teksten;
}

function tkTekstBreed(t) { return Math.max(24, String(t.tekst).length * 8.5 + 12); }

function tkTekstSvg(t) {
  const k = TK_KLEUREN[t.kleur] || '#fff', rand = t.kleur === 'zwart' ? '#fff' : '#000', w = tkTekstBreed(t);
  return '<g class="tk-tekst" data-id="' + t.id + '" transform="translate(' + t.x + ',' + t.y + ')"><rect x="' + (-w / 2) + '" y="-12" width="' + w + '" height="24" rx="6" fill="transparent"/><text text-anchor="middle" y="5" font-size="14" font-weight="700" font-family="sans-serif" fill="' + rand + '" stroke="' + rand + '" stroke-width="3.5" stroke-linejoin="round" pointer-events="none">' + tkEsc(t.tekst) + '</text><text text-anchor="middle" y="5" font-size="14" font-weight="700" font-family="sans-serif" fill="' + k + '" pointer-events="none">' + tkEsc(t.tekst) + '</text></g>';
}

function tkTekstNieuw(kleur, p) {
  const s = prompt('Tekst voor op het veld', '');
  if (s === null || !s.trim()) return;
  tkPush();
  const id = 't' + Date.now().toString(36) + Math.floor(Math.random() * 100);
  tkTx().push({ id: id, tekst: s.trim().slice(0, 60), kleur: kleur, x: p.x, y: p.y });
  _tkSel = id; tkRender();
}

function tkTekstWijzig(id) {
  const t = tkTx().find(x => x.id === id);
  if (!t) return;
  const s = prompt('Tekst wijzigen', t.tekst);
  if (s === null || !s.trim() || s.trim() === t.tekst) return;
  tkPush();
  t.tekst = s.trim().slice(0, 60);
  tkRender();
}

function tkLn() {
  const f = _tk.frames[_tkFi];
  f.lijnen = f.lijnen || [];
  return f.lijnen;
}

function tkFrameIdx(t, ms) {
  const n = t.frames.length;
  if (ms < TK_HS) return 0;
  ms -= TK_HS;
  for (let i = 0; i < n - 1; i++) {
    ms -= tkPauze(t.frames[i]) + (t.frames[i].duur || 1200);
    if (ms < 0) return i;
  }
  return n - 1;
}

function tkToonAlles(svg, t, ms, uEl) {
  tkToon(svg, tkStandOp(t, ms));
  if (svg._hz === undefined) svg._hz = (t.elementen || []).some(e => e.type === 'zone');
  if (svg._hz) {
    const gz = svg.querySelector('.tk-zones');
    if (gz) gz.innerHTML = tkZonesSvg(t, tkZonesOp(t, ms));
  }
  const fi = tkFrameIdx(t, ms);
  if (svg._fi !== fi) {
    svg._fi = fi;
    const g = svg.querySelector('.tk-lijnen');
    if (g) g.innerHTML = (t.frames[fi].lijnen || []).map(l => tkLijnSvg(l)).join('');
    const g2 = svg.querySelector('.tk-teksten');
    if (g2) g2.innerHTML = (t.frames[fi].teksten || []).map(x => tkTekstSvg(x)).join('');
    const acc = t.frames[fi].accent || [];
    svg.querySelectorAll('.tk-acc').forEach(cc => cc.setAttribute('display', acc.indexOf(cc.parentNode.getAttribute('data-id')) >= 0 ? 'inline' : 'none'));
    if (uEl) uEl.textContent = t.frames[fi].uitleg || '';
  }
}

function tkSnelheid() {
  _tkSnel = _tkSnel === 1 ? 2 : (_tkSnel === 2 ? 0.5 : 1);
  document.getElementById('tk-speed').textContent = (_tkSnel === 0.5 ? '½' : _tkSnel) + '×';
}

function tkDuurLabel() {
  const b = document.getElementById('tk-dur');
  if (!b) return;
  const laatste = _tkFi === _tk.frames.length - 1;
  b.disabled = laatste;
  b.textContent = laatste ? '⏱ eind' : '⏱ ' + String((_tk.frames[_tkFi].duur || 1200) / 1000).replace('.', ',') + ' s';
}

function tkFrameDuur() {
  const o = [600, 1200, 2000, 3000, 5000], f = _tk.frames[_tkFi];
  tkPush();
  f.duur = o[(o.indexOf(f.duur || 1200) + 1) % o.length];
  tkDuurLabel();
}

function tkThumb(o, px) {
  if (o.imgs && o.imgs[0]) return '<img src="' + o.imgs[0] + '" style="width:' + px + 'px;height:' + px + 'px;object-fit:cover;border-radius:6px;flex-shrink:0;">';
  if (!tkHeeft(o.tekening)) return '';
  return '<div class="tk-thumb" style="width:' + px + 'px;height:' + px + 'px;">' + tekeningSvg(tkNorm(o.tekening).varianten[0], 0, false) + '</div>';
}

function tkPrevHtml(t, hoogte, titel, tac) {
  const k = 'a' + (++_tkRegN), n = tkNorm(t);
  n.titel = titel || '';
  n.tac = !!tac;
  _tkReg[k] = n;
  const v = n.varianten[0], d = tkDim(v.veld);
  const anim = n.varianten.length > 1 || n.varianten.some(x => x.frames.length > 1);
  return '<div class="tk-prev" style="width:' + Math.round(hoogte * d.w / d.h) + 'px" onclick="event.stopPropagation();tkFull(\'' + k + '\')">' + tekeningSvg(v, 0, false) + (anim ? '<span class="tk-prev-play">▶</span>' : '') + '</div>';
}

function tkBtn(txt) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'tk-btn'; b.textContent = txt;
  return b;
}

function tkFitIn(stage, svg, v) {
  const d = tkDim(v.veld), cw = stage.clientWidth, ch = stage.clientHeight;
  if (!cw || !ch) return;
  const s = Math.min(cw / d.w, ch / d.h), w = Math.floor(d.w * s), h = Math.floor(d.h * s);
  svg.style.position = 'absolute'; svg.style.maxHeight = 'none';
  svg.style.width = w + 'px'; svg.style.height = h + 'px';
  svg.style.left = Math.floor((cw - w) / 2) + 'px'; svg.style.top = Math.floor((ch - h) / 2) + 'px';
}

function tkBouwViewer(w, t, o) {
  const full = !!o.full;
  const chips = w.querySelector('.tk-chips'), stage = w.querySelector('.tk-stage'), txt = w.querySelector('.tk-vtxt'), ft = w.querySelector('.tk-frametxt');
  const st = { vi: 0, play: true, speed: 1, acc: 0, last: 0, svg: null, fit: false };
  const bar = document.createElement('div'); bar.className = 'tk-anim-bar';
  const bp = tkBtn('⏸ Pauze');
  bp.onclick = () => { st.play = !st.play; bp.textContent = st.play ? '⏸ Pauze' : '▶ Afspelen'; };
  const sp = document.createElement('span'); sp.className = 'tk-seg';
  const sb = [[0.5, '½×'], [1, '1×'], [2, '2×']].map(a => {
    const b = tkBtn(a[1]);
    b.onclick = () => { st.speed = a[0]; sb.forEach(x => x.b.classList.toggle('on', x.s === st.speed)); };
    sp.appendChild(b);
    return { s: a[0], b: b };
  });
  sb[1].b.classList.add('on');
  bp.dataset.k = 'pauze';
  const presCtl = []; let lbl = null;
  if (o.pres) {
    const bo = tkBtn('↺ Opnieuw'), bv = tkBtn('‹ Vorig'), bn = tkBtn('Volgend ›');
    bo.dataset.k = 'opnieuw'; bv.dataset.k = 'vorig'; bn.dataset.k = 'volgend';
    lbl = document.createElement('span'); lbl.className = 'tk-flabel'; lbl.style.minWidth = '96px';
    const stap = (d) => {
      const v = t.varianten[st.vi], n = v.frames.length;
      const fi = tkFrameIdx(v, st.acc % tkCyclus(v));
      st.acc = tkFrameStart(v, ((fi + d) % n + n) % n);
      st.play = false; bp.textContent = '▶ Afspelen';
    };
    bo.onclick = () => { st.acc = 0; st.play = true; bp.textContent = '⏸ Pauze'; };
    bv.onclick = () => stap(-1); bn.onclick = () => stap(1);
    [bo, bv, lbl, bn].forEach(x => { bar.appendChild(x); presCtl.push(x); });
  }
  bar.appendChild(bp); bar.appendChild(sp);
  if (!full) {
    const open = () => tkFull(w.dataset.tk, st.vi);
    const bf = tkBtn('⤢ Volledig scherm');
    bf.onclick = open; bar.appendChild(bf);
    stage.style.cursor = 'zoom-in'; stage.onclick = open;
  }
  const bd = tkBtn('⬇ Opslaan');
  bd.onclick = () => tkExpOpen(t, st.vi);
  bar.appendChild(bd);
  w.appendChild(bar);
  const refit = () => { if (full) tkFitIn(stage, st.svg, t.varianten[st.vi]); else tkPas(w); };
  w._refit = refit;
  const zet = (vi) => {
    st.vi = vi; st.acc = 0; st.fit = false;
    const v = t.varianten[vi];
    stage.innerHTML = tekeningSvg(v, 0, false);
    st.svg = stage.querySelector('svg');
    txt.textContent = v.tekst || ''; txt.style.display = v.tekst ? 'block' : 'none';
    if (ft) { ft.textContent = v.frames[0].uitleg || ''; ft.style.display = v.frames.some(f => String(f.uitleg || '').trim()) ? 'block' : 'none'; }
    const a = v.frames.length > 1;
    bp.style.display = a ? '' : 'none'; sp.style.display = a ? 'inline-flex' : 'none';
    presCtl.forEach(x => { x.style.display = a ? '' : 'none'; });
    chips.querySelectorAll('.tk-chip').forEach((b, i) => b.classList.toggle('active', i === vi));
    refit();
  };
  if (t.varianten.length > 1) {
    t.varianten.forEach((v, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tk-chip'; b.textContent = v.naam;
      b.onclick = () => zet(i);
      chips.appendChild(b);
    });
  }
  zet(o.vi || 0);
  const tick = (now) => {
    if (!document.body.contains(w)) return;
    const vis = w.offsetParent !== null;
    if (vis && !st.fit) { refit(); st.fit = true; }
    const v = t.varianten[st.vi];
    if (st.last && st.play && vis) st.acc += (now - st.last) * st.speed;
    st.last = now;
    if (v.frames.length > 1) {
      const cyc = tkCyclus(v);
      tkToonAlles(st.svg, v, st.acc % cyc, ft);
      if (lbl) { const tt = 'Frame ' + (tkFrameIdx(v, st.acc % cyc) + 1) + '/' + v.frames.length; if (lbl.textContent !== tt) lbl.textContent = tt; }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function tkFull(key, vi) {
  const t = _tkReg[key];
  if (!t || document.getElementById('tk-full')) return;
  const ov = document.createElement('div');
  ov.id = 'tk-full';
  ov.innerHTML = '<div class="tk-full-top"><button type="button" class="tk-btn" id="tk-full-x">✕ Sluiten</button></div><div class="tk-wrap tk-fullwrap" data-act="1"><div class="tk-chips"></div><div class="tk-stage"></div><div class="tk-frametxt"></div><div class="tk-vtxt"></div></div>';
  document.body.appendChild(ov);
  history.pushState({ screen: 'tkfull' }, '', '');
  ov.querySelector('#tk-full-x').onclick = () => tkFullDicht(true);
  tkBouwViewer(ov.querySelector('.tk-fullwrap'), t, { full: true, vi: vi || 0 });
}

function tkFullDicht(viaKnop) {
  const ov = document.getElementById('tk-full');
  if (!ov) return;
  if (ov._cleanup) ov._cleanup();
  ov.remove();
  if (viaKnop) { _tkSkip = true; history.back(); }
}

function tkEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function delenUrl(soort, id, idx) {
  return location.origin + location.pathname + '?team=' + TEAM + '#delen=' + soort + ':' + encodeURIComponent(id) + ((idx !== undefined && idx !== null) ? ':' + idx : '');
}

function delenToast(msg) {
  const d = document.createElement('div');
  d.className = 'delen-toast'; d.textContent = msg;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2200);
}

function delenDoe(url, titel) {
  if (navigator.share) { navigator.share({ title: titel, text: titel, url: url }).catch(() => {}); return; }
  const handmatig = () => prompt('Kopieer deze link', url);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(() => delenToast('Link gekopieerd'), handmatig);
  else handmatig();
}

function deelTraining() {
  const t = trainingen[currentTrainingIdx];
  if (!t || !t.id) return;
  delenDoe(delenUrl('t', t.id), t.naam || 'Training');
}

function deelOefUitTraining(idx) {
  const t = trainingen[currentTrainingIdx], o = t && t.oefeningen && t.oefeningen[idx];
  if (!t || !t.id || !o) return;
  delenDoe(delenUrl('t', t.id, idx), o.naam || 'Oefening');
}

function deelOefView() { deelOefUitTraining(currentOefIdx); }

function deelBibView() {
  const o = bibliotheek[currentLibIdx];
  if (!o || !o.id) return;
  delenDoe(delenUrl('o', o.id), o.naam || 'Oefening');
}

function deelTm() {
  if (document.getElementById('tm-tab-detail').classList.contains('active')) deelTraining();
  else deelOefUitTraining(tmOefIdx);
}

let _delen = null;
(function () {
  const m = location.hash.match(/^#delen=(t|o|a):([^:]+)(?::(\d+))?$/);
  if (!m) return;
  _delen = { soort: m[1], id: decodeURIComponent(m[2]), idx: m[3] !== undefined ? +m[3] : null, getoond: false };
  document.body.classList.add('delen-modus');
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-delen'));
  setTimeout(() => {
    if (!_delen.getoond) document.getElementById('delen-inhoud').innerHTML = '<div class="empty">Kon dit niet laden. Controleer de verbinding of de link.</div>';
  }, 12000);
})();

function delenHtmlOef(o, nr) {
  const meta = [o.cat ? tkEsc(o.cat) : '', (o.dur && o.dur !== '?') ? tkEsc(o.dur) + ' min' : ''].filter(Boolean).join(' &middot; ');
  let h = '<div class="delen-oef"><h3>' + (nr ? nr + '. ' : '') + tkEsc(o.naam) + '</h3>' + (meta ? '<div class="delen-meta">' + meta + '</div>' : '');
  if (o.desc) h += '<div class="delen-desc">' + tkEsc(o.desc) + '</div>';
  if (tkHeeft(o.tekening)) h += tkWrapHtml(o.tekening, '', o.naam);
  if (o.url && /^https?:\/\//.test(o.url)) h += '<div style="margin-top:8px;"><a href="' + tkEsc(o.url) + '" target="_blank" rel="noopener" style="color:var(--rood);">Bekijk video of link</a></div>';
  const imgs = (o.imgs || []).filter(s => typeof s === 'string' && (s.indexOf('data:image/') === 0 || /^https:\/\//.test(s)));
  if (imgs.length) h += '<div class="delen-imgs">' + imgs.map(s => '<img src="' + tkEsc(s) + '" alt="">').join('') + '</div>';
  return h + '</div>';
}

function delenToon() {
  if (!_delen || _delen.getoond) return;
  const inh = document.getElementById('delen-inhoud');
  let t = null, o = null;
  const weg = (tekst) => { _delen.getoond = true; inh.innerHTML = '<div class="empty">' + tekst + '</div>'; };
  if (_delen.soort === 'a') { delenToonTactiek(inh, weg); return; }
  if (_delen.soort === 't') {
    if (!window._ldT) return;
    t = trainingen.find(x => x.id === _delen.id);
    if (!t) return weg('Deze training bestaat niet meer.');
    if (_delen.idx !== null) { o = (t.oefeningen || [])[_delen.idx]; if (!o) return weg('Deze oefening bestaat niet meer.'); }
  } else {
    if (!window._ldB) return;
    o = bibliotheek.find(x => x.id === _delen.id);
    if (!o) return weg('Deze oefening bestaat niet meer.');
  }
  _delen.getoond = true;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-delen'));
  if (t && _delen.idx === null) {
    const mins = (t.oefeningen || []).reduce((s, x) => s + (parseInt(x.dur) || 0), 0);
    document.title = (t.naam || 'Training') + ' | Candia \'66';
    inh.innerHTML = '<h2 style="font-size:20px;margin-bottom:4px;">' + tkEsc(t.naam) + '</h2><div class="delen-meta" style="margin-bottom:12px;">' + tkEsc(t.dag || '') + (t.datum ? ' &middot; ' + tkEsc(formatDatum(t.datum)) : '') + (mins ? ' &middot; ' + mins + ' min' : '') + '</div>' +
      ((t.oefeningen || []).length ? t.oefeningen.map((x, i) => delenHtmlOef(x, i + 1)).join('') : '<div class="empty">Geen oefeningen</div>');
  } else {
    document.title = (o.naam || 'Oefening') + ' | Candia \'66';
    inh.innerHTML = delenHtmlOef(o, 0);
  }
}

