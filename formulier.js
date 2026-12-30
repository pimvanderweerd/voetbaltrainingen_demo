// formulier.js: Oefening- en trainingsformulier, window-registraties, eerste render. ALS LAATSTE laden
function openNieuweOef() {
  oefContext='training-form'; currentOefIdx=-1; libEditMode=false;
  loadOefeningForm(null,'Nieuwe oefening');
  document.getElementById('btn-ook-in-lib').style.display='';
  showScreen('oefening-edit');
}

function openEditOefeningFromForm(idx) {
  oefContext='training-form'; currentOefIdx=idx; libEditMode=false;
  loadOefeningForm(oefeningen[idx],'Oefening aanpassen');
  document.getElementById('btn-ook-in-lib').style.display='';
  showScreen('oefening-edit');
}

function loadOefeningForm(o,title) {
  document.getElementById('oef-screen-title').textContent=title;
  document.getElementById('od-naam').value=o?o.naam:'';
  document.getElementById('od-cat').value=o?(o.cat||''):'';
  document.getElementById('od-dur').value=o?o.dur:'';
  document.getElementById('od-desc').value=o?(o.desc||''):'';
  document.getElementById('od-url').value=o?(o.url||''):'';
  tempImgs=o&&o.imgs?[...o.imgs]:[];
  renderTempImgs();
  tempTekening=o&&o.tekening?JSON.parse(JSON.stringify(o.tekening)):null;
  renderTempTekening();
}

function renderTempImgs() {
  const grid=document.getElementById('od-img-grid');
  if (!tempImgs.length) { grid.innerHTML=''; return; }
  grid.innerHTML=tempImgs.map((src,i)=>`<div class="img-grid-item"><img src="${src}" onclick="openLightbox(tempImgs,${i})" /><button class="del-img" onclick="removeImg(${i})">x</button></div>`).join('');
}

function removeImg(i) { tempImgs.splice(i,1); renderTempImgs(); }

function compressImg(file, callback) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = function() {
    const MAX = 800;
    let w = img.width, h = img.height;
    if (w > h && w > MAX) { h = Math.round(h * MAX / w); w = MAX; }
    else if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; }
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    // Probeer kwaliteit 0.7, als te groot dan verder comprimeren
    let result = canvas.toDataURL('image/jpeg', 0.7);
    let kb = Math.round(result.length * 0.75 / 1024);
    if (kb > 200) result = canvas.toDataURL('image/jpeg', 0.5);
    kb = Math.round(result.length * 0.75 / 1024);
    if (kb > 200) result = canvas.toDataURL('image/jpeg', 0.3);
    console.log('Afbeelding na compressie: ' + Math.round(result.length * 0.75 / 1024) + ' KB');
    URL.revokeObjectURL(url);
    callback(result);
  };
  img.src = url;
}

function handleImgUpload(e) {
  Array.from(e.target.files).forEach(file=>{
    compressImg(file, compressed => {
      tempImgs.push(compressed);
      renderTempImgs();
    });
  });
  e.target.value='';
}

function saveOefening() {
  const naam=document.getElementById('od-naam').value.trim();
  if (!naam) { alert('Vul een naam in'); return; }
  const o={ naam, cat:document.getElementById('od-cat').value, dur:document.getElementById('od-dur').value.trim()||'?', desc:document.getElementById('od-desc').value.trim(), url:document.getElementById('od-url').value.trim(), imgs:[...tempImgs], tekening:tempTekening?JSON.parse(JSON.stringify(tempTekening)):null };

  // Bibliotheek modus
  if (oefContext === 'bibliotheek') {
    if (libEditMode && currentLibIdx >= 0) o.id = bibliotheek[currentLibIdx].id;
    window._saveLibToFirebase(o).then(() => {
      libEditMode = false;
      oefContext = 'training-form';
      showScreen('overzicht'); showMainTab('bibliotheek');
    }).catch(err => alert('Opslaan mislukt: ' + err.message));
    return;
  }

  if (oefContext==='detail') {
    trainingen[currentTrainingIdx].oefeningen[currentOefIdx]=o;
    window._saveToFirebase(trainingen[currentTrainingIdx]);
    openOefeningView(currentOefIdx);
  } else {
    if(currentOefIdx>=0) oefeningen[currentOefIdx]=o; else oefeningen.push(o);
    renderOefFormList(); showScreen('overzicht'); showMainTab('nieuw');
  }
}

function renderOefFormList() {
  const el=document.getElementById('oef-form-list');
  if (!oefeningen.length) { el.innerHTML=''; updateFormTimeHint(); return; }
  el.innerHTML=oefeningen.map((o,i)=>{
    const thumb=tkThumb(o, 36);
    const icons=[o.desc?'T':'',o.url?'L':'',o.imgs&&o.imgs.length?'F':''].filter(Boolean).join(' ');
    const cat=o.cat?`<span style="font-size:11px;color:#3B6D11;background:#EAF3DE;padding:2px 6px;border-radius:99px;">${o.cat}</span>`:'';
    return `<div class="oef-expand" draggable="true" data-idx="${i}">
      <div class="oef-expand-header">
        <span class="drag-handle" onclick="event.stopPropagation()">⠿</span>
        ${thumb}
        <span class="oef-name" onclick="openEditOefeningFromForm(${i})">${o.naam}</span>
        ${cat}
        <span class="oef-dur-badge">${o.dur} min</span>
        <span style="font-size:11px;color:#aaa;">${icons}</span>
        <button onclick="event.stopPropagation();removeOefFromForm(${i})" class="del-oef-btn">×</button>
      </div>
    </div>`;
  }).join('');
  updateFormTimeHint();
  initDragDrop();
}

let dragSrcIdx = -1;
let touchDragEl = null;
let touchDragIdx = -1;

function initDragDrop() {
  const items = document.querySelectorAll('#oef-form-list .oef-expand');
  items.forEach(item => {
    // Desktop drag & drop
    item.addEventListener('dragstart', e => {
      dragSrcIdx = parseInt(item.dataset.idx);
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      document.querySelectorAll('#oef-form-list .oef-expand').forEach(i => i.classList.remove('drag-over'));
    });
    item.addEventListener('dragover', e => {
      e.preventDefault();
      document.querySelectorAll('#oef-form-list .oef-expand').forEach(i => i.classList.remove('drag-over'));
      item.classList.add('drag-over');
    });
    item.addEventListener('drop', e => {
      e.preventDefault();
      const targetIdx = parseInt(item.dataset.idx);
      if (dragSrcIdx !== -1 && dragSrcIdx !== targetIdx) {
        const moved = oefeningen.splice(dragSrcIdx, 1)[0];
        oefeningen.splice(targetIdx, 0, moved);
        renderOefFormList();
      }
    });

    // Touch drag & drop voor mobiel
    const handle = item.querySelector('.drag-handle');
    if (handle) {
      handle.addEventListener('touchstart', e => {
        touchDragIdx = parseInt(item.dataset.idx);
        touchDragEl = item;
        item.classList.add('dragging');
      }, { passive: true });

      handle.addEventListener('touchmove', e => {
        e.preventDefault();
        const touch = e.touches[0];
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const target = el ? el.closest('.oef-expand') : null;
        document.querySelectorAll('#oef-form-list .oef-expand').forEach(i => i.classList.remove('drag-over'));
        if (target && target !== touchDragEl) target.classList.add('drag-over');
      }, { passive: false });

      handle.addEventListener('touchend', e => {
        const touch = e.changedTouches[0];
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const target = el ? el.closest('.oef-expand') : null;
        if (target && target !== touchDragEl) {
          const targetIdx = parseInt(target.dataset.idx);
          if (touchDragIdx !== -1 && touchDragIdx !== targetIdx) {
            const moved = oefeningen.splice(touchDragIdx, 1)[0];
            oefeningen.splice(targetIdx, 0, moved);
            renderOefFormList();
          }
        } else {
          document.querySelectorAll('#oef-form-list .oef-expand').forEach(i => i.classList.remove('drag-over', 'dragging'));
        }
        touchDragEl = null; touchDragIdx = -1;
      }, { passive: true });
    }
  });
}

function removeOefFromForm(i) { oefeningen.splice(i,1); renderOefFormList(); }

function toggleAanwezigheidDropdown() {
  const list = document.getElementById('aanwezigheid-list');
  const arrow = document.getElementById('aanwezigheid-arrow');
  const open = list.style.display !== 'none';
  list.style.display = open ? 'none' : 'block';
  arrow.textContent = open ? '▾' : '▴';
}

function renderAanwezigheid(aanwezig) {
  const actief = aanwezig || [...SPEELSTERS];
  const list = document.getElementById('aanwezigheid-list');
  if (!list) return;
  list.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">${
    SPEELSTERS.map(naam => {
      const checked = actief.includes(naam);
      return `<label style="display:flex;align-items:center;gap:6px;padding:6px 8px;background:${checked?'#EAF3DE':'#f5f5f0'};border-radius:6px;cursor:pointer;font-size:14px;color:#1a1a1a;">
        <input type="checkbox" ${checked?'checked':''} onchange="updateAanwezigheid(this)" data-naam="${naam}" style="width:16px;height:16px;cursor:pointer;" />
        ${naam}
      </label>`;
    }).join('')
  }</div>`;
  list.style.display = 'none';
  document.getElementById('aanwezigheid-arrow').textContent = '▾';
  updateAanwezigheidTeller();
}

function updateAanwezigheid(cb) {
  if (cb && !cb.checked) {
    // wordt afgemeld → reden vragen, checkbox alvast visueel bijwerken
    const naam = cb.dataset.naam;
    const lbl = cb.closest('label');
    if (lbl) lbl.style.background = '#f5f5f0';
    updateAanwezigheidTeller();
    vraagAfmeldReden(naam, (reden) => {
      // reden opslaan in tijdelijk formulier-object
      if (!window._formAfmeldRedenen) window._formAfmeldRedenen = {};
      window._formAfmeldRedenen[naam] = reden;
    }, () => {
      // geannuleerd → checkbox herstellen
      cb.checked = true;
      if (lbl) lbl.style.background = '#EAF3DE';
      updateAanwezigheidTeller();
    }, (reden, toelichting) => {
      if (!window._formAfmeldRedenen) window._formAfmeldRedenen = {};
      window._formAfmeldRedenen[naam] = reden;
      if (!window._formAfmeldToelichtingen) window._formAfmeldToelichtingen = {};
      if (toelichting) window._formAfmeldToelichtingen[naam] = toelichting;
      else delete window._formAfmeldToelichtingen[naam];
    });
  } else {
    // wordt aangemeld → reden wissen
    if (cb) {
      const naam = cb.dataset.naam;
      if (window._formAfmeldRedenen) delete window._formAfmeldRedenen[naam];
      const lbl = cb.closest('label');
      if (lbl) lbl.style.background = '#EAF3DE';
    }
    updateAanwezigheidTeller();
  }
}

function updateAanwezigheidTeller() {
  const checkboxes = document.querySelectorAll('#aanwezigheid-list input[type=checkbox]');
  const aantal = Array.from(checkboxes).filter(c=>c.checked).length;
  const el = document.getElementById('aanwezigheid-teller');
  const label = document.getElementById('aanwezigheid-label');
  if (el) el.textContent = `${aantal} van ${SPEELSTERS.length}`;
  if (label) {
    if (aantal === SPEELSTERS.length) label.textContent = 'Alle speelsters aanwezig';
    else label.textContent = `${aantal} van ${SPEELSTERS.length} aanwezig`;
  }
}

function getAanwezigen() {
  return Array.from(document.querySelectorAll('#aanwezigheid-list input[type=checkbox]'))
    .filter(c=>c.checked).map(c=>c.dataset.naam);
}

// ---- Default oefeningen (lokaal opgeslagen per trainer) ----
function getDefaultOefIds() {
  try { return JSON.parse(localStorage.getItem('test_defaultOefIds') || '[]'); } catch { return []; }
}
function setDefaultOefIds(ids) {
  localStorage.setItem('test_defaultOefIds', JSON.stringify(ids));
}
function isDefaultOef(libId) {
  return getDefaultOefIds().includes(libId);
}
function toggleDefaultOefening() {
  const o = bibliotheek[currentLibIdx];
  if (!o || !o.id) return;
  let ids = getDefaultOefIds();
  if (ids.includes(o.id)) {
    ids = ids.filter(id => id !== o.id);
  } else {
    ids.push(o.id);
  }
  setDefaultOefIds(ids);
  updateDefaultOefeningBtn();
}
function updateDefaultOefeningBtn() {
  const btn = document.getElementById('btn-default-oef');
  if (!btn) return;
  const o = bibliotheek[currentLibIdx];
  const actief = o && o.id && isDefaultOef(o.id);
  btn.classList.toggle('actief', !!actief);
  btn.textContent = actief ? '✅ Standaard aan training toegevoegd' : '⭐ Standaard toevoegen aan nieuwe training';
}

function newTraining(dag) {
  editIndex=-1;
  // Laad default oefeningen uit bibliotheek
  const defaultIds = getDefaultOefIds();
  oefeningen = defaultIds
    .map(id => bibliotheek.find(o => o.id === id))
    .filter(Boolean)
    .map(o => ({ naam: o.naam, cat: o.cat||'', dur: o.dur, desc: o.desc||'', url: o.url||'', imgs: o.imgs ? [...o.imgs] : [], tekening: o.tekening ? JSON.parse(JSON.stringify(o.tekening)) : null }));
  const { nextMonday, nextWoensdag }=getNextWeekBounds();
  const targetDate=dag==='Maandag'?nextMonday:nextWoensdag;
  const y=targetDate.getFullYear();
  const m=String(targetDate.getMonth()+1).padStart(2,'0');
  const d=String(targetDate.getDate()).padStart(2,'0');
  const datumStr=`${y}-${m}-${d}`;
  document.getElementById('f-naam').value=defaultNaam(datumStr);
  document.getElementById('f-datum').value=datumStr;
  document.getElementById('f-dag').value=dag||'Woensdag';
  document.getElementById('f-notes').value='';
  document.getElementById('form-title').textContent='Nieuwe training';
  document.getElementById('del-btn').style.display='none';
  document.getElementById('datum-hint').classList.remove('show');
  document.getElementById('f-datum').classList.remove('error');
  renderAanwezigheid(null); // default iedereen aanwezig
  window._formAfmeldRedenen = {};
  window._formAfmeldToelichtingen = {};
  renderOefFormList(); showScreen('overzicht'); showMainTab('nieuw');
}

function editCurrentTraining() {
  editIndex=currentTrainingIdx;
  const t=trainingen[editIndex];
  oefeningen=t.oefeningen.map(o=>({...o,imgs:o.imgs?[...o.imgs]:[]}));
  document.getElementById('f-naam').value=t.naam;
  document.getElementById('f-datum').value=t.datum||'';
  document.getElementById('f-dag').value=t.dag;
  document.getElementById('f-notes').value=t.notes||'';
  document.getElementById('form-title').textContent='Training bewerken';
  document.getElementById('del-btn').style.display='';
  document.getElementById('datum-hint').classList.remove('show');
  document.getElementById('f-datum').classList.remove('error');
  renderAanwezigheid(t.aanwezig||null);
  window._formAfmeldRedenen = t.afmeldRedenen ? {...t.afmeldRedenen} : {};
  window._formAfmeldToelichtingen = t.afmeldToelichtingen ? {...t.afmeldToelichtingen} : {};
  renderOefFormList(); showScreen('overzicht'); showMainTab('nieuw');
}

async function saveTraining() {
  const naam=document.getElementById('f-naam').value.trim();
  const datum=document.getElementById('f-datum').value;
  if (!naam) { alert('Vul een naam in'); return; }
  const t={ naam, dag:document.getElementById('f-dag').value, datum, notes:document.getElementById('f-notes').value, oefeningen:[...oefeningen], aanwezig: getAanwezigen(), afmeldRedenen: window._formAfmeldRedenen || {}, afmeldToelichtingen: window._formAfmeldToelichtingen || {} };
  window._formAfmeldRedenen = {};
  window._formAfmeldToelichtingen = {};
  if (editIndex>=0) t.id=trainingen[editIndex].id;
  try {
    setSyncStatus('loading', 'Opslaan...');
    await window._saveToFirebase(t);
    showMainTab('overzicht');
  } catch(err) {
    alert('Opslaan mislukt: ' + (err.code || err.message || String(err)));
  }
}

async function deleteTraining() {
  if (!confirm('Training verwijderen?')) return;
  await window._deleteFromFirebase(trainingen[editIndex].id);
  editIndex=-1; showMainTab('overzicht');
}

// Render alvast zonder data
window.closeLightbox = closeLightbox;
window.deleteTraining = deleteTraining;
window.editCurrentTraining = editCurrentTraining;
window.goBack = goBack;
window.lightboxNav = lightboxNav;
window.newTraining = newTraining;
window.openEditOefeningFromForm = openEditOefeningFromForm;
window.openLightbox = openLightbox;
window.openLightboxForOef = openLightboxForOef;
window.openNieuweOef = openNieuweOef;
window.openTekening = openTekening;
window.tekeningKlaar = tekeningKlaar;
window.tekeningTerug = tekeningTerug;
window.verwijderTempTekening = verwijderTempTekening;
window.tkVeld = tkVeld;
window.tkUndo = tkUndo;
window.tkVerwijder = tkVerwijder;
window.tkWis = tkWis;
window.tkCat = tkCat;
window.tkPadSoort = tkPadSoort;
window.tkLijnHoek = tkLijnHoek;
window.tkLijnRecht = tkLijnRecht;
window.tacPresenteer = tacPresenteer;
window.deelTactiek = deelTactiek;
window.tkSelTeam = tkSelTeam;
window.tkSelWis = tkSelWis;
window.tkSelKopie = tkSelKopie;
window.tkSelVerwijder = tkSelVerwijder;
window.tkAccent = tkAccent;
window.tkZoneKleur = tkZoneKleur;
window.tkZoneVolgend = tkZoneVolgend;
window.bibModus = bibModus;
window.tacOpen = tacOpen;
window.tacTerug = tacTerug;
window.tacNieuw = tacNieuw;
window.tacBewerkMeta = tacBewerkMeta;
window.tacKopieer = tacKopieer;
window.tacVerwijder = tacVerwijder;
window.tacFormOpslaan = tacFormOpslaan;
window.tacFormTerug = tacFormTerug;
window.tacRenderLijst = tacRenderLijst;
window.tacSituatieNieuw = tacSituatieNieuw;
window.tacSituatieBewerk = tacSituatieBewerk;
window.tacSituatieKopie = tacSituatieKopie;
window.tacSituatieWis = tacSituatieWis;
window.tacEdit = tacEdit;
window.tkUitlegInvoer = tkUitlegInvoer;
window.tkPauzeKies = tkPauzeKies;
window.tkSnelheid = tkSnelheid;
window.tkFrameDuur = tkFrameDuur;
window.deelTraining = deelTraining;
window.deelOefView = deelOefView;
window.deelBibView = deelBibView;
window.deelTm = deelTm;
window.tkFull = tkFull;
window.tkFrameNav = tkFrameNav;
window.tkFrameNieuw = tkFrameNieuw;
window.tkFrameWis = tkFrameWis;
window.tkSpeelEditor = tkSpeelEditor;
window.tkKies = tkKies;
window.openOefeningView = openOefeningView;
window.openTraining = openTraining;
window.removeImg = removeImg;
window.saveOefening = saveOefening;
window.saveTraining = saveTraining;
window.showMainTab = showMainTab;
window.showScreen = showScreen;
window.sluitTrainingsmodus = sluitTrainingsmodus;
window.switchToEditOef = switchToEditOef;
window.terugNaarTraining = terugNaarTraining;
window.terugVanuitEdit = terugVanuitEdit;
window.tmTab = tmTab;
window.tmVolgende = tmVolgende;
window.tmVorige = tmVorige;
window.toggleAanwezigheidPill = toggleAanwezigheidPill;
window.toggleHistorie = toggleHistorie;
window.verwijderOpmerking = verwijderOpmerking;
window.voegOpmerkingToe = voegOpmerkingToe;
window.renderOverzicht = renderOverzicht;
window.setSyncStatus = setSyncStatus;
window.renderBibliotheek = renderBibliotheek;
window.renderKiesBibliotheek = renderKiesBibliotheek;
window.openLibOefView = openLibOefView;
window.openNieuweLibOef = openNieuweLibOef;
window.openEditLibOef = openEditLibOef;
window.verwijderLibOef = verwijderLibOef;
window.openKiesBibliotheek = openKiesBibliotheek;
window.selecteerUitBibliotheek = selecteerUitBibliotheek;
window.saveOefeningEnBibliotheek = saveOefeningEnBibliotheek;
window.openStatistieken = openStatistieken;
window.statsTab = statsTab;
window.openSpeelsterDetail = openSpeelsterDetail;
window.navigeerWeek = navigeerWeek;
window.updateAanwezigheid = updateAanwezigheid;
window.toggleAanwezigheidDropdown = toggleAanwezigheidDropdown;
window.openTrainingsmodus = openTrainingsmodus;
window.tmGaNaar = tmGaNaar;
window.toggleDefaultOefening = toggleDefaultOefening;
window.renderOverzicht();
