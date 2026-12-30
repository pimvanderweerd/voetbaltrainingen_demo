// export.js: Export naar GIF en MP4
// ---- Export naar GIF en MP4 ----
let _tkExp = null;

function tkSvgNaarImg(s) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('De tekening kon niet worden omgezet.')); };
    img.src = url;
  });
}

function tkExpFont(px, vet) { return (vet ? '700 ' : '400 ') + px + "px 'Barlow Condensed', 'Barlow', sans-serif"; }

function tkWrapRegels(ctx, tekst, maxB, maxR) {
  const woorden = String(tekst || '').split(/\s+/).filter(Boolean), regels = [];
  let r = '';
  woorden.forEach(w => {
    const t = r ? r + ' ' + w : w;
    if (!r || ctx.measureText(t).width <= maxB) r = t; else { regels.push(r); r = w; }
  });
  if (r) regels.push(r);
  if (regels.length > maxR) { regels.length = maxR; regels[maxR - 1] = regels[maxR - 1].replace(/\s*\S*$/, '') + '…'; }
  return regels;
}

function tkTopPlan(ctx, w, titel, v, toonVar) {
  const u = w / 26, pad = Math.round(u * 0.7);
  const f1 = Math.round(u * 1.3), f2 = Math.round(u * 1.0);
  const regels = [];
  const voeg = (tekst, px, vet, kleur, maxR) => {
    ctx.font = tkExpFont(px, vet);
    tkWrapRegels(ctx, tekst, w - 2 * pad, maxR).forEach(r => regels.push({ t: r, px: px, vet: vet, kleur: kleur }));
  };
  if (titel) voeg(titel, f1, true, '#ffffff', 2);
  if (toonVar && v.naam) voeg(v.naam, f2, true, '#FFD400', 1);
  return { regels: regels, pad: pad, h: regels.length ? pad * 2 + regels.reduce((s, r) => s + Math.round(r.px * 1.3), 0) : 0 };
}

function tkBotPlan(ctx, w, v, uitleg) {
  const u = w / 26, pad = Math.round(u * 0.7);
  const f2 = Math.round(u * 1.05), f3 = Math.round(u * 0.9), f4 = Math.round(u * 0.7);
  const regels = [];
  const voeg = (tekst, px, vet, kleur, maxR) => {
    ctx.font = tkExpFont(px, vet);
    tkWrapRegels(ctx, tekst, w - 2 * pad, maxR).forEach(r => regels.push({ t: r, px: px, vet: vet, kleur: kleur }));
  };
  if (uitleg !== undefined) { if (uitleg) voeg(uitleg, f2, false, '#ffffff', 4); }
  else if (v.tekst) voeg(v.tekst, f3, false, '#ffffff', 3);
  regels.push({ t: "S.V. Candia '66", px: f4, vet: true, kleur: 'rgba(255,255,255,0.65)' });
  return { regels: regels, pad: pad, h: pad * 2 + regels.reduce((s, r) => s + Math.round(r.px * 1.3), 0) };
}

function tkBalkTeken(ctx, plan, y0, y1, w, kleur) {
  if (y1 <= y0) return;
  ctx.fillStyle = kleur;
  ctx.fillRect(0, y0, w, y1 - y0);
  ctx.textBaseline = 'top';
  let y = y0 + plan.pad;
  plan.regels.forEach(r => {
    ctx.font = tkExpFont(r.px, r.vet);
    ctx.fillStyle = r.kleur;
    ctx.fillText(r.t, plan.pad, y);
    y += Math.round(r.px * 1.3);
  });
}

function tkPalet(samples) {
  const cnt = new Float64Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768);
  samples.forEach(d => {
    for (let i = 0; i < d.length; i += 4) {
      const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
      cnt[k]++; sr[k] += d[i]; sg[k] += d[i + 1]; sb[k] += d[i + 2];
    }
  });
  const items = [];
  for (let k = 0; k < 32768; k++) if (cnt[k]) items.push({ n: cnt[k], r: sr[k] / cnt[k], g: sg[k] / cnt[k], b: sb[k] / cnt[k] });
  const assen = ['r', 'g', 'b'];
  const meet = (b) => {
    const mn = [255, 255, 255], mx = [0, 0, 0];
    let tot = 0;
    b.forEach(x => { tot += x.n; assen.forEach((a, i) => { if (x[a] < mn[i]) mn[i] = x[a]; if (x[a] > mx[i]) mx[i] = x[a]; }); });
    const rg = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
    const m = Math.max(rg[0], rg[1], rg[2]);
    return { tot: tot, as: rg.indexOf(m), prio: b.length > 1 ? tot * m : -1 };
  };
  let boxes = [{ b: items, m: meet(items) }];
  while (boxes.length < 255) {
    let bi = -1, best = 0;
    boxes.forEach((x, i) => { if (x.m.prio > best) { best = x.m.prio; bi = i; } });
    if (bi < 0) break;
    const bx = boxes[bi], key = assen[bx.m.as];
    const b = bx.b.slice().sort((p, q) => p[key] - q[key]);
    let acc = 0, cut = 1;
    for (let i = 0; i < b.length; i++) { acc += b[i].n; if (acc >= bx.m.tot / 2) { cut = Math.min(Math.max(i + 1, 1), b.length - 1); break; } }
    const l = b.slice(0, cut), r = b.slice(cut);
    boxes.splice(bi, 1, { b: l, m: meet(l) }, { b: r, m: meet(r) });
  }
  const pal = new Uint8Array(768), pc = [];
  boxes.forEach((x, i) => {
    let n = 0, r = 0, g = 0, bl = 0;
    x.b.forEach(it => { n += it.n; r += it.r * it.n; g += it.g * it.n; bl += it.b * it.n; });
    n = n || 1;
    pc.push([r / n, g / n, bl / n]);
    pal[i * 3] = Math.round(r / n); pal[i * 3 + 1] = Math.round(g / n); pal[i * 3 + 2] = Math.round(bl / n);
  });
  const lut = new Uint8Array(32768);
  for (let k = 0; k < 32768; k++) {
    const r = ((k >> 10) & 31) * 8 + 4, g = ((k >> 5) & 31) * 8 + 4, b = (k & 31) * 8 + 4;
    let bj = 0, bd = 1e12;
    for (let j = 0; j < pc.length; j++) {
      const dr = pc[j][0] - r, dg = pc[j][1] - g, db = pc[j][2] - b, dd = dr * dr + dg * dg + db * db;
      if (dd < bd) { bd = dd; bj = j; }
    }
    lut[k] = bj;
  }
  return { pal: pal, lut: lut };
}

function tkIndex(d, lut) {
  const n = d.length >> 2, o = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) o[i] = lut[((d[j] >> 3) << 10) | ((d[j + 1] >> 3) << 5) | (d[j + 2] >> 3)];
  return o;
}

function tkLzw(idx) {
  const clear = 256, eoi = 257, out = [];
  let cur = 0, shift = 0, size = 9, next = 258, table = new Map();
  const emit = (code) => {
    cur |= code << shift; shift += size;
    while (shift >= 8) { out.push(cur & 255); cur >>>= 8; shift -= 8; }
  };
  emit(clear);
  let ib = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = (ib << 8) | k, hit = table.get(key);
    if (hit === undefined) {
      emit(ib);
      if (next === 4096) { emit(clear); next = 258; size = 9; table = new Map(); }
      else { if (next >= (1 << size)) size++; table.set(key, next++); }
      ib = k;
    } else ib = hit;
  }
  emit(ib); emit(eoi);
  if (shift > 0) out.push(cur & 255);
  return out;
}

function tkGifSchrijver(w, h, pal) {
  const o = [];
  const w16 = (n) => { o.push(n & 255, (n >> 8) & 255); };
  'GIF89a'.split('').forEach(ch => o.push(ch.charCodeAt(0)));
  w16(w); w16(h); o.push(0xF7, 0, 0);
  for (let i = 0; i < 768; i++) o.push(pal[i] || 0);
  o.push(0x21, 0xFF, 0x0B);
  'NETSCAPE2.0'.split('').forEach(ch => o.push(ch.charCodeAt(0)));
  o.push(3, 1, 0, 0, 0);
  let prev = null;
  return {
    voegToe: function (idx, delay) {
      let x0 = 0, y0 = 0, fw = w, fh = h, data = idx;
      if (prev) {
        let minx = w, miny = h, maxx = -1, maxy = -1;
        for (let y = 0; y < h; y++) {
          const r = y * w;
          for (let x = 0; x < w; x++) {
            if (idx[r + x] !== prev[r + x]) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
          }
        }
        if (maxx < 0) { fw = 1; fh = 1; data = new Uint8Array([255]); }
        else {
          x0 = minx; y0 = miny; fw = maxx - minx + 1; fh = maxy - miny + 1;
          data = new Uint8Array(fw * fh);
          for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
            const a = (y0 + y) * w + x0 + x;
            data[y * fw + x] = idx[a] === prev[a] ? 255 : idx[a];
          }
        }
      }
      o.push(0x21, 0xF9, 4, (1 << 2) | (prev ? 1 : 0), delay & 255, (delay >> 8) & 255, 255, 0);
      o.push(0x2C); w16(x0); w16(y0); w16(fw); w16(fh); o.push(0);
      o.push(8);
      const z = tkLzw(data);
      for (let i = 0; i < z.length; i += 255) {
        const n = Math.min(255, z.length - i);
        o.push(n);
        for (let j = 0; j < n; j++) o.push(z[i + j]);
      }
      o.push(0);
      prev = idx;
    },
    klaar: function () { o.push(0x3B); return new Uint8Array(o); }
  };
}

async function tkExport(t, o) {
  const fmt = o.fmt, alle = !!o.alle, vs = alle ? t.varianten : [t.varianten[o.vi]];
  const maxW = fmt === 'gif' ? 480 : 720, maxH = fmt === 'gif' ? 560 : 800, fps = fmt === 'gif' ? 20 : 24;
  const d = tkDim(vs[0].veld), s = Math.min(maxW / d.w, maxH / d.h);
  const fw = Math.max(16, Math.round(d.w * s / 16) * 16), fh = Math.round(d.h * fw / d.w / 2) * 2;
  try { if (document.fonts && document.fonts.load) { await document.fonts.load(tkExpFont(20, true)); await document.fonts.load(tkExpFont(20, false)); } } catch (e) {}
  const cv = document.createElement('canvas');
  const tmp = document.createElement('canvas').getContext('2d');
  const toonVar = t.varianten.length > 1;
  const tops = vs.map(v => tkTopPlan(tmp, fw, t.titel, v, toonVar));
  const topH = Math.max.apply(null, tops.map(p => p.h));
  const plans = vs.map(v => v.frames.some(f => String(f.uitleg || '').trim())
    ? v.frames.map(f => tkBotPlan(tmp, fw, v, String(f.uitleg || '').trim()))
    : [tkBotPlan(tmp, fw, v)]);
  const H = Math.ceil((topH + fh + Math.max.apply(null, plans.reduce((acc, ps) => acc.concat(ps), []).map(p => p.h))) / 16) * 16;
  cv.width = fw; cv.height = H;
  const ctx = cv.getContext('2d', fmt === 'gif' ? { willReadFrequently: true } : undefined);
  const schaal = o.traag ? 0.5 : 1, lussen = (fmt === 'gif' || alle) ? 1 : 2;
  const lijst = [];
  vs.forEach((v, k) => {
    if (v.frames.length < 2) { lijst.push({ k: k, ms: 0, n: Math.round(3 * fps) }); return; }
    const n = Math.round(tkCyclus(v) / schaal / 1000 * fps);
    for (let l = 0; l < lussen; l++) {
      for (let i = 0; i < n; i++) {
        const ms = i * (1000 / fps) * schaal, sg = tkSegment(v, ms), sleutel = sg.f === 0 ? l + ':' + sg.i : null, laatste = lijst[lijst.length - 1];
        if (sleutel && laatste && laatste.k === k && laatste.sleutel === sleutel) laatste.n++;
        else lijst.push({ k: k, ms: ms, n: 1, sleutel: sleutel });
      }
    }
  });
  const ser = new XMLSerializer();
  const svgs = vs.map(v => {
    const h = document.createElement('div');
    h.innerHTML = tekeningSvg(v, 0, false);
    const sv = h.firstChild;
    sv.setAttribute('width', fw); sv.setAttribute('height', fh);
    return sv;
  });
  let capK = '';
  const teken = async (e) => {
    if (o.stop) throw new Error('geannuleerd');
    const v = vs[e.k], sv = svgs[e.k];
    if (v.frames.length > 1) tkToonAlles(sv, v, e.ms);
    const fi = v.frames.length > 1 ? tkFrameIdx(v, e.ms) : 0;
    const img = await tkSvgNaarImg(ser.serializeToString(sv));
    const sl = e.k + ':' + fi;
    if (capK !== sl) {
      const pl = plans[e.k];
      tkBalkTeken(ctx, tops[e.k], 0, topH, fw, '#CC1719');
      tkBalkTeken(ctx, pl[fi] || pl[0], topH + fh, H, fw, '#222222');
      capK = sl;
    }
    ctx.drawImage(img, 0, topH, fw, fh);
  };
  if (fmt === 'gif') {
    const stap = Math.max(1, Math.floor(lijst.length / 10)), kies = [];
    for (let i = 0; i < lijst.length; i += stap) kies.push(i);
    vs.forEach((v, k) => { const i = lijst.findIndex(e => e.k === k); if (kies.indexOf(i) < 0) kies.push(i); });
    const samples = [], tot = lijst.length + kies.length;
    for (let j = 0; j < kies.length; j++) {
      await teken(lijst[kies[j]]);
      samples.push(ctx.getImageData(0, 0, fw, H).data);
      o.voortgang((j + 1) / tot);
    }
    const pl = tkPalet(samples), gif = tkGifSchrijver(fw, H, pl.pal);
    capK = '';
    for (let i = 0; i < lijst.length; i++) {
      await teken(lijst[i]);
      gif.voegToe(tkIndex(ctx.getImageData(0, 0, fw, H).data, pl.lut), lijst[i].n * Math.round(100 / fps));
      o.voortgang((kies.length + i + 1) / tot);
    }
    return new Blob([gif.klaar()], { type: 'image/gif' });
  }
  const basis = { width: fw, height: H, bitrate: 2000000, framerate: fps };
  let cfg = null;
  for (const codec of ['avc1.42001f', 'avc1.4d001f', 'avc1.64001f']) {
    const c = Object.assign({ codec: codec }, basis);
    let r = null;
    try { r = await VideoEncoder.isConfigSupported(c); } catch (e) {}
    if (r && r.supported) { cfg = c; break; }
  }
  if (!cfg) throw new Error('geen-mp4');
  const muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: fw, height: H }, fastStart: 'in-memory' });
  let fout = null;
  const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: (e) => { fout = e; } });
  enc.configure(cfg);
  let nr = 0;
  try {
    for (let i = 0; i < lijst.length; i++) {
      if (fout) throw fout;
      await teken(lijst[i]);
      for (let r = 0; r < lijst[i].n; r++) {
        const vf = new VideoFrame(cv, { timestamp: Math.round(nr * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(vf, { keyFrame: nr % 48 === 0 });
        vf.close(); nr++;
        while (enc.encodeQueueSize > 6) await new Promise(res => setTimeout(res, 10));
      }
      o.voortgang((i + 1) / lijst.length);
    }
    await enc.flush();
  } catch (e) {
    try { enc.close(); } catch (e2) {}
    throw e;
  }
  if (fout) throw fout;
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

function tkExpGrootte(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }

function tkExpSluit() {
  const ov = document.getElementById('tk-exp');
  if (_tkExp) { _tkExp.stop = true; if (_tkExp.url) URL.revokeObjectURL(_tkExp.url); _tkExp = null; }
  if (ov) ov.remove();
}

function tkExpOpen(t, vi) {
  if (document.getElementById('tk-exp')) return;
  const mp4ok = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined' && typeof Mp4Muxer !== 'undefined';
  const ov = document.createElement('div');
  ov.id = 'tk-exp';
  ov.innerHTML = '<div class="tk-exp-kaart"><h3>Opslaan als animatie</h3>' +
    '<div id="tk-exp-keuze">' +
    (t.varianten.length > 1 ? '<label class="tk-exp-rij"><input type="checkbox" id="tk-exp-alle"> ' + (t.tac ? "Alle scenario's" : 'Alle varianten') + ' achter elkaar</label>' : '') +
    '<label class="tk-exp-rij"><input type="checkbox" id="tk-exp-traag"> Halve snelheid</label>' +
    '<div class="tk-exp-knoppen"><button type="button" class="tk-btn" id="tk-exp-mp4"' + (mp4ok ? '' : ' disabled') + '>🎬 Video (MP4)</button><button type="button" class="tk-btn" id="tk-exp-gif">🖼 GIF</button></div>' +
    (mp4ok ? '' : '<div class="tk-hint">Deze browser kan geen MP4 maken. Kies GIF.</div>') + '</div>' +
    '<div id="tk-exp-bezig" style="display:none;"><div class="tk-exp-balk"><div id="tk-exp-vul"></div></div><div id="tk-exp-tekst" class="tk-hint">Bezig...</div><div class="tk-exp-knoppen"><button type="button" class="tk-btn" id="tk-exp-stop">Annuleren</button></div></div>' +
    '<div id="tk-exp-klaar" style="display:none;"></div>' +
    '<div class="tk-exp-knoppen"><button type="button" class="tk-btn" id="tk-exp-x">Sluiten</button></div></div>';
  document.body.appendChild(ov);
  const q = (id) => document.getElementById(id);
  q('tk-exp-x').onclick = tkExpSluit;
  const start = async (fmt) => {
    const alle = !!(q('tk-exp-alle') && q('tk-exp-alle').checked), traag = q('tk-exp-traag').checked;
    const st = _tkExp = { fmt: fmt, vi: vi, alle: alle, traag: traag, stop: false, url: null, voortgang: (f) => {
      q('tk-exp-vul').style.width = Math.round(f * 100) + '%';
      q('tk-exp-tekst').textContent = 'Bezig... ' + Math.round(f * 100) + '%';
    } };
    q('tk-exp-keuze').style.display = 'none'; q('tk-exp-bezig').style.display = 'block';
    q('tk-exp-stop').onclick = () => { st.stop = true; };
    try {
      const blob = await tkExport(t, st);
      st.url = URL.createObjectURL(blob);
      const basis = (t.titel || 'oefening') + (alle || t.varianten.length < 2 ? '' : '-' + (t.varianten[vi].naam || 'variant'));
      const naam = basis.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + (fmt === 'gif' ? '.gif' : '.mp4');
      const bestand = new File([blob], naam, { type: blob.type });
      q('tk-exp-bezig').style.display = 'none';
      const kl = q('tk-exp-klaar');
      kl.style.display = 'block';
      kl.innerHTML = (fmt === 'gif' ? '<img src="' + st.url + '" style="width:100%;border-radius:8px;">' : '<video src="' + st.url + '" controls loop muted playsinline autoplay style="width:100%;border-radius:8px;"></video>') +
        '<div class="tk-hint" style="margin:6px 0;">Klaar: ' + tkEsc(naam) + ' (' + tkExpGrootte(blob.size) + ')</div>' +
        '<div class="tk-exp-knoppen"><button type="button" class="tk-btn on" id="tk-exp-dl">⬇ Downloaden</button>' +
        ((navigator.canShare && navigator.canShare({ files: [bestand] })) ? '<button type="button" class="tk-btn" id="tk-exp-deel">↗ Delen</button>' : '') + '</div>';
      q('tk-exp-dl').onclick = () => { const a = document.createElement('a'); a.href = st.url; a.download = naam; document.body.appendChild(a); a.click(); a.remove(); };
      if (q('tk-exp-deel')) q('tk-exp-deel').onclick = () => { navigator.share({ files: [bestand], title: t.titel || 'Oefening' }).catch(() => {}); };
    } catch (err) {
      if (!document.getElementById('tk-exp')) return;
      q('tk-exp-bezig').style.display = 'none'; q('tk-exp-keuze').style.display = 'block';
      if (err && err.message === 'geannuleerd') return;
      const m = (err && err.message === 'geen-mp4') ? 'Deze browser kan hier geen MP4 van maken. Kies GIF.' : 'Het is niet gelukt: ' + ((err && err.message) || 'onbekende fout');
      alert(m);
    }
  };
  q('tk-exp-mp4').onclick = () => start('mp4');
  q('tk-exp-gif').onclick = () => start('gif');
}

function tkExpEditor() {
  const n = tkNorm(_tkAll);
  if (_tkModus === 'tac') {
    const a = tacHuidig(), s = a && a.situaties[_tacSit];
    n.titel = a ? a.naam + (s ? ': ' + s.naam : '') : '';
    n.tac = true;
  } else {
    const inp = document.getElementById('od-naam');
    n.titel = inp ? inp.value.trim() : '';
  }
  tkExpOpen(n, _tkVi);
}

