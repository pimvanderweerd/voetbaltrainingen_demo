// firebase.js: init, laden, opslaan, polling
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

async function laadTrainingen() {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout — geen verbinding')), 10000));
  try {
    const snap = await Promise.race([db.collection('trainingen').get(), timeout]);
    trainingen = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setSyncStatus('ok', 'Verbonden — ' + new Date().toLocaleTimeString('nl-NL', {hour:'2-digit',minute:'2-digit'}));
    renderOverzicht();
    window._ldT = true; delenToon();
  } catch(err) {
    setSyncStatus('error', 'Verbinding mislukt: ' + (err.code || err.message || String(err)));
    console.error('laadTrainingen fout:', err);
  }
}

window._saveToFirebase = async function(t) {
  const id = t.id || crypto.randomUUID();
  const oefeningen = (t.oefeningen || []).map(o => ({
    naam: o.naam || '',
    dur: o.dur || '?',
    desc: o.desc || '',
    url: o.url || '',
    imgs: (o.imgs || []).filter(img => typeof img === 'string' && img.length > 0),
    tekening: o.tekening || null
  }));
  const data = {
    naam: t.naam || '',
    dag: t.dag || 'Woensdag',
    datum: t.datum || '',
    intensiteit: t.intensiteit || 'Middel',
    notes: t.notes || '',
    oefeningen: oefeningen,
    aanwezig: t.aanwezig || SPEELSTERS,
    afmeldRedenen: t.afmeldRedenen || {},
    afmeldToelichtingen: t.afmeldToelichtingen || {}
  };
  const dataStr = JSON.stringify(data);
  const kb = Math.round(dataStr.length * 0.75 / 1024);
  console.log('Totale data voor opslaan: ' + kb + ' KB');
  if (kb > 900) {
    throw new Error('Document te groot (' + kb + ' KB). Gebruik kleinere afbeeldingen.');
  }
  await db.collection('trainingen').doc(id).set(data);
  await laadTrainingen();
  return id;
};

window._deleteFromFirebase = async function(id) {
  await db.collection('trainingen').doc(id).delete();
  await laadTrainingen();
};

async function laadBibliotheek() {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000));
  try {
    const snap = await Promise.race([db.collection('bibliotheek').get(), timeout]);
    bibliotheek = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderBibliotheek();
    window._ldB = true; delenToon();
  } catch(err) {
    console.error('Bibliotheek fout:', err.message);
  }
}

window._saveLibToFirebase = async function(o) {
  const id = o.id || crypto.randomUUID();
  const data = {
    naam: o.naam || '',
    cat: o.cat || '',
    dur: o.dur || '?',
    desc: o.desc || '',
    url: o.url || '',
    imgs: (o.imgs || []).filter(img => typeof img === 'string' && img.length > 0),
    tekening: o.tekening || null,
    opmerkingen: (o.opmerkingen || []).map(op => ({ tekst: op.tekst || '', datum: op.datum || '' }))
  };
  const dataStr = JSON.stringify(data);
  const kb = Math.round(dataStr.length * 0.75 / 1024);
  if (kb > 900) throw new Error('Afbeeldingen te groot (' + kb + ' KB)');
  await db.collection('bibliotheek').doc(id).set(data);
  await laadBibliotheek();
  return id;
};

window._deleteLibFromFirebase = async function(id) {
  await db.collection('bibliotheek').doc(id).delete();
  await laadBibliotheek();
};
async function laadTactieken() {
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000));
  try {
    const snap = await Promise.race([db.collection('tactieken').get(), timeout]);
    const nieuw = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const gewijzigd = JSON.stringify(nieuw) !== JSON.stringify(tactieken);
    tactieken = nieuw;
    window._ldA = true;
    if (typeof delenToon === 'function') delenToon();
    if (gewijzigd) {
      tacRenderLijst();
      const dt = document.getElementById('screen-tactiek-detail');
      if (dt && dt.classList.contains('active')) tacRenderDetail();
    }
  } catch(err) {
    console.error('Tactieken fout:', err.message);
  }
}

window._saveTactiekToFirebase = async function(a) {
  const id = a.id || crypto.randomUUID();
  const data = {
    naam: a.naam || '',
    cat: a.cat || '',
    desc: a.desc || '',
    situaties: JSON.parse(JSON.stringify(a.situaties || [])),
    bijgewerkt: new Date().toISOString()
  };
  const kb = Math.round(JSON.stringify(data).length * 0.75 / 1024);
  if (kb > 900) throw new Error('Analyse te groot (' + kb + ' KB). Splits hem op in meerdere analyses.');
  await db.collection('tactieken').doc(id).set(data);
  await laadTactieken();
  return id;
};

window._deleteTactiekFromFirebase = async function(id) {
  await db.collection('tactieken').doc(id).delete();
  await laadTactieken();
};
window.laadTrainingen = laadTrainingen;
window.laadBibliotheek = laadBibliotheek;
window.laadTactieken = laadTactieken;
laadTrainingen();
laadBibliotheek();
laadTactieken();
setInterval(laadTrainingen, 30000);
setInterval(laadBibliotheek, 30000);
setInterval(laadTactieken, 30000);
