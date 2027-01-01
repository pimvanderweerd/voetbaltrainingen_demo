// app.js: Basis: state, schermen, bibliotheek, statistieken, weekoverzicht, trainingsmodus
// =============================================
// ALLE STATE EN UI FUNCTIES - geen module, dus
// direct beschikbaar als onclick handlers
// =============================================

const DAGEN = ['Maandag','Dinsdag','Woensdag','Donderdag','Vrijdag','Zaterdag','Zondag'];
const MAX_TIJD = {};
let SCHEMA = [];
// weekschema van het team: [{dag, duur, trainer}]
function zetSchema(lijst) {
  SCHEMA = [...lijst].sort((a,b) => DAGEN.indexOf(a.dag) - DAGEN.indexOf(b.dag));
  DAGEN.forEach(d => MAX_TIJD[d] = 90);
  SCHEMA.forEach(s => MAX_TIJD[s.dag] = s.duur);
}
zetSchema([{dag:'Maandag',duur:80},{dag:'Woensdag',duur:90}]);
const MAANDEN = ['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];

let trainingen = [];
let bibliotheek = [];
let currentLibIdx = -1;
let libEditMode = false;
let weekOffset = 0; // 0 = huidige/actieve week, 1 = volgende week, -1 = vorige week

const SPEELSTERS = Array.from({length: 16}, (_, i) => 'Speler ' + (i + 1));

// Startjaar = eerste seizoen waarin de speelster meetelt (seizoen loopt aug-jul)
const SPEELSTER_INTREDE = {
  'Speler 5':  2026,
  'Speler 16': 2026,
};

function getSpeelsters(seizoenStartjaar) {
  if (seizoenStartjaar === undefined || seizoenStartjaar === null) return SPEELSTERS;
  return SPEELSTERS.filter(function(naam) {
    var intrede = SPEELSTER_INTREDE[naam];
    return intrede === undefined || intrede <= seizoenStartjaar;
  });
}
let oefeningen = [], tempImgs = [];
let editIndex = -1, currentTrainingIdx = -1, currentOefIdx = -1;
let oefContext = 'training-form'; // 'training-form' of 'detail'
let historieOpen = false;
let lightboxImgs = [], lightboxIdx = 0;

// Firebase save/delete worden later ingesteld vanuit het module script
let _saveToFirebase = async (t) => { console.log('Firebase nog niet klaar'); };
let _deleteFromFirebase = async (id) => { console.log('Firebase nog niet klaar'); };

// ---- Datum helpers ----
function getNextWeekBounds() {
  const now = new Date(); now.setHours(0,0,0,0);
  const day = now.getDay(); // 0=zo,1=ma,2=di,3=wo,4=do,5=vr,6=za

  // Bepaal de basis-maandag zonder offset
  let monday;
  const laatste = DAGEN.indexOf(SCHEMA[SCHEMA.length-1].dag) + 1;
  if (day >= 1 && day <= laatste) {
    // Ma/di/wo → toon huidige week
    monday = new Date(now);
    monday.setDate(now.getDate() - (day - 1));
  } else {
    // Do/vr/za/zo → toon volgende week
    monday = new Date(now);
    monday.setDate(now.getDate() + 1);
    while (monday.getDay() !== 1) {
      monday.setDate(monday.getDate() + 1);
    }
  }

  // Pas weekOffset toe
  monday.setDate(monday.getDate() + (weekOffset * 7));

  return { nextMonday: monday };
}

function datumVan(dag) {
  const d = new Date(getNextWeekBounds().nextMonday);
  d.setDate(d.getDate() + DAGEN.indexOf(dag));
  return d;
}

function navigeerWeek(richting) {
  weekOffset += richting;
  renderOverzicht();
}

function getWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay()||7));
  return Math.ceil((((date - new Date(Date.UTC(date.getUTCFullYear(),0,1)))/86400000)+1)/7);
}

function isVolgendeWeek(datum, dag) {
  if (!datum) return false;
  const d = new Date(datum + 'T12:00:00');
  return d.toDateString() === datumVan(dag).toDateString();
}

function isInToekomst(datum) {
  if (!datum) return true;
  const today = new Date(); today.setHours(0,0,0,0);
  return new Date(datum + 'T12:00:00') > today;
}

function formatDatum(datum) {
  if (!datum) return '';
  const d = new Date(datum + 'T12:00:00');
  return `${d.getDate()} ${MAANDEN[d.getMonth()]} ${d.getFullYear()}`;
}

function defaultNaam(datum) {
  return datum ? `Training ${formatDatum(datum)}` : 'Nieuwe training';
}

function updateNaamFromDatum() {
  const datum = document.getElementById('f-datum').value;
  const naam = document.getElementById('f-naam').value;
  if (!naam || naam.startsWith('Training ') || naam === 'Nieuwe training') {
    document.getElementById('f-naam').value = defaultNaam(datum);
  }
}

function onDatumChange() {
  const datum = document.getElementById('f-datum').value;
  const hint = document.getElementById('datum-hint');
  document.getElementById('f-datum').classList.remove('error');
  if (datum && !isInToekomst(datum)) {
    hint.textContent = 'Datum in het verleden — training verschijnt in de historie';
    hint.style.color = '#888';
    hint.classList.add('show');
  } else {
    hint.classList.remove('show');
  }
  updateNaamFromDatum();
}

// ---- Lightbox ----








// ---- Lightbox ----
function openLightbox(imgs, idx) {
  lightboxImgs = Array.isArray(imgs) ? imgs : [];
  lightboxIdx = idx || 0;
  updateLightbox();
  document.getElementById('lightbox').classList.add('open');
}
function updateLightbox() {
  document.getElementById('lightbox-img').src = lightboxImgs[lightboxIdx] || '';
  document.getElementById('lightbox-counter').textContent =
    lightboxImgs.length > 1 ? `${lightboxIdx+1} / ${lightboxImgs.length}` : '';
}
function closeLightbox() { document.getElementById('lightbox').classList.remove('open'); }
function lightboxNav(dir) {
  if (!lightboxImgs.length) return;
  lightboxIdx = (lightboxIdx + dir + lightboxImgs.length) % lightboxImgs.length;
  updateLightbox();
}

// ---- Tijd ----
function getOefeningenMins() { return oefeningen.reduce((s,o)=>s+(parseInt(o.dur)||0),0); }
function getTotalMins(dag) {
  return trainingen.filter(t=>t.dag===dag && isVolgendeWeek(t.datum, dag))
    .flatMap(t=>t.oefeningen).reduce((s,o)=>s+(parseInt(o.dur)||0),0);
}
function updateFormTimeHint() {
  const dag = document.getElementById('f-dag')?.value||'Woensdag';
  const max=MAX_TIJD[dag], used=getOefeningenMins();
  const el=document.getElementById('form-time-hint');
  if (!el) return;
  if (!used) { el.textContent=`max ${max} min`; el.style.color='#aaa'; return; }
  const rest=max-used;
  if (rest<0) { el.textContent=`${used} min — ${Math.abs(rest)} te lang!`; el.style.color='#BA7517'; }
  else if (rest===0) { el.textContent=`${used}/${max} min — vol`; el.style.color='#3B6D11'; }
  else { el.textContent=`${used}/${max} min — nog ${rest} min`; el.style.color='#888'; }
}

// ---- Scherm navigatie ----
let _suppressHistoryPush = false;

function showScreen(name, historyState) {
  document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active', s.id==='screen-'+name));
  if (!_suppressHistoryPush) {
    const state = historyState || { screen: name };
    history.pushState(state, '', '');
  }
}

function showMainTab(tab, pushHistory) {
  document.getElementById('tab-overzicht').style.display=tab==='overzicht'?'':'none';
  document.getElementById('tab-nieuw').style.display=tab==='nieuw'?'':'none';
  document.getElementById('tab-bibliotheek').style.display=tab==='bibliotheek'?'':'none';
  document.getElementById('tab-speelsters').style.display=tab==='speelsters'?'':'none';
  document.querySelectorAll('.tab').forEach(t => {
    const onclick = t.getAttribute('onclick') || '';
    t.classList.toggle('active', onclick.includes("'"+tab+"'"));
  });
  if (tab==='overzicht') renderOverzicht();
  if (tab==='nieuw') updateFormTimeHint();
  if (tab==='bibliotheek') { renderBibliotheek(); tacRenderLijst(); bibToon(); }
  if (tab==='speelsters') renderSpeelsterTab();
  if (pushHistory !== false && !_suppressHistoryPush) {
    history.pushState({ screen: 'overzicht', tab }, '', '');
  }
}

function goBack() { showScreen('overzicht'); renderOverzicht(); }

// Herstel een opgeslagen navigatiestaat (gebruikt door popstate)
function _herstelState(state) {
  if (typeof _tkModus !== 'undefined' && _tkModus === 'tac' && document.getElementById('screen-tekening').classList.contains('active')) {
    if (tacDirty() && !confirm('Wijzigingen weggooien?')) { history.pushState({ screen: 'tekening' }, '', ''); return; }
    tacEditorSluit();
    _suppressHistoryPush = true; tacRenderDetail(); showScreen('tactiek-detail'); _suppressHistoryPush = false;
    return;
  }
  if (!state) {
    _suppressHistoryPush = true;
    showScreen('overzicht');
    showMainTab('overzicht', false);
    _suppressHistoryPush = false;
    return;
  }
  _suppressHistoryPush = true;
  try {
    if (state.screen === 'overzicht') {
      showScreen('overzicht');
      showMainTab(state.tab || 'overzicht', false);
    } else if (state.screen === 'training' && state.idx !== undefined) {
      openTraining(state.idx);
    } else if (state.screen === 'trainingsmodus' && state.idx !== undefined) {
      openTrainingsmodus(state.idx, state.fromScreen);
    } else if (state.screen === 'statistieken') {
      renderStatistieken();
      showScreen('statistieken');
    } else if (state.screen === 'speelster' && state.naam) {
      openSpeelsterDetail(state.naam);
    } else if (state.screen === 'tactiek-detail' && state.id) {
      _tacId = state.id; tacRenderDetail(); showScreen('tactiek-detail');
    } else if (state.screen === 'tactiek-form') {
      if (tacHuidig()) { tacRenderDetail(); showScreen('tactiek-detail'); } else { showScreen('overzicht'); showMainTab('bibliotheek', false); }
    } else if (state.screen === 'bib-view' && state.idx !== undefined) {
      openLibOefView(state.idx);
    } else if (state.screen === 'oefening-view' && state.oefIdx !== undefined) {
      if (state.trainingIdx !== undefined) currentTrainingIdx = state.trainingIdx;
      openOefeningView(state.oefIdx);
    } else {
      showScreen('overzicht');
      showMainTab('overzicht', false);
    }
  } finally {
    _suppressHistoryPush = false;
  }
}

window.addEventListener('popstate', e => {
  if (_tkSkip) { _tkSkip = false; return; }
  if (document.getElementById('tk-full')) { tkFullDicht(false); return; }
  _herstelState(e.state);
});

// Zet beginstate zodat er altijd iets te poppen is
history.replaceState({ screen: 'overzicht', tab: 'overzicht' }, '', '');

// ---- Bibliotheek ----
function renderBibliotheek() {
  const el = document.getElementById('bib-list');
  if (!el) return;
  const zoek = (document.getElementById('bib-zoek')?.value||'').toLowerCase();
  const cat = document.getElementById('bib-cat')?.value||'';
  let items = bibliotheek.filter(inTab);
  if (zoek) items = items.filter(o=>o.naam.toLowerCase().includes(zoek)||(o.desc||'').toLowerCase().includes(zoek));
  if (cat) items = items.filter(o=>o.cat===cat);
  if (!items.length) { el.innerHTML='<div class="empty" style="padding:1rem 0;">Nog geen oefeningen in de bibliotheek</div>'; return; }
  el.innerHTML = items.map(o => {
    const idx = bibliotheek.indexOf(o);
    const catBadge = o.cat ? `<span style="font-size:11px;color:#3B6D11;background:#EAF3DE;padding:2px 6px;border-radius:99px;">${o.cat}</span>` : '';
    const thumb = tkThumb(o, 44);
    return `<div class="oef-detail-card" onclick="openLibOefView(${idx})">
      <div class="oef-row">${thumb}<div style="flex:1;">
        <div class="oef-title">${o.naam}</div>
        <div class="oef-sub" style="margin-top:3px;">${o.dur} min ${catBadge}</div>
        ${o.desc?`<div class="oef-desc-preview" style="margin-top:4px;">${o.desc}</div>`:''}
      </div></div>
    </div>`;
  }).join('');
}

function openLibOefView(idx) {
  currentLibIdx = idx;
  const o = bibliotheek[idx];
  document.getElementById('bib-view-title').textContent = o.naam;
  const lbl = t=>`<span style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">${t}</span>`;
  const val = (v,ph)=>`<div style="font-size:15px;color:${v?'#1a1a1a':'#bbb'};margin-top:2px;">${v||ph}</div>`;
  let html = '';
  html += `<div style="margin-bottom:12px;">${lbl('Categorie')}${val(o.cat,'Geen categorie')}</div>`;
  html += `<div style="margin-bottom:12px;">${lbl('Duur')}${val(o.dur?o.dur+' minuten':'','Niet ingevuld')}</div>`;
  html += `<div style="margin-bottom:12px;">${lbl('Omschrijving')}<div style="font-size:15px;color:${o.desc?'#333':'#bbb'};line-height:1.7;margin-top:4px;word-break:break-word;white-space:pre-wrap;">${o.desc||'Geen omschrijving'}</div></div>`;
  document.getElementById('bib-view-meta').innerHTML = html;
  document.getElementById('bib-view-desc').innerHTML = tekeningHtml(o);
  const ytId = getYouTubeId(o.url);
  if (ytId) {
    document.getElementById('bib-view-link').innerHTML=`<div style="margin-bottom:12px;">${lbl('Video')}<div style="margin-top:6px;background:#FF0000;border-radius:8px;display:flex;align-items:center;justify-content:center;min-height:80px;cursor:pointer;" onclick="window.open('${o.url}','_blank')"><svg viewBox="0 0 90 20" width="90" height="20" fill="white"><path d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324ZM11.4253 14.2854V5.71461L18.8477 10.0013L11.4253 14.2854Z"/></svg><span style="color:white;font-size:14px;margin-left:8px;font-family:inherit;">Bekijk op YouTube</span></div></div>`;
  } else if (o.url) {
    document.getElementById('bib-view-link').innerHTML=`<div style="margin-bottom:12px;">${lbl('Link')}<div style="margin-top:4px;"><a href="${o.url}" class="oef-link" target="_blank">Bekijk video / website</a></div></div>`;
  } else { document.getElementById('bib-view-link').innerHTML=''; }
  const imgs=o.imgs&&o.imgs.length?o.imgs:[];
  document.getElementById('bib-view-imgs').innerHTML=imgs.length?`<div style="margin-bottom:12px;"><div class="oef-img-grid-large">${imgs.map((src,si)=>`<img src="${src}" onclick="openLightbox(bibliotheek[${idx}].imgs,${si})" />`).join('')}</div></div>`:'';
  renderOpmerkingen(idx);
  updateDefaultOefeningBtn();
  showScreen('bib-view', { screen: 'bib-view', idx });
}

function openNieuweLibOef() {
  libEditMode = false; currentLibIdx = -1;
  oefContext = 'bibliotheek';
  loadOefeningForm(null, 'Nieuwe bibliotheek oefening');
  document.getElementById('btn-ook-in-lib').style.display='none';
  document.getElementById('oef-back-btn').onclick=()=>{ showScreen('overzicht'); showMainTab('bibliotheek'); };
  document.getElementById('oef-cancel-btn').onclick=()=>{ showScreen('overzicht'); showMainTab('bibliotheek'); };
  showScreen('oefening-edit');
}

function openEditLibOef(idx) {
  libEditMode = true; currentLibIdx = idx;
  oefContext = 'bibliotheek';
  loadOefeningForm(bibliotheek[idx], 'Oefening bewerken');
  document.getElementById('btn-ook-in-lib').style.display='none';
  document.getElementById('oef-back-btn').onclick=()=>openLibOefView(idx);
  document.getElementById('oef-cancel-btn').onclick=()=>openLibOefView(idx);
  showScreen('oefening-edit');
}

function saveOefeningEnBibliotheek() {
  const naam=document.getElementById('od-naam').value.trim();
  if (!naam) { alert('Vul een naam in'); return; }
  const o={ naam, cat:document.getElementById('od-cat').value, dur:document.getElementById('od-dur').value.trim()||'?', desc:document.getElementById('od-desc').value.trim(), url:document.getElementById('od-url').value.trim(), imgs:[...tempImgs], tekening:tempTekening?JSON.parse(JSON.stringify(tempTekening)):null };
  if(currentOefIdx>=0) oefeningen[currentOefIdx]=o; else oefeningen.push(o);
  renderOefFormList();
  window._saveLibToFirebase({...o});
  showScreen('overzicht'); showMainTab('nieuw');
}

async function verwijderLibOef(idx) {
  if (!confirm('Oefening verwijderen uit bibliotheek?')) return;
  await window._deleteLibFromFirebase(bibliotheek[idx].id);
  showScreen('overzicht'); showMainTab('bibliotheek');
}

// ---- Opmerkingen ----
function renderOpmerkingen(idx) {
  const el = document.getElementById('bib-opmerkingen-list');
  if (!el) return;
  const opm = (bibliotheek[idx].opmerkingen || []);
  if (!opm.length) {
    el.innerHTML = '<div class="empty" style="padding:4px 0 8px;">Nog geen opmerkingen</div>';
    return;
  }
  el.innerHTML = opm.map((item, i) => `
    <div style="background:var(--grijs-bg);border-radius:8px;padding:10px 12px;margin-bottom:8px;position:relative;">
      <div style="font-size:14px;color:var(--tekst);line-height:1.5;white-space:pre-wrap;word-break:break-word;padding-right:28px;">${item.tekst.replace(/</g,'&lt;')}</div>
      <div style="font-size:11px;color:var(--tekst-stil);margin-top:5px;">${item.datum}</div>
      <button onclick="verwijderOpmerking(${idx},${i})" style="position:absolute;top:8px;right:8px;background:none;border:none;cursor:pointer;color:var(--tekst-stil);font-size:18px;line-height:1;padding:2px 6px;" title="Verwijder">×</button>
    </div>`).join('');
}

async function voegOpmerkingToe() {
  const ta = document.getElementById('bib-nieuwe-opmerking');
  const tekst = ta.value.trim();
  if (!tekst) return;
  const o = bibliotheek[currentLibIdx];
  if (!o.opmerkingen) o.opmerkingen = [];
  const datum = new Date().toLocaleDateString('nl-NL', {day:'numeric', month:'long', year:'numeric'});
  o.opmerkingen.push({ tekst, datum });
  ta.value = '';
  try {
    await window._saveLibToFirebase(o);
    renderOpmerkingen(currentLibIdx);
    renderBibliotheek();
  } catch(e) { alert('Opslaan mislukt: ' + e.message); }
}

async function verwijderOpmerking(libIdx, opmIdx) {
  if (!confirm('Opmerking verwijderen?')) return;
  bibliotheek[libIdx].opmerkingen.splice(opmIdx, 1);
  try {
    await window._saveLibToFirebase(bibliotheek[libIdx]);
    renderOpmerkingen(libIdx);
    renderBibliotheek();
  } catch(e) { alert('Opslaan mislukt: ' + e.message); }
}
function terugVanuitEdit() {
  if (oefContext === 'detail') {
    openOefeningView(currentOefIdx);
  } else {
    showScreen('overzicht'); showMainTab('nieuw');
  }
}

function toggleHistorie() {
  historieOpen=!historieOpen;
  document.getElementById('historie-list').classList.toggle('open',historieOpen);
  document.getElementById('historie-arrow').textContent=historieOpen?'▴':'▾';
  if (historieOpen) renderHistorie();
}

// ---- Statistieken ----
// Seizoen loopt van 1 juli t/m 30 juni het jaar daarna
// seizoen '2025/2026' = startjaar 2025 → 2025-07-01 t/m 2026-06-30
function getSeizoenLabel(startjaar) {
  return startjaar + '/' + (startjaar + 1);
}
function getSeizoenStartjaar(datum) {
  if (!datum) return null;
  const d = new Date(datum + 'T12:00:00');
  const jaar = d.getFullYear();
  const maand = d.getMonth(); // 0-based; 6 = juli
  return maand >= 7 ? jaar : jaar - 1;
}
function getHuidigSeizoenStartjaar() {
  const nu = new Date();
  return nu.getMonth() >= 6 ? nu.getFullYear() : nu.getFullYear() - 1;
}
function getAfgelopenTrainingen(seizoenStartjaar) {
  // Alle trainingen die al geweest zijn; optioneel gefilterd op seizoen
  const afgelopen = trainingen.filter(t => t.datum && !isInToekomst(t.datum));
  if (seizoenStartjaar === undefined) {
    // Standaard: huidig seizoen
    const huidig = getHuidigSeizoenStartjaar();
    return afgelopen.filter(t => getSeizoenStartjaar(t.datum) === huidig)
      .sort((a,b) => b.datum.localeCompare(a.datum));
  }
  if (seizoenStartjaar === null) {
    // Alle trainingen (voor toekomstig gebruik)
    return afgelopen.sort((a,b) => b.datum.localeCompare(a.datum));
  }
  return afgelopen.filter(t => getSeizoenStartjaar(t.datum) === seizoenStartjaar)
    .sort((a,b) => b.datum.localeCompare(a.datum));
}
function getBeschikbareSeizoenStartjaren() {
  const afgelopen = trainingen.filter(t => t.datum && !isInToekomst(t.datum));
  const jaren = afgelopen.map(t => getSeizoenStartjaar(t.datum)).filter(j => j !== null);
  return [...new Set(jaren)].sort((a,b) => b - a);
}


// ---- Afmeldreden modal ----
let _redenCallback = null;
let _redenAnnuleerCallback = null;
let _toelichtingCallback = null;
let _gekozenReden = null;

function vraagAfmeldReden(naam, callback, annuleerCallback, toelichtingCallback) {
  _redenCallback = callback;
  _redenAnnuleerCallback = annuleerCallback || null;
  _toelichtingCallback = toelichtingCallback || null;
  document.getElementById("reden-modal-naam").textContent = naam + " afmelden \u2014 wat is de reden?";
  document.getElementById("reden-modal-overlay").classList.add("open");
}

function kiesRedenMet(reden) {
  _gekozenReden = reden;
  var wrap = document.getElementById('reden-toelichting-wrap');
  var label = document.getElementById('reden-toelichting-label');
  var input = document.getElementById('reden-toelichting-input');
  label.textContent = getRedenIcoon(reden) + ' ' + reden + ' — voeg optioneel een toelichting toe:';
  input.value = '';
  wrap.style.display = 'block';
  input.focus();
}

function bevestigRedenMet() {
  var toelichting = document.getElementById('reden-toelichting-input').value.trim();
  var reden = _gekozenReden;
  _gekozenReden = null;
  document.getElementById('reden-toelichting-wrap').style.display = 'none';
  document.getElementById("reden-modal-overlay").classList.remove("open");
  _resetModalUI();
  if (_toelichtingCallback) { _toelichtingCallback(reden, toelichting); _toelichtingCallback = null; }
  else if (_redenCallback) { _redenCallback(reden); }
  _redenCallback = null;
  _redenAnnuleerCallback = null;
}

function annuleerToelichtingWrap() {
  _gekozenReden = null;
  document.getElementById('reden-toelichting-wrap').style.display = 'none';
}

function kiesReden(reden) {
  document.getElementById("reden-modal-overlay").classList.remove("open");
  _resetModalUI();
  if (_redenCallback) { _redenCallback(reden); _redenCallback = null; }
  _redenAnnuleerCallback = null;
}

function _resetModalUI() {
  var andersWrap = document.getElementById('reden-anders-wrap');
  var andersBtn = document.getElementById('reden-anders-btn');
  var toelichtingWrap = document.getElementById('reden-toelichting-wrap');
  if (andersWrap) andersWrap.style.display = 'none';
  if (andersBtn) andersBtn.textContent = '✏️ Anders';
  if (toelichtingWrap) toelichtingWrap.style.display = 'none';
}

function sluitRedenModal() {
  document.getElementById("reden-modal-overlay").classList.remove("open");
  _resetModalUI();
  if (_redenAnnuleerCallback) { _redenAnnuleerCallback(); _redenAnnuleerCallback = null; }
  _redenCallback = null;
  _toelichtingCallback = null;
  _gekozenReden = null;
}

window.kiesReden = kiesReden;
window.kiesRedenMet = kiesRedenMet;
window.bevestigRedenMet = bevestigRedenMet;
window.annuleerToelichtingWrap = annuleerToelichtingWrap;
window.sluitRedenModal = sluitRedenModal;

function toggleAndersReden() {
  var wrap = document.getElementById('reden-anders-wrap');
  var btn = document.getElementById('reden-anders-btn');
  var open = wrap.style.display === 'none';
  wrap.style.display = open ? 'block' : 'none';
  btn.textContent = open ? '✕ Annuleren' : '✏️ Anders';
  if (open) {
    document.getElementById('reden-anders-input').value = '';
    document.getElementById('reden-anders-input').focus();
  }
}

function bevestigAndersReden() {
  var val = document.getElementById('reden-anders-input').value.trim();
  if (!val) { document.getElementById('reden-anders-input').focus(); return; }
  kiesReden('Anders: ' + val);
}

window.toggleAndersReden = toggleAndersReden;
window.bevestigAndersReden = bevestigAndersReden;
function openStatistieken() {
  renderStatistieken();
  showScreen('statistieken', { screen: 'statistieken' });
}

// ---- Statistieken tabs ----
let _statsTab = 'speler';
let _statsSeizoen = undefined; // undefined = huidig seizoen

function statsTab(tab) {
  _statsTab = tab;
  document.getElementById('stats-tab-speler').classList.toggle('active', tab === 'speler');
  document.getElementById('stats-tab-reden').classList.toggle('active', tab === 'reden');
  document.getElementById('stats-tab-opkomst').classList.toggle('active', tab === 'opkomst');
  document.getElementById('stats-tab-historie').classList.toggle('active', tab === 'historie');
  document.getElementById('stats-tab-profiel').classList.toggle('active', tab === 'profiel');
  if (tab === 'speler') renderSpelerStats();
  else if (tab === 'reden') renderRedenStats();
  else if (tab === 'opkomst') renderOpkomstStats();
  else if (tab === 'profiel') renderProfielStats();
  else renderHistorieStats();
}

function setBekijkSeizoen(startjaar) {
  _statsSeizoen = startjaar;
  _statsTab = 'speler';
  renderStatistieken();
}

function barKleur(pct) {
  if (pct >= 80) return '#2D8A4E';
  if (pct >= 60) return '#BA7517';
  return '#C0392B';
}

const REDEN_ICOON = { 'Blessure': '🤕', 'Ziek': '🤒', 'School': '📚', 'Werk': '💼', 'Vakantie / dagje weg': '✈️', 'Onbekend': '❓' };
const VASTE_REDENEN = ['Blessure', 'Ziek', 'School', 'Werk', 'Vakantie / dagje weg', 'Onbekend'];
function getRedenIcoon(reden) {
  if (!reden) return '?';
  if (REDEN_ICOON[reden]) return REDEN_ICOON[reden];
  if (reden.startsWith('Anders:')) return '✏️';
  return '?';
}

function renderStatistieken() {
  // Reset naar huidig seizoen als we de pagina openen
  if (_statsSeizoen === undefined || _statsSeizoen === getHuidigSeizoenStartjaar()) {
    _statsSeizoen = undefined;
  }
  const huidig = getHuidigSeizoenStartjaar();
  const seizoenTonen = _statsSeizoen !== undefined ? _statsSeizoen : huidig;
  const banner = document.getElementById('stats-seizoen-banner');
  if (banner) {
    if (_statsSeizoen !== undefined) {
      banner.innerHTML = '<span style="background:var(--grijs-bg);border-radius:99px;padding:3px 10px;font-size:12px;">📅 Seizoen ' + getSeizoenLabel(seizoenTonen) + ' &nbsp;<button onclick="setBekijkSeizoen(undefined)" style="background:none;border:none;color:var(--rood);cursor:pointer;font-size:12px;font-family:inherit;padding:0;margin-left:4px;">✕ Terug naar huidig</button></span>';
    } else {
      banner.innerHTML = '<span style="font-size:12px;">Huidig seizoen: <strong>' + getSeizoenLabel(huidig) + '</strong></span>';
    }
  }
  // Tab-knoppen zichtbaar/verborgen voor Historie
  const tabHistorie = document.getElementById('stats-tab-historie');
  if (tabHistorie) tabHistorie.style.display = _statsSeizoen !== undefined ? 'none' : '';
  if (_statsTab === 'reden') renderRedenStats();
  else if (_statsTab === 'opkomst') renderOpkomstStats();
  else if (_statsTab === 'historie') renderHistorieStats();
  else if (_statsTab === 'profiel') renderProfielStats();
  else renderSpelerStats();
}

function renderSpelerStats() {
  const el = document.getElementById('stats-content');
  const oud = getAfgelopenTrainingen(_statsSeizoen);
  const totaal = oud.length;
  if (!totaal) {
    el.innerHTML = '<div class="form-card"><p style="color:var(--tekst-zacht);font-size:14px;">Nog geen afgelopen trainingen om statistieken van te tonen.</p></div>';
    return;
  }
  const speelsters = getSpeelsters(_statsSeizoen);
  const stats = speelsters.map(naam => {
    const aantalAanwezig = oud.filter(t => (t.aanwezig || speelsters).includes(naam)).length;
    const aantalAfwezig = totaal - aantalAanwezig;
    const pct = Math.round((aantalAanwezig / totaal) * 100);
    return { naam, aantalAanwezig, aantalAfwezig, pct };
  }).sort((a,b) => b.pct - a.pct);

  const rijen = stats.map(function(s) {
    var afwezigSpan = s.aantalAfwezig > 0 ? '<span style="color:#C0392B;margin-left:6px;">' + s.aantalAfwezig + '× afwezig</span>' : '';
    return '<div onclick="openSpeelsterDetail(\'' + s.naam + '\')" style="margin-bottom:16px;cursor:pointer;">'
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:5px;">'
      + '<span style="font-size:15px;font-weight:700;color:var(--tekst);">' + s.naam + '</span>'
      + '<span style="font-size:12px;color:var(--tekst-zacht);">' + s.aantalAanwezig + '× aanwezig' + afwezigSpan + '</span>'
      + '</div>'
      + '<div style="background:var(--grijs-rand);border-radius:99px;height:8px;overflow:hidden;margin-bottom:3px;">'
      + '<div style="width:' + s.pct + '%;background:' + barKleur(s.pct) + ';height:8px;border-radius:99px;transition:width 0.3s;"></div>'
      + '</div>'
      + '<div style="font-size:11px;color:var(--tekst-zacht);">' + s.pct + '% aanwezig</div>'
      + '</div>';
  }).join('');

  el.innerHTML = '<div class="form-card">'
    + '<div style="font-size:12px;color:var(--tekst-zacht);margin-bottom:1rem;">Gebaseerd op <strong>' + totaal + '</strong> afgelopen training' + (totaal !== 1 ? 'en' : '') + '</div>'
    + rijen + '</div>';
}

function renderRedenStats() {
  const el = document.getElementById('stats-content');
  const oud = getAfgelopenTrainingen(_statsSeizoen);
  const REDENEN = VASTE_REDENEN;

  const alleAfmeldingen = [];
  oud.forEach(function(t) {
    const speelsters = getSpeelsters(_statsSeizoen);
    const aanwezig = t.aanwezig || speelsters;
    speelsters.filter(function(n) { return !aanwezig.includes(n); }).forEach(function(naam) {
      const reden = (t.afmeldRedenen && t.afmeldRedenen[naam]) || 'Onbekend';
      const toelichting = (t.afmeldToelichtingen && t.afmeldToelichtingen[naam]) || null;
      alleAfmeldingen.push({ reden: reden, toelichting: toelichting, naam: naam, datum: t.datum, dag: t.dag });
    });
  });

  if (!alleAfmeldingen.length) {
    el.innerHTML = '<div class="form-card"><p style="color:var(--tekst-zacht);font-size:14px;">Nog geen afmeldingen geregistreerd.</p></div>';
    return;
  }

  const totaalAfmeldingen = alleAfmeldingen.length;
  const alleRedenen = REDENEN.concat(
    alleAfmeldingen.map(function(a) { return a.reden; })
      .filter(function(r) { return r.startsWith('Anders:'); })
      .filter(function(r, i, arr) { return arr.indexOf(r) === i; })
  );
  const perReden = alleRedenen.map(function(reden) {
    const items = alleAfmeldingen.filter(function(a) { return a.reden === reden; });
    const perSpeler = {};
    items.forEach(function(a) {
      if (!perSpeler[a.naam]) perSpeler[a.naam] = { aantal: 0, toelichtingen: [] };
      perSpeler[a.naam].aantal++;
      if (a.toelichting) perSpeler[a.naam].toelichtingen.push(a.toelichting);
    });
    const spelerLijst = Object.entries(perSpeler).sort(function(a,b) { return b[1].aantal - a[1].aantal; });
    return { reden: reden, totaal: items.length, spelerLijst: spelerLijst };
  }).filter(function(r) { return r.totaal > 0; }).sort(function(a,b) { return b.totaal - a.totaal; });

  el.innerHTML = perReden.map(function(r, i) {
    const icoon = getRedenIcoon(r.reden);
    const pct = Math.round(r.totaal / totaalAfmeldingen * 100);
    const detailId = 'reden-detail-' + i;
    const spelerRijen = r.spelerLijst.map(function(entry) {
      const naam = entry[0], info = entry[1];
      const toelichtingTekst = info.toelichtingen.length
        ? '<div style="font-size:11px;color:var(--tekst-zacht);margin-top:2px;">' + info.toelichtingen.join(', ') + '</div>'
        : '';
      return '<div onclick="openSpeelsterDetail(\'' + naam + '\')" style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--grijs-rand);cursor:pointer;">'
        + '<div>'
        + '<span style="font-size:14px;color:var(--tekst);">' + naam + '</span>'
        + toelichtingTekst
        + '</div>'
        + '<span style="font-size:12px;color:var(--tekst-zacht);flex-shrink:0;margin-left:8px;">' + info.aantal + '×</span>'
        + '</div>';
    }).join('');

    return '<div class="form-card" style="margin-bottom:1rem;">'
      + '<div onclick="toggleRedenDetail(\'' + detailId + '\', this)" style="cursor:pointer;user-select:none;">'
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;">'
      + '<span style="font-family:&apos;Barlow Condensed&apos;,sans-serif;font-size:19px;font-weight:700;color:var(--tekst);">' + icoon + ' ' + r.reden + '</span>'
      + '<div style="display:flex;align-items:center;gap:8px;">'
      + '<span style="font-size:13px;color:var(--tekst-zacht);">' + r.totaal + '× &nbsp;<span style="color:var(--rood);font-weight:600;">' + pct + '%</span></span>'
      + '<span id="' + detailId + '-arrow" style="font-size:12px;color:var(--tekst-zacht);">▾</span>'
      + '</div>'
      + '</div>'
      + '<div style="background:var(--grijs-rand);border-radius:99px;height:6px;overflow:hidden;">'
      + '<div style="width:' + pct + '%;background:var(--rood);height:6px;border-radius:99px;transition:width 0.3s;"></div>'
      + '</div>'
      + '</div>'
      + '<div id="' + detailId + '" style="display:none;margin-top:10px;border-top:1px solid var(--grijs-rand);padding-top:4px;">'
      + spelerRijen
      + '</div>'
      + '</div>';
  }).join('');
}

function toggleRedenDetail(id, headerEl) {
  var detail = document.getElementById(id);
  var arrow = document.getElementById(id + '-arrow');
  if (!detail) return;
  var open = detail.style.display !== 'none';
  detail.style.display = open ? 'none' : 'block';
  if (arrow) arrow.textContent = open ? '▾' : '▴';
}
window.toggleRedenDetail = toggleRedenDetail;

function renderOpkomstStats() {
  const el = document.getElementById('stats-content');
  const oud = getAfgelopenTrainingen(_statsSeizoen).slice().reverse(); // chronologisch
  if (!oud.length) {
    el.innerHTML = '<div class="form-card"><p style="color:var(--tekst-zacht);font-size:14px;">Nog geen afgelopen trainingen.</p></div>';
    return;
  }
  const speelsters = getSpeelsters(_statsSeizoen);
  const totaal = speelsters.length;
  const aantallen = oud.map(function(t) {
    return (t.aanwezig || speelsters).filter(function(n) { return speelsters.includes(n); }).length;
  });
  const gem = Math.round(aantallen.reduce(function(a,b){return a+b;},0) / aantallen.length * 10) / 10;
  const max = Math.max.apply(null, aantallen);

  // Samenvatting bovenaan
  var html = '<div class="form-card" style="margin-bottom:1rem;text-align:center;">'
    + '<div style="font-size:13px;color:var(--tekst-zacht);margin-bottom:4px;">Gemiddelde opkomst</div>'
    + '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:52px;font-weight:700;color:var(--rood);line-height:1;">' + gem.toString().replace('.', ',') + '</div>'
    + '<div style="font-size:13px;color:var(--tekst-zacht);margin-top:2px;">van ' + totaal + ' spelers &nbsp;·&nbsp; ' + oud.length + ' trainingen</div>'
    + '</div>';

  // Per training balkjes
  html += '<div class="form-card">';
  html += '<div style="font-size:13px;font-weight:600;color:var(--tekst);margin-bottom:12px;">Per training</div>';
  html += oud.map(function(t, i) {
    const aantal = aantallen[i];
    const afwezig = speelsters.filter(function(n) { return !(t.aanwezig || speelsters).includes(n); });
    const pct = Math.round(aantal / totaal * 100);
    const kleur = aantal >= Math.round(totaal * 0.8) ? '#2D8653' : aantal >= Math.round(totaal * 0.6) ? '#E8A020' : '#C0392B';
    const dagLabel = t.dag.slice(0,2).toLowerCase();
    const datumLabel = t.datum ? (function(){
      var d = new Date(t.datum + 'T12:00:00');
      return d.getDate() + ' ' + MAANDEN[d.getMonth()].slice(0,3);
    })() : '';
    const detailId = 'opkomst-detail-' + i;

    // Redenen samenvatten
    var redenTelling = {};
    afwezig.forEach(function(naam) {
      var r = (t.afmeldRedenen && t.afmeldRedenen[naam]) || 'Onbekend';
      redenTelling[r] = (redenTelling[r] || 0) + 1;
    });
    var redenRijen = afwezig.length === 0
      ? '<div style="font-size:13px;color:#2D8653;padding:8px 0;">Iedereen aanwezig \uD83C\uDF89</div>'
      : '<div style="margin-bottom:6px;">'
        + Object.entries(redenTelling).sort(function(a,b){return b[1]-a[1];}).map(function(e) {
            return '<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;background:var(--grijs-bg);border-radius:99px;padding:3px 9px;margin:2px 3px 2px 0;">'
              + getRedenIcoon(e[0]) + ' ' + e[0] + ' <strong>' + e[1] + 'x</strong></span>';
          }).join('')
        + '</div>'
        + '<div style="font-size:12px;color:var(--tekst-zacht);">'
        + afwezig.map(function(naam) {
            var r = (t.afmeldRedenen && t.afmeldRedenen[naam]) || 'Onbekend';
            var toel = (t.afmeldToelichtingen && t.afmeldToelichtingen[naam]) || null;
            return getRedenIcoon(r) + ' ' + naam + (toel ? ' <span style="color:var(--tekst-zacht);">· ' + toel + '</span>' : '');
          }).join(' &nbsp; ')
        + '</div>';

    return '<div style="margin-bottom:7px;">'
      + '<div onclick="toggleRedenDetail(\'' + detailId + '\', this)" style="display:grid;grid-template-columns:80px 1fr 36px;align-items:center;gap:8px;cursor:pointer;padding:4px 0;border-radius:6px;">'
      + '<span style="font-size:12px;color:var(--tekst-zacht);">'
      + '<span style="background:' + (t.dag==='Maandag'?'#E6F1FB':'#EAF3DE') + ';color:' + (t.dag==='Maandag'?'#0C447C':'#3B6D11') + ';border-radius:99px;padding:1px 7px;font-size:11px;">' + dagLabel + '</span>'
      + ' ' + datumLabel
      + '</span>'
      + '<div style="background:var(--grijs-rand);border-radius:99px;height:10px;overflow:hidden;">'
      + '<div style="width:' + pct + '%;background:' + kleur + ';height:10px;border-radius:99px;transition:width 0.3s;"></div>'
      + '</div>'
      + '<span style="font-size:13px;font-weight:600;color:var(--tekst);text-align:right;">' + aantal + ' <span id="' + detailId + '-arrow" style="font-size:11px;color:var(--tekst-zacht);">▾</span></span>'
      + '</div>'
      + '<div id="' + detailId + '" style="display:none;background:var(--grijs-bg);border-radius:8px;padding:8px 10px;margin-bottom:4px;">'
      + redenRijen
      + '</div>'
      + '</div>';
  }).join('');
  html += '</div>';

  // Legenda
  html += '<div style="display:flex;gap:12px;margin-top:8px;padding:0 2px;font-size:12px;color:var(--tekst-zacht);">'
    + '<span><span style="display:inline-block;width:10px;height:10px;border-radius:99px;background:#2D8653;vertical-align:middle;margin-right:4px;"></span>≥80%</span>'
    + '<span><span style="display:inline-block;width:10px;height:10px;border-radius:99px;background:#E8A020;vertical-align:middle;margin-right:4px;"></span>60-79%</span>'
    + '<span><span style="display:inline-block;width:10px;height:10px;border-radius:99px;background:#C0392B;vertical-align:middle;margin-right:4px;"></span>&lt;60%</span>'
    + '</div>';

  // Trendgrafiek (alleen zinvol bij 3+ trainingen)
  if (oud.length >= 3) {
    const W = 320, H = 110, PAD = { t: 12, r: 12, b: 28, l: 28 };
    const gW = W - PAD.l - PAD.r;
    const gH = H - PAD.t - PAD.b;
    const n = oud.length;

    // Datapunten: aanwezigheids-percentage per training
    const punten = aantallen.map(function(a) { return Math.round(a / totaal * 100); });

    // Lineaire trendlijn via kleinste kwadraten
    var sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    punten.forEach(function(y, x) { sumX += x; sumY += y; sumXY += x*y; sumXX += x*x; });
    var slope = (n*sumXY - sumX*sumY) / (n*sumXX - sumX*sumX);
    var intercept = (sumY - slope*sumX) / n;
    var trend0 = intercept;
    var trend1 = slope*(n-1) + intercept;

    // Schaal: y-as altijd 0-100%
    function xPos(i) { return PAD.l + (i / (n-1)) * gW; }
    function yPos(v) { return PAD.t + gH - (v / 100) * gH; }

    // SVG punten en lijn
    var polyPoints = punten.map(function(v,i){ return xPos(i).toFixed(1)+','+yPos(v).toFixed(1); }).join(' ');

    // Kleur trendlijn: stijgend = groen (meer aanwezig), dalend = rood
    var trendKleur = slope > 0.5 ? '#2D8653' : slope < -0.5 ? '#C0392B' : '#888';
    var trendLabel = slope > 0.5 ? 'opkomst stijgt' : slope < -0.5 ? 'opkomst daalt' : 'stabiel';

    // Y-as labels: 0%, 50%, 100%
    var yLabels = [0, 50, 100].map(function(v) {
      return '<text x="' + (PAD.l-4) + '" y="' + (yPos(v)+4).toFixed(1) + '" text-anchor="end" font-size="9" fill="#aaa">' + v + '%</text>'
           + '<line x1="' + PAD.l + '" y1="' + yPos(v).toFixed(1) + '" x2="' + (W-PAD.r) + '" y2="' + yPos(v).toFixed(1) + '" stroke="#e0e0e0" stroke-width="1"/>';
    }).join('');

    // X-as labels: eerste, middelste, laatste datum
    var xLabelIndices = [0, Math.floor((n-1)/2), n-1];
    var xLabels = xLabelIndices.map(function(i) {
      var t2 = oud[i];
      var lbl = t2.datum ? (function(){
        var d = new Date(t2.datum + 'T12:00:00');
        return d.getDate() + ' ' + MAANDEN[d.getMonth()].slice(0,3);
      })() : '';
      return '<text x="' + xPos(i).toFixed(1) + '" y="' + (H-PAD.b+14) + '" text-anchor="middle" font-size="9" fill="#aaa">' + lbl + '</text>';
    }).join('');

    // Vlakkleur onder de lijn
    var areaPoints = punten.map(function(v,i){ return xPos(i).toFixed(1)+','+yPos(v).toFixed(1); }).join(' ')
      + ' ' + xPos(n-1).toFixed(1)+','+(PAD.t+gH) + ' ' + PAD.l+','+(PAD.t+gH);

    html += '<div class="form-card" style="margin-top:1rem;">'
      + '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">'
      + '<span style="font-size:13px;font-weight:600;color:var(--tekst);">Trend opkomst</span>'
      + '<span style="font-size:12px;background:var(--grijs-bg);border-radius:99px;padding:2px 10px;color:' + trendKleur + ';font-weight:600;">' + trendLabel + '</span>'
      + '</div>'
      + '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;" xmlns="http://www.w3.org/2000/svg">'
      + yLabels
      + xLabels
      + '<polygon points="' + areaPoints + '" fill="rgba(192,57,43,0.08)"/>'
      + '<polyline points="' + polyPoints + '" fill="none" stroke="#C0392B" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
      + '<line x1="' + xPos(0).toFixed(1) + '" y1="' + yPos(trend0).toFixed(1) + '" x2="' + xPos(n-1).toFixed(1) + '" y2="' + yPos(trend1).toFixed(1) + '" stroke="' + trendKleur + '" stroke-width="1.5" stroke-dasharray="5,3" opacity="0.7"/>'
      + punten.map(function(v,i){
          return '<circle cx="' + xPos(i).toFixed(1) + '" cy="' + yPos(v).toFixed(1) + '" r="3" fill="#C0392B"/>';
        }).join('')
      + '</svg>'
      + '<div style="font-size:11px;color:var(--tekst-zacht);margin-top:4px;">Stippellijn = trendlijn &nbsp;·&nbsp; elk punt = één training</div>'
      + '</div>';
  }

  el.innerHTML = html;
}
window.renderOpkomstStats = renderOpkomstStats;

function renderHistorieStats() {
  const el = document.getElementById('stats-content');
  const jaren = getBeschikbareSeizoenStartjaren();
  const huidig = getHuidigSeizoenStartjaar();
  const historisch = jaren.filter(function(j) { return j !== huidig; });
  if (!historisch.length) {
    el.innerHTML = '<div class="form-card"><p style="color:var(--tekst-zacht);font-size:14px;">Nog geen historische seizoenen beschikbaar. Geschiedenis wordt hier zichtbaar vanaf seizoen 2026/2027.</p></div>';
    return;
  }
  el.innerHTML = historisch.map(function(startjaar) {
    const trainingsInSeizoen = getAfgelopenTrainingen(startjaar);
    const aantalTrainingen = trainingsInSeizoen.length;
    // Gemiddelde aanwezigheid
    var totaalAanwezig = 0, totaalMogelijk = 0;
    trainingsInSeizoen.forEach(function(t) {
      const speelsters = getSpeelsters(startjaar);
      const aanw = (t.aanwezig || speelsters).length;
      totaalAanwezig += aanw;
      totaalMogelijk += speelsters.length;
    });
    const gemPct = totaalMogelijk ? Math.round(totaalAanwezig / totaalMogelijk * 100) : 0;
    return '<div class="form-card" style="margin-bottom:1rem;cursor:pointer;" onclick="setBekijkSeizoen(' + startjaar + ')">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">'
      + '<span style="font-family:&apos;Barlow Condensed&apos;,sans-serif;font-size:20px;font-weight:700;color:var(--tekst);">Seizoen ' + getSeizoenLabel(startjaar) + '</span>'
      + '<span style="font-size:13px;color:var(--tekst-zacht);">' + aantalTrainingen + ' training' + (aantalTrainingen !== 1 ? 'en' : '') + '</span>'
      + '</div>'
      + '<div style="font-size:13px;color:var(--tekst-zacht);margin-bottom:8px;">Gemiddelde aanwezigheid</div>'
      + '<div style="background:var(--grijs-rand);border-radius:99px;height:8px;overflow:hidden;margin-bottom:4px;">'
      + '<div style="width:' + gemPct + '%;background:' + barKleur(gemPct) + ';height:8px;border-radius:99px;transition:width 0.3s;"></div>'
      + '</div>'
      + '<div style="font-size:12px;color:var(--tekst-zacht);">' + gemPct + '% gemiddeld &nbsp;→ <span style="color:var(--rood);font-weight:600;">Bekijk details</span></div>'
      + '</div>';
  }).join('');
}
const SPEELSTER_PROFIEL = SPEELSTERS.map(naam => ({ naam, sterk: 'Voorbeeld sterk punt', beter: 'Voorbeeld verbeterpunt', ontwikkel: 'Voorbeeld ontwikkeldoel' }));

function renderProfielStats() {
  _renderSpeelsterKaarten(document.getElementById('stats-content'));
}

function renderSpeelsterTab() {
  _renderSpeelsterKaarten(document.getElementById('tab-speelsters-content'));
}

const PROFIEL_VELDEN = [
  ['sterk', '💪 Sterk in', 'Waar de speler zelf goed in zegt te zijn.'],
  ['beter', '🎯 Wil beter worden in', 'Waar de speler zelf beter in wil worden.'],
  ['ontwikkel', '📈 Ontwikkelen', 'Wat de trainers graag willen ontwikkelen.']
];
let _profielOpen = null; // naam van de speler die bewerkt wordt

function _veilig(t) {
  return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function _renderSpeelsterKaarten(el, forceer) {
  if (!el) return;
  // de 30 seconden-verversing mag een half ingevuld formulier niet wissen
  if (!forceer && el.querySelector('form')) return;
  el.innerHTML = SPEELSTER_PROFIEL.map(function(p, i) {
    const kop = '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:18px;font-weight:700;color:var(--tekst);">' + _veilig(p.naam) + '</div>';
    if (p.naam !== _profielOpen) {
      return '<div class="form-card" style="margin-bottom:0.75rem;">'
        + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' + kop
        + '<button class="btn-edit" onclick="profielBewerk(' + i + ')">✎ Invullen</button></div>'
        + PROFIEL_VELDEN.filter(v => p[v[0]]).map(v =>
            '<div style="font-size:12px;color:var(--tekst-zacht);margin-top:8px;">' + v[1] + '</div>'
            + '<div style="font-size:14px;color:var(--tekst);white-space:pre-wrap;overflow-wrap:anywhere;">' + _veilig(p[v[0]]) + '</div>').join('')
        + '</div>';
    }
    const stijl = 'display:block;width:100%;box-sizing:border-box;margin:4px 0 10px;padding:9px;font:inherit;font-size:16px;border:1px solid var(--grijs-rand);border-radius:8px;';
    const intrede = SPEELSTER_INTREDE[p.naam];
    const nu = getHuidigSeizoenStartjaar();
    const jaren = [nu + 1, nu, nu - 1, nu - 2, nu - 3, nu - 4];
    if (intrede && !jaren.includes(intrede)) jaren.push(intrede);
    return '<form class="form-card" style="margin-bottom:0.75rem;" onsubmit="profielOpslaan(event,' + i + ')">' + kop
      + PROFIEL_VELDEN.map(v => '<label style="display:block;font-size:13px;margin-top:8px;">' + v[1]
          + '<span style="display:block;font-size:12px;color:var(--tekst-zacht);">' + v[2] + '</span>'
          + '<textarea name="' + v[0] + '" rows="2" maxlength="300" style="' + stijl + '">' + _veilig(p[v[0]]) + '</textarea></label>').join('')
      + '<label style="display:block;font-size:13px;">Speelt mee sinds<select name="intrede" style="' + stijl + '"><option value="">Altijd al</option>'
      + jaren.map(j => '<option value="' + j + '"' + (j === intrede ? ' selected' : '') + '>Seizoen ' + getSeizoenLabel(j) + '</option>').join('')
      + '</select></label>'
      + '<div class="btn-row"><button type="submit" class="btn-primary">Opslaan</button>'
      + '<button type="button" class="btn-secondary" onclick="profielSluit()">Annuleren</button></div></form>';
  }).join('');
}

function _profielTeken() {
  ['stats-content', 'tab-speelsters-content'].forEach(function(id) {
    const el = document.getElementById(id);
    // stats-content alleen als daar de spelerskaarten staan
    if (el && (id !== 'stats-content' || _statsTab === 'profiel')) _renderSpeelsterKaarten(el, true);
  });
}

function profielBewerk(i) {
  _profielOpen = SPEELSTER_PROFIEL[i].naam;
  _profielTeken();
}

function profielSluit() {
  _profielOpen = null;
  _profielTeken();
}

async function profielOpslaan(e, i) {
  e.preventDefault();
  const form = e.target, p = SPEELSTER_PROFIEL[i];
  const speler = teamSpelers.find(s => s.naam === p.naam);
  if (!speler) return alert('Speler niet gevonden. Ververs de pagina.');
  const data = {};
  PROFIEL_VELDEN.forEach(v => { data[v[0]] = form.elements[v[0]].value.trim(); });
  const jaar = Number(form.elements.intrede.value) || null;
  const knop = form.querySelector('[type=submit]');
  knop.disabled = true; knop.textContent = 'Opslaan...';
  try {
    await teamRef('spelers').doc(speler.id).update({ ...data, intrede: jaar || firebase.firestore.FieldValue.delete() });
  } catch (err) {
    knop.disabled = false; knop.textContent = 'Opslaan';
    return alert('Opslaan mislukt: ' + (err.code || err.message));
  }
  Object.assign(p, data);
  Object.assign(speler, data, { intrede: jaar });
  if (jaar) SPEELSTER_INTREDE[p.naam] = jaar; else delete SPEELSTER_INTREDE[p.naam];
  profielSluit();
}
window.profielBewerk = profielBewerk;
window.profielSluit = profielSluit;
window.profielOpslaan = profielOpslaan;
window.renderProfielStats = renderProfielStats;
window.renderSpeelsterTab = renderSpeelsterTab;

window.setBekijkSeizoen = setBekijkSeizoen;
window.renderHistorieStats = renderHistorieStats;

function openSpeelsterDetail(naam) {
  document.getElementById('speelster-title').textContent = naam;
  renderSpeelsterDetail(naam);
  showScreen('speelster', { screen: 'speelster', naam });
}

function renderSpeelsterDetail(naam) {
  const el = document.getElementById('speelster-content');
  const oud = getAfgelopenTrainingen(_statsSeizoen);
  const totaal = oud.length;

  const speelsters = getSpeelsters(_statsSeizoen);
  const aanwezig = oud.filter(t => (t.aanwezig || speelsters).includes(naam));
  const afwezig = oud.filter(t => !(t.aanwezig || speelsters).includes(naam));
  const pct = totaal ? Math.round((aanwezig.length / totaal) * 100) : 0;

  function dagKleur(dag) { return dag === 'Maandag' ? '#E6F1FB' : '#EAF3DE'; }
  function dagTekst(dag) { return dag === 'Maandag' ? '#0C447C' : '#3B6D11'; }

  // Reden-opsplitsing
  let redenHtml = '';
  if (afwezig.length) {
    const redenTelling = {};
    afwezig.forEach(t => {
      const r = (t.afmeldRedenen && t.afmeldRedenen[naam]) || 'Onbekend';
      redenTelling[r] = (redenTelling[r] || 0) + 1;
    });
    const redenLijst = Object.entries(redenTelling).sort((a,b) => b[1] - a[1]);
    redenHtml = '<div style="margin-bottom:1.25rem;">'
      + '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:12px;font-weight:700;color:var(--tekst-zacht);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">Redenen afwezigheid</div>'
      + redenLijst.map(function(entry) {
          const r = entry[0], n = entry[1];
          const rpct = Math.round(n / afwezig.length * 100);
          const icoon = getRedenIcoon(r);
          return '<div style="margin-bottom:8px;">'
            + '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:3px;">'
            + '<span style="font-size:13px;color:var(--tekst);">' + icoon + ' ' + r + '</span>'
            + '<span style="font-size:12px;color:var(--tekst-zacht);">' + n + '&times; &nbsp;<strong>' + rpct + '%</strong></span>'
            + '</div>'
            + '<div style="background:var(--grijs-rand);border-radius:99px;height:5px;overflow:hidden;">'
            + '<div style="width:' + rpct + '%;background:var(--rood);height:5px;border-radius:99px;transition:width 0.3s;"></div>'
            + '</div>'
            + '</div>';
        }).join('')
      + '</div>';
  }

  const afwezigHtml = afwezig.length ? afwezig.map(t => {
    const reden = (t.afmeldRedenen && t.afmeldRedenen[naam]) || null;
    const toelichting = (t.afmeldToelichtingen && t.afmeldToelichtingen[naam]) || null;
    const icoon = reden ? getRedenIcoon(reden) : '';
    const redenTekst = reden ? (icoon + ' ' + reden + (toelichting ? ' · ' + toelichting : '')) : null;
    return '<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--grijs-rand);">'
      + '<span style="font-size:12px;background:' + dagKleur(t.dag) + ';color:' + dagTekst(t.dag) + ';padding:2px 8px;border-radius:99px;flex-shrink:0;">' + t.dag + '</span>'
      + '<span style="font-size:14px;color:var(--tekst);flex:1;">' + formatDatum(t.datum) + '</span>'
      + (redenTekst ? '<span style="font-size:12px;background:var(--grijs-bg);border-radius:99px;padding:2px 8px;color:var(--tekst-zacht);">' + redenTekst + '</span>' : '<span style="font-size:12px;color:#C0392B;">afwezig</span>')
      + '</div>';
  }).join('') : '<div style="font-size:13px;color:var(--tekst-zacht);padding:8px 0;font-style:italic;">Nooit afwezig geweest \U0001f389</div>';

  el.innerHTML = `
    <div class="form-card" style="margin-bottom:1rem;">
      <div style="display:flex;align-items:center;gap:16px;margin-bottom:1.25rem;">
        <div style="text-align:center;">
          <div style="font-family:'Barlow Condensed',sans-serif;font-size:40px;font-weight:700;color:var(--rood);line-height:1;">${pct}%</div>
          <div style="font-size:11px;color:var(--tekst-zacht);text-transform:uppercase;letter-spacing:0.05em;">aanwezig</div>
        </div>
        <div style="flex:1;">
          <div style="background:var(--grijs-rand);border-radius:99px;height:10px;overflow:hidden;margin-bottom:8px;">
            <div style="width:${pct}%;background:${pct>=80?'#2D8A4E':pct>=60?'#BA7517':'#C0392B'};height:10px;border-radius:99px;"></div>
          </div>
          <div style="display:flex;gap:12px;">
            <span style="font-size:13px;color:#2D8A4E;">✓ ${aanwezig.length}× aanwezig</span>
            <span style="font-size:13px;color:#C0392B;">✗ ${afwezig.length}× afwezig</span>
          </div>
        </div>
      </div>
      ${redenHtml}
      ${afwezig.length ? `<div style="font-family:'Barlow Condensed',sans-serif;font-size:12px;font-weight:700;color:var(--tekst-zacht);text-transform:uppercase;letter-spacing:0.07em;margin-bottom:8px;">Afwezig bij</div>` : ''}
      ${afwezigHtml}
    </div>`;
}



// ---- Render ----
function setSyncStatus(state, msg) {
  const el=document.getElementById('sync-status');
  if (!el) return;
  el.className='sync-bar '+state;
  const dot=state==='ok'?'green':state==='error'?'red':'gray';
  const herverbind = state==='error' ? '<button onclick="laadTrainingen();laadBibliotheek();" style="margin-left:auto;background:var(--rood);color:#fff;border:none;border-radius:6px;padding:3px 10px;font-size:11px;cursor:pointer;font-family:inherit;">Opnieuw</button>' : '';
  el.innerHTML=`<div class="dot ${dot}"></div><span style="flex:1;">${msg}</span>${herverbind}`;
}

function renderHistorie() {
  const el=document.getElementById('historie-list');
  const oud=trainingen
    .filter(t=>!isVolgendeWeek(t.datum, t.dag))
    .sort((a,b)=>(b.datum||'').localeCompare(a.datum||''));
  if (!oud.length) { el.innerHTML='<div class="empty" style="padding:8px;">Geen eerdere trainingen</div>'; return; }
  el.innerHTML=oud.map(t=>{
    const idx=trainingen.indexOf(t);
    const mins=t.oefeningen.reduce((s,o)=>s+(parseInt(o.dur)||0),0);
    return `<div class="historie-item" onclick="openTraining(${idx})">
      <div class="name">${t.naam}</div>
      <div class="meta"><span class="badge ${t.dag==='Maandag'?'badge-ma':'badge-wo'}">${t.dag}</span>&nbsp;${t.datum?formatDatum(t.datum):''} &middot; ${mins} min</div>
    </div>`;
  }).join('');
}

function renderOverzicht() {
  const { nextMonday }=getNextWeekBounds();
  // ook een dag buiten het schema tonen als daar die week een training staat
  const dagen=DAGEN.filter(d=>SCHEMA.some(s=>s.dag===d) || trainingen.some(t=>t.dag===d && isVolgendeWeek(t.datum, d)));
  document.getElementById('week-label').textContent=`Week ${getWeek(nextMonday)}: `+
    dagen.map(d=>`${d.slice(0,2).toLowerCase()} ${datumVan(d).getDate()} ${MAANDEN[datumVan(d).getMonth()]}`).join(', ');
  const grid=document.querySelector('.week-grid');
  grid.innerHTML=dagen.map(d=>{
    const sfx=d.slice(0,2).toLowerCase();
    return `<div class="day-card"><h3>${d}</h3><div class="trainer"></div><div class="total-time" id="time-${sfx}"></div>
      <div class="time-bar-bg"><div class="time-bar-fill" id="bar-${sfx}" style="background:${d==='Maandag'?'#378ADD':'#639922'};width:0%;"></div></div>
      <div id="list-${sfx}"></div><button id="add-btn-${sfx}" class="add-btn" onclick="newTraining('${d}')">+ Toevoegen</button></div>`;
  }).join('');
  grid.querySelectorAll('.trainer').forEach((el,i)=>el.textContent=SCHEMA.find(s=>s.dag===dagen[i])?.trainer||'');
  dagen.forEach(dag=>{
    const sfx=dag.slice(0,2).toLowerCase();
    const items=trainingen.filter(t=>t.dag===dag && isVolgendeWeek(t.datum, dag));
    const used=getTotalMins(dag), max=MAX_TIJD[dag], pct=Math.min(100,Math.round(used/max*100));
    const timeEl=document.getElementById('time-'+sfx), barEl=document.getElementById('bar-'+sfx);
    barEl.style.width=pct+'%';
    if (used>max) { timeEl.textContent=`${used}/${max} min — ${used-max} te lang`; timeEl.style.color='#BA7517'; barEl.style.background='#BA7517'; }
    else if (used===0) { timeEl.textContent=`0/${max} min`; timeEl.style.color='#aaa'; }
    else { timeEl.textContent=`${used}/${max} min`; timeEl.style.color='#aaa'; barEl.style.background=dag==='Maandag'?'#378ADD':'#639922'; }
    const el=document.getElementById('list-'+sfx);
    const addBtn=document.getElementById('add-btn-'+sfx);
    if (!items.length) {
      el.innerHTML='<div class="empty">Nog geen training gepland</div>';
      if (addBtn) addBtn.style.display='';
      return;
    }
    if (addBtn) addBtn.style.display='none';
    el.innerHTML=items.map(t=>{
      const idx=trainingen.indexOf(t);
      const mins=t.oefeningen.reduce((s,o)=>s+(parseInt(o.dur)||0),0);
      const aanwezig = t.aanwezig || SPEELSTERS;
const afwezig = SPEELSTERS.filter(s => !aanwezig.includes(s));

const aanwezigBadge = `
  <span style="font-size:11px;background:#E6F1FB;color:#0C447C;padding:2px 7px;border-radius:99px;">
    👥 ${aanwezig.length}
  </span>
  ${afwezig.length ? `
    <span style="font-size:11px;background:#FAEAEA;color:#A01214;padding:2px 7px;border-radius:99px;">
      ❌ ${afwezig.length}
    </span>` : ''}
`;

const afwezigNamen = afwezig.length
  ? `<div style="font-size:11px;color:#A01214;margin-top:4px;">
       Afwezig: ${afwezig.join(', ')}
     </div>`
  : '';
      const oefPreview = t.oefeningen.length
        ? t.oefeningen.map(o=>{
            const cat = o.cat ? `<span style="font-size:10px;color:#3B6D11;background:#EAF3DE;padding:1px 5px;border-radius:99px;margin-left:3px;">${o.cat}</span>` : '';
            return `<div style="display:flex;align-items:center;padding:4px 0;border-top:1px solid #e8e8e2;gap:6px;">
              <span style="font-size:12px;color:#1a1a1a;flex:1;">${o.naam}</span>
              ${cat}
              <span style="font-size:11px;color:#aaa;flex-shrink:0;">${o.dur} min</span>
            </div>`;
          }).join('')
        : '';
      return `<div class="training-item" onclick="openTraining(${idx})">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:2px;">
          <div class="name" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.naam}</div>
          <button class="trainen-btn" style="flex-shrink:0;" onclick="event.stopPropagation();openTrainingsmodus(${idx})">&#9654; Trainen</button>
        </div>
        <div class="meta" style="margin-bottom:4px;">${t.oefeningen.length} oef. &middot; ${mins} min</div>
        <div style="display:flex;gap:5px;flex-wrap:wrap;">${aanwezigBadge}</div>
${afwezigNamen}
${oefPreview ? `<div style="margin-top:6px;">${oefPreview}</div>` : ''}
      </div>`;
    }).join('');
  });
  if (historieOpen) renderHistorie();
}

function openTraining(idx) {
  currentTrainingIdx=idx;
  const t=trainingen[idx];
  const mins=t.oefeningen.reduce((s,o)=>s+(parseInt(o.dur)||0),0);
  document.getElementById('detail-title').textContent=t.naam;
  document.getElementById('detail-meta').innerHTML=
    `<span class="badge ${t.dag==='Maandag'?'badge-ma':'badge-wo'}">${t.dag}</span>${t.datum?' &nbsp;'+formatDatum(t.datum):''} &nbsp;&middot;&nbsp; ${mins}/${MAX_TIJD[t.dag]} min`;
  const ns=document.getElementById('detail-notes-section');
  if (t.notes) { ns.style.display=''; document.getElementById('detail-notes').textContent=t.notes; } else ns.style.display='none';
  renderAanwezigheidPills(idx);
  renderDetailOef(t);
  showScreen('training', { screen: 'training', idx });
}

function renderAanwezigheidPills(idx) {
  const t = trainingen[idx];
  const aanwezig = t.aanwezig || SPEELSTERS;
  const redenen = t.afmeldRedenen || {};
  const toelichtingen = t.afmeldToelichtingen || {};
  const pillsEl = document.getElementById('detail-aanwezigheid-pills');
  if (!pillsEl) return;
  pillsEl.innerHTML = SPEELSTERS.map(s => {
    const isAanwezig = aanwezig.includes(s);
    if (isAanwezig) {
      return `<span onclick="toggleAanwezigheidPill('${s}')" style="font-size:12px;background:#EAF3DE;color:#2D5A0E;padding:3px 10px;border-radius:99px;font-weight:500;cursor:pointer;user-select:none;">${s}</span>`;
    } else {
      const reden = redenen[s];
      const toelichting = toelichtingen[s];
      const icoon = reden ? getRedenIcoon(reden) : '';
      const redenTekst = reden ? `${icoon} ${reden}${toelichting ? ' · ' + toelichting : ''}` : '';
      const redenLabel = redenTekst ? `<span style="font-size:11px;color:#aaa;margin-left:3px;">${redenTekst}</span>` : '';
      return `<span onclick="toggleAanwezigheidPill('${s}')" style="display:inline-flex;align-items:center;gap:4px;font-size:12px;background:#F5F5F5;color:#aaa;padding:3px 10px;border-radius:99px;text-decoration:line-through;cursor:pointer;user-select:none;">${s}${redenLabel}</span>`;
    }
  }).join('');
}

async function toggleAanwezigheidPill(naam) {
  const t = trainingen[currentTrainingIdx];
  const aanwezig = t.aanwezig ? [...t.aanwezig] : [...SPEELSTERS];
  const isAanwezig = aanwezig.indexOf(naam) >= 0;
  if (isAanwezig) {
    // wordt afgemeld → reden vragen
    vraagAfmeldReden(naam, async (reden) => {
      aanwezig.splice(aanwezig.indexOf(naam), 1);
      t.aanwezig = aanwezig;
      t.afmeldRedenen = t.afmeldRedenen || {};
      t.afmeldRedenen[naam] = reden;
      renderAanwezigheidPills(currentTrainingIdx);
      renderOverzicht();
      try { await window._saveToFirebase(t); } catch(e) { alert('Opslaan mislukt: ' + e.message); }
    }, null, async (reden, toelichting) => {
      aanwezig.splice(aanwezig.indexOf(naam), 1);
      t.aanwezig = aanwezig;
      t.afmeldRedenen = t.afmeldRedenen || {};
      t.afmeldRedenen[naam] = reden;
      t.afmeldToelichtingen = t.afmeldToelichtingen || {};
      if (toelichting) t.afmeldToelichtingen[naam] = toelichting;
      else delete t.afmeldToelichtingen[naam];
      renderAanwezigheidPills(currentTrainingIdx);
      renderOverzicht();
      try { await window._saveToFirebase(t); } catch(e) { alert('Opslaan mislukt: ' + e.message); }
    });
  } else {
    // wordt aangemeld → reden wissen
    aanwezig.push(naam);
    t.aanwezig = aanwezig;
    t.afmeldRedenen = t.afmeldRedenen || {};
    delete t.afmeldRedenen[naam];
    t.afmeldToelichtingen = t.afmeldToelichtingen || {};
    delete t.afmeldToelichtingen[naam];
    renderAanwezigheidPills(currentTrainingIdx);
    renderOverzicht();
    try { await window._saveToFirebase(t); } catch(e) { alert('Opslaan mislukt: ' + e.message); }
  }
}

// ---- Trainingsmodus ----
let tmOefIdx = 0;
let tmFromScreen = 'overzicht'; // waar we naartoe teruggaan

function openTrainingsmodus(idx, fromScreen) {
  currentTrainingIdx = idx;
  tmFromScreen = fromScreen || 'overzicht';
  tmOefIdx = 0;
  const t = trainingen[idx];
  document.getElementById('tm-title').textContent = t.naam;
  tmTab('uitvoer');
  renderTmUitvoer();
  renderTmDetail();
  showScreen('trainingsmodus', { screen: 'trainingsmodus', idx, fromScreen: tmFromScreen });
}

function sluitTrainingsmodus() {
  if (tmFromScreen === 'training') {
    openTraining(currentTrainingIdx);
  } else {
    showScreen('overzicht'); showMainTab('overzicht');
  }
}

function tmTab(tab) {
  ['uitvoer','detail','bewerk'].forEach(t => {
    document.getElementById('tm-tab-' + t).classList.toggle('active', t === tab);
    document.getElementById('tm-' + t).style.display = t === tab ? '' : 'none';
  });
}

function renderTmProgress() {
  const t = trainingen[currentTrainingIdx];
  const n = t.oefeningen.length;
  const el = document.getElementById('tm-progress');
  if (!el) return;
  el.innerHTML = Array.from({length: n}, (_,i) =>
    `<div class="tm-progress-dot${i <= tmOefIdx ? ' done' : ''}"></div>`
  ).join('');
}

function renderTmUitvoer() {
  const t = trainingen[currentTrainingIdx];
  const oefs = t.oefeningen;
  renderTmProgress();

  // nav buttons
  const vBtn = document.getElementById('tm-vorige-btn');
  const nBtn = document.getElementById('tm-volgende-btn');
  if (vBtn) vBtn.disabled = tmOefIdx === 0;
  if (vBtn) vBtn.style.opacity = tmOefIdx === 0 ? '0.35' : '1';
  if (nBtn) nBtn.textContent = tmOefIdx >= oefs.length - 1 ? 'Klaar ✓' : 'Volgende ›';

  if (!oefs.length) {
    document.getElementById('tm-oef-content').innerHTML = '<div class="empty" style="padding:2rem 0;text-align:center;">Geen oefeningen in deze training</div>';
    return;
  }

  const o = oefs[tmOefIdx];
  const ytId = getYouTubeId(o.url);
  const imgs = o.imgs && o.imgs.length ? o.imgs : [];

  const catBadge = o.cat
    ? `<span style="font-size:12px;background:#EAF3DE;color:#2D5A0E;padding:3px 10px;border-radius:99px;font-weight:500;">${o.cat}</span>`
    : '';
  const durBadge = `<span style="font-size:12px;background:#E6F1FB;color:#0C447C;padding:3px 10px;border-radius:99px;font-weight:500;">⏱ ${o.dur} min</span>`;

  const imgHtml = imgs.length
    ? `<div class="tm-img-grid">${imgs.map((src, si) =>
        `<img src="${src}" onclick="openLightboxForOef(${currentTrainingIdx},${tmOefIdx},${si})" />`
      ).join('')}</div>`
    : '';

  const ytHtml = ytId
    ? `<button class="tm-yt-btn" onclick="window.open('${o.url}','_blank')">
        <svg viewBox="0 0 90 20" width="60" height="13" fill="white"><path d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324ZM11.4253 14.2854V5.71461L18.8477 10.0013L11.4253 14.2854Z"/></svg>
        Bekijk op YouTube
      </button>`
    : (o.url ? `<a href="${o.url}" target="_blank" class="oef-link" style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;">🔗 Bekijk link</a>` : '');

  document.getElementById('tm-oef-content').innerHTML = `
    <div class="tm-oef-card">
      <div class="tm-oef-num">Oefening ${tmOefIdx + 1} van ${oefs.length}</div>
      <div class="tm-oef-naam">${o.naam}</div>
      <div class="tm-oef-meta">${durBadge}${catBadge}</div>
      ${tekeningHtml(o)}
      ${o.desc ? `<div class="tm-oef-desc">${o.desc}</div>` : '<div style="font-size:14px;color:#bbb;margin-bottom:12px;font-style:italic;">Geen beschrijving</div>'}
      ${ytHtml}
      ${imgHtml}
    </div>`;
}

function renderTmDetail() {
  const t = trainingen[currentTrainingIdx];
  const mins = t.oefeningen.reduce((s,o) => s + (parseInt(o.dur)||0), 0);
  document.getElementById('tm-detail-meta').innerHTML =
    `<span class="badge ${t.dag==='Maandag'?'badge-ma':'badge-wo'}">${t.dag}</span>${t.datum?' &nbsp;'+formatDatum(t.datum):''} &nbsp;&middot;&nbsp; ${mins}/${MAX_TIJD[t.dag]} min`;
  const ns = document.getElementById('tm-notes-section');
  if (t.notes) { ns.style.display=''; document.getElementById('tm-notes').textContent=t.notes; } else ns.style.display='none';

  // aanwezigheid pills (readonly)
  const aanwezig = t.aanwezig || SPEELSTERS;
  const afwezig = SPEELSTERS.filter(s => !aanwezig.includes(s));
  document.getElementById('tm-aanwezigheid-pills').innerHTML =
    aanwezig.map(s => `<span style="font-size:12px;background:#EAF3DE;color:#2D5A0E;padding:3px 10px;border-radius:99px;font-weight:500;">${s}</span>`).join('') +
    afwezig.map(s => `<span style="font-size:12px;background:#F5F5F5;color:#aaa;padding:3px 10px;border-radius:99px;text-decoration:line-through;">${s}</span>`).join('');

  // oefeningen compact overzicht
  const el = document.getElementById('tm-detail-oef-list');
  if (!t.oefeningen.length) { el.innerHTML='<div class="empty">Geen oefeningen</div>'; return; }
  el.innerHTML = t.oefeningen.map((o, i) => {
    const catBadge = o.cat ? `<span style="font-size:11px;background:#EAF3DE;color:#3B6D11;padding:2px 7px;border-radius:99px;">${o.cat}</span>` : '';
    const tekPrev = tkHeeft(o.tekening) ? '<div style="margin:6px 0 0 26px;">' + tkPrevHtml(o.tekening, 100, o.naam) + '</div>' : '';
    return `<div style="background:var(--grijs-bg);border-radius:8px;padding:10px 12px;margin-bottom:8px;cursor:pointer;border-left:3px solid var(--rood);" onclick="tmGaNaar(${i})">
      <div style="display:flex;align-items:center;gap:6px;">
        <span style="font-family:'Barlow Condensed',sans-serif;font-size:13px;color:var(--rood);font-weight:700;min-width:20px;">${i+1}.</span>
        <span style="font-size:14px;font-weight:600;flex:1;">${o.naam}</span>
        ${catBadge}
        <span style="font-size:12px;color:#aaa;flex-shrink:0;">${o.dur} min</span>
      </div>
      ${o.desc ? `<div style="font-size:12px;color:var(--tekst-zacht);margin-top:4px;margin-left:26px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">${o.desc}</div>` : ''}
      ${tekPrev}
    </div>`;
  }).join('');
}

function tmGaNaar(idx) {
  tmOefIdx = idx;
  tmTab('uitvoer');
  renderTmUitvoer();
}

function tmVolgende() {
  const t = trainingen[currentTrainingIdx];
  if (tmOefIdx >= t.oefeningen.length - 1) {
    sluitTrainingsmodus();
  } else {
    tmOefIdx++;
    renderTmUitvoer();
  }
}

function tmVorige() {
  if (tmOefIdx > 0) { tmOefIdx--; renderTmUitvoer(); }
}

function getYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

function renderDetailOef(t) {
  const el=document.getElementById('detail-oef-list');
  if (!t.oefeningen.length) { el.innerHTML='<div class="empty">Geen oefeningen</div>'; return; }
  el.innerHTML=t.oefeningen.map((o,i)=>{
    const imgs=o.imgs&&o.imgs.length?o.imgs:[];
    const ytId = getYouTubeId(o.url);
    const ytThumb = ytId ? `<div class="yt-thumb" onclick="event.stopPropagation();window.open('${o.url}','_blank')" style="background:#FF0000;display:flex;align-items:center;justify-content:center;min-height:80px;"><svg viewBox="0 0 90 20" width="90" height="20" fill="white"><path d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324ZM11.4253 14.2854V5.71461L18.8477 10.0013L11.4253 14.2854Z"/></svg><span style="color:white;font-size:12px;margin-left:8px;font-family:inherit;">YouTube</span></div>` : '';
    const imgItems = imgs.map((src,si)=>`<img src="${src}" onclick="event.stopPropagation();openLightboxForOef(${currentTrainingIdx},${i},${si})" />`).join('');
    const strip = (imgs.length || ytThumb) ? `<div class="oef-img-strip">${ytThumb}${imgItems}</div>` : '';
    const catBadge = o.cat ? `<span style="font-size:11px;background:#e8f0e8;color:#3B6D11;padding:2px 8px;border-radius:99px;margin-left:6px;">${o.cat}</span>` : '';
    const tekPrev = tkHeeft(o.tekening) ? tkPrevHtml(o.tekening, 150, o.naam) : '';
    const prev = o.desc ? `<div class="oef-desc-preview" style="margin-top:6px;margin-bottom:4px;">${o.desc}</div>` : '';
    return `<div class="oef-detail-card" onclick="openOefeningView(${i})">
      <div style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px;margin-bottom:4px;">
        <div class="oef-title">${o.naam}</div>${catBadge}
      </div>
      <div class="oef-sub" style="margin-bottom:4px;">${o.dur} min${o.url&&!ytId?' &middot; link':''}</div>
      ${prev}
      ${tekPrev}
      ${strip}
    </div>`;
  }).join('');
}

function openLightboxForOef(tIdx, oefIdx, imgIdx) {
  const o=trainingen[tIdx]?.oefeningen?.[oefIdx];
  if (o) openLightbox(o.imgs||[], imgIdx);
}

// ---- Oefening view mode ----
function openOefeningView(oefIdx) {
  currentOefIdx=oefIdx;
  const o=trainingen[currentTrainingIdx].oefeningen[oefIdx];
  document.getElementById('oef-view-title').textContent=o.naam;
  const ytId = getYouTubeId(o.url);
  const lbl = (t) => `<span style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">${t}</span>`;
  const val = (v, placeholder) => `<div style="font-size:15px;color:${v?'#1a1a1a':'#bbb'};margin-top:2px;">${v||placeholder}</div>`;
  let html = '';
  html += `<div style="margin-bottom:12px;">${lbl('Categorie')}${val(o.cat,'Geen categorie')}</div>`;
  html += `<div style="margin-bottom:12px;">${lbl('Duur')}${val(o.dur?o.dur+' minuten':'','Niet ingevuld')}</div>`;
  html += `<div style="margin-bottom:12px;">${lbl('Omschrijving')}<div style="font-size:15px;color:${o.desc?'#333':'#bbb'};line-height:1.7;margin-top:4px;word-break:break-word;white-space:pre-wrap;">${o.desc||'Geen omschrijving'}</div></div>`;
  document.getElementById('oef-view-meta').innerHTML = html;
  document.getElementById('oef-view-desc').innerHTML = tekeningHtml(o);
  if (ytId) {
    document.getElementById('oef-view-link').innerHTML=`<div style="margin-bottom:12px;"><span style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Video</span><div style="margin-top:6px;background:#FF0000;border-radius:8px;display:flex;align-items:center;justify-content:center;min-height:120px;cursor:pointer;" onclick="window.open('${o.url}','_blank')"><svg viewBox="0 0 90 20" width="120" height="27" fill="white"><path d="M27.9727 3.12324C27.6435 1.89323 26.6768 0.926623 25.4468 0.597366C23.2197 2.24288e-07 14.285 0 14.285 0C14.285 0 5.35042 2.24288e-07 3.12323 0.597366C1.89323 0.926623 0.926623 1.89323 0.597366 3.12324C2.24288e-07 5.35042 0 10 0 10C0 10 2.24288e-07 14.6496 0.597366 16.8768C0.926623 18.1068 1.89323 19.0734 3.12323 19.4026C5.35042 20 14.285 20 14.285 20C14.285 20 23.2197 20 25.4468 19.4026C26.6768 19.0734 27.6435 18.1068 27.9727 16.8768C28.5701 14.6496 28.5701 10 28.5701 10C28.5701 10 28.5677 5.35042 27.9727 3.12324ZM11.4253 14.2854V5.71461L18.8477 10.0013L11.4253 14.2854Z"/></svg><span style="color:white;font-size:16px;margin-left:10px;font-family:inherit;">Bekijk op YouTube</span></div></div>`;
  } else if (o.url) {
    document.getElementById('oef-view-link').innerHTML=`<div style="margin-bottom:12px;"><span style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Link</span><div style="margin-top:4px;"><a href="${o.url}" class="oef-link" target="_blank"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg> Bekijk video / website</a></div></div>`;
  } else {
    document.getElementById('oef-view-link').innerHTML='';
  }
  const imgs=o.imgs&&o.imgs.length?o.imgs:[];
  if (imgs.length) {
    document.getElementById('oef-view-imgs').innerHTML=`<div style="margin-bottom:12px;"><span style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Afbeeldingen</span><div class="oef-img-grid-large" style="margin-top:6px;">${imgs.map((src,si)=>`<img src="${src}" onclick="openLightboxForOef(${currentTrainingIdx},${oefIdx},${si})" />`).join('')}</div></div>`;
  } else {
    document.getElementById('oef-view-imgs').innerHTML='';
  }
  showScreen('oefening-view', { screen: 'oefening-view', oefIdx, trainingIdx: currentTrainingIdx });
}

function terugNaarTraining() {
  showScreen('training'); openTraining(currentTrainingIdx);
}

function switchToEditOef() {
  oefContext='detail';
  const o=trainingen[currentTrainingIdx].oefeningen[currentOefIdx];
  loadOefeningForm(o,'Oefening aanpassen');
  showScreen('oefening-edit');
}

// ---- Oefening edit ----
function openKiesBibliotheek() {
  renderKiesBibliotheek();
  showScreen('kies-bibliotheek');
}

function renderKiesBibliotheek() {
  const el = document.getElementById('kies-bib-list');
  if (!el) return;
  const zoek = (document.getElementById('kies-zoek')?.value||'').toLowerCase();
  const cat = document.getElementById('kies-cat')?.value||'';
  let items = bibliotheek.filter(o => vanMij(o) || o.openbaar || (o.gedeeldMet || []).includes(mijnUid()));
  if (zoek) items = items.filter(o=>o.naam.toLowerCase().includes(zoek)||(o.desc||'').toLowerCase().includes(zoek));
  if (cat) items = items.filter(o=>o.cat===cat);
  if (!items.length) {
    el.innerHTML = '<div class="empty" style="padding:1rem 0;">Geen oefeningen gevonden</div>';
    return;
  }
  el.innerHTML = items.map(o => {
    const idx = bibliotheek.indexOf(o);
    const catBadge = o.cat ? `<span style="font-size:11px;color:#3B6D11;background:#EAF3DE;padding:2px 6px;border-radius:99px;">${o.cat}</span>` : '';
    const thumb = tkThumb(o, 44);
    return `<div class="kies-item" onclick="selecteerUitBibliotheek(${idx})">
      ${thumb}
      <div style="flex:1;">
        <div class="kies-naam">${o.naam}</div>
        <div class="kies-meta">${o.dur} min ${catBadge}</div>
        ${o.desc?`<div class="kies-desc">${o.desc}</div>`:''}
      </div>
      <span style="color:#aaa;font-size:20px;flex-shrink:0;">›</span>
    </div>`;
  }).join('');
}

function selecteerUitBibliotheek(idx) {
  const o = bibliotheek[idx];
  // Maak een kopie zonder id zodat het een losse oefening wordt
  const kopie = { naam: o.naam, cat: o.cat||'', dur: o.dur, desc: o.desc||'', url: o.url||'', imgs: o.imgs?[...o.imgs]:[], tekening: o.tekening?JSON.parse(JSON.stringify(o.tekening)):null };
  oefeningen.push(kopie);
  renderOefFormList();
  showScreen('overzicht');
  showMainTab('nieuw');
}

