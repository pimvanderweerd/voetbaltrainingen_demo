// bib.js: oefeningen delen en toegangsaanvragen. Geladen na auth.js.
const mijnUid = () => firebase.auth().currentUser.uid;
const vanMij = o => o.eigenaar === mijnUid();
const magBewerken = o => vanMij(o) || isBeheerder();
let bibTab = 'club', namenGezet = false, aanvraagAantal = 0;

const inTab = o => bibTab === 'mijn' ? vanMij(o)
  : bibTab === 'gedeeld' ? !vanMij(o) && (o.gedeeldMet || []).includes(mijnUid())
  : o.openbaar === true;

function bibVelden(id) {
  const o = bibliotheek.find(x => x.id === id);
  if (!o) return { eigenaar: mijnUid(), gedeeldMet: [], openbaar: false };
  const v = { gedeeldMet: o.gedeeldMet || [], openbaar: !!o.openbaar };
  if (o.eigenaar) v.eigenaar = o.eigenaar;
  return v;
}

async function bibDocs() {
  const col = db.collection('bibliotheek');
  if (!namenGezet) {
    await db.collection('namen').doc(mijnUid()).set({ naam: mijnNaam() });
    namenGezet = true;
  }
  if (isBeheerder()) {
    const n = (await db.collection('aanvragen').get()).size;
    if (n !== aanvraagAantal) { aanvraagAantal = n; const k = document.getElementById('team-knop'); if (k) toonKnop(k); }
    const docs = (await col.get()).docs;
    // oude oefeningen zonder zichtbaarheid worden eenmalig openbaar (Club)
    const oud = docs.filter(d => d.data().openbaar === undefined);
    await Promise.all(oud.map(d => d.ref.update({ openbaar: true, gedeeldMet: [] })));
    return oud.length ? (await col.get()).docs : docs;
  }
  const snaps = await Promise.all([
    col.where('openbaar', '==', true).get(),
    col.where('eigenaar', '==', mijnUid()).get(),
    col.where('gedeeldMet', 'array-contains', mijnUid()).get()
  ]);
  return [...new Map(snaps.flatMap(s => s.docs).map(d => [d.id, d])).values()];
}

function tekenTabs() {
  let t = document.getElementById('bib-tabs');
  if (!t) {
    t = document.createElement('div');
    t.id = 'bib-tabs';
    t.style.cssText = 'display:flex;gap:6px;margin-bottom:10px';
    document.getElementById('bib-list').before(t);
  }
  t.replaceChildren(...[['mijn', 'Mijn'], ['gedeeld', 'Met mij gedeeld'], ['club', 'Club']].map(([id, label]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = (id === bibTab ? ROOD : WIT) + ';flex:1';
    b.onclick = () => { bibTab = id; renderBibliotheek(); };
    return b;
  }));
}

const _render = renderBibliotheek;
renderBibliotheek = function () {
  if (!gebruiker) return;
  tekenTabs();
  _render();
  document.querySelectorAll('#bib-list [onclick*="verwijderLibOef"], #bib-list [onclick*="openEditLibOef"]').forEach(k => {
    const o = bibliotheek[+k.getAttribute('onclick').match(/LibO?e?f?\w*\((\d+)/)?.[1]];
    if (o && !magBewerken(o)) k.style.display = 'none';
  });
};
window.renderBibliotheek = renderBibliotheek;

const _open = openLibOefView;
openLibOefView = function (idx) {
  _open(idx);
  const o = bibliotheek[idx], mag = magBewerken(o);
  document.querySelector('#screen-bib-view [onclick^="openEditLibOef"]').style.display = mag ? '' : 'none';
  document.getElementById('bib-acties')?.remove();
  const rij = document.createElement('div');
  rij.id = 'bib-acties';
  rij.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px';
  const knop = (label, actie) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = WIT;
    b.onclick = actie;
    rij.appendChild(b);
  };
  if (mag) knop('Deel met', () => deelScherm(o));
  if (mag) knop('Verwijderen', () => verwijderLibOef(idx));
  if (!vanMij(o)) knop('Kopieer naar Mijn', async () => {
    try {
      await window._saveLibToFirebase({ ...o, id: undefined, opmerkingen: [] });
      bibTab = 'mijn';
      showScreen('overzicht'); showMainTab('bibliotheek'); renderBibliotheek();
    } catch (e) { alert('Kopiëren mislukt: ' + e.message); }
  });
  document.getElementById('bib-view-meta').before(rij);
};
window.openLibOefView = openLibOefView;

async function deelScherm(o) {
  const d = scherm('deel-scherm', 'Deel met', `<div id="d-lijst" style="display:flex;flex-direction:column;gap:10px"></div>
<button id="d-ok" style="${ROOD}">Opslaan</button><button id="d-terug" style="${WIT}">Terug</button>`);
  d.querySelector('#d-terug').onclick = () => d.remove();
  const vink = (tekst, waarde, aan) => {
    const l = document.createElement('label'), v = document.createElement('input');
    v.type = 'checkbox'; v.value = waarde; v.checked = aan;
    l.append(v, ' ' + tekst);
    d.querySelector('#d-lijst').appendChild(l);
  };
  try {
    vink('Club: openbaar voor alle trainers', '*', !!o.openbaar);
    const namen = await db.collection('namen').get();
    namen.forEach(n => { if (n.id !== o.eigenaar) vink(n.data().naam, n.id, (o.gedeeldMet || []).includes(n.id)); });
  } catch (e) { return meld(d, foutTekst(e)); }
  d.querySelector('#d-ok').onclick = async () => {
    const aan = [...d.querySelectorAll('input:checked')].map(v => v.value);
    try {
      await db.collection('bibliotheek').doc(o.id).update({ openbaar: aan.includes('*'), gedeeldMet: aan.filter(v => v !== '*') });
      d.remove();
      await laadBibliotheek();
      showScreen('overzicht'); showMainTab('bibliotheek');
    } catch (e) { meld(d, foutTekst(e)); }
  };
}

const _geen = schermGeenToegang;
schermGeenToegang = async function (user, tekst) {
  _geen(user, tekst);
  if (tekst) return;
  const d = document.getElementById('auth-scherm');
  const ref = db.collection('aanvragen').doc(user.email.toLowerCase());
  try {
    if ((await ref.get()).exists) return meld(d, 'Aanvraag verstuurd. De beheerder moet hem nog goedkeuren.');
  } catch (e) { return meld(d, foutTekst(e)); }
  const vak = document.createElement('div');
  vak.style.cssText = 'display:flex;flex-direction:column;gap:8px';
  vak.innerHTML = `<label>Je naam<input maxlength="60" style="${VELD}"></label><button style="${ROOD}">Vraag toegang aan</button>`;
  vak.querySelector('input').value = user.displayName || '';
  vak.querySelector('button').onclick = async () => {
    const naam = vak.querySelector('input').value.trim();
    if (!naam) return meld(d, 'Vul je naam in.');
    try { await ref.set({ naam }); vak.remove(); meld(d, 'Aanvraag verstuurd.'); } catch (e) { meld(d, foutTekst(e)); }
  };
  d.querySelector('#a-weer').before(vak);
};

const _beheer = gebruikersBeheer;
gebruikersBeheer = async function () {
  await _beheer();
  const d = document.getElementById('gebruikers-scherm');
  try {
    const [vragen, teams] = await Promise.all([db.collection('aanvragen').get(), db.collection('teams').get()]);
    const vak = document.createElement('div');
    vragen.forEach(a => {
      const blok = document.createElement('div');
      blok.style.cssText = 'border:2px solid #B81416;border-radius:8px;padding:10px;margin-bottom:8px;display:flex;flex-direction:column;gap:8px';
      const kop = document.createElement('b');
      kop.textContent = 'Aanvraag: ' + a.data().naam + ' (' + a.id + ')';
      blok.appendChild(kop);
      teams.forEach(t => {
        const l = document.createElement('label'), v = document.createElement('input');
        v.type = 'checkbox'; v.value = t.id;
        l.append(v, ' ' + t.data().naam);
        blok.appendChild(l);
      });
      const knop = (label, stijl, actie) => {
        const b = document.createElement('button');
        b.textContent = label; b.style.cssText = stijl;
        b.onclick = async () => { try { if (await actie() !== false) gebruikersBeheer(); } catch (e) { meld(d, foutTekst(e)); } };
        blok.appendChild(b);
      };
      knop('Goedkeuren', ROOD, async () => {
        const kies = [...blok.querySelectorAll('input:checked')].map(v => v.value);
        if (!kies.length) { meld(d, 'Kies minstens een team.'); return false; }
        const batch = db.batch();
        batch.set(db.collection('gebruikers').doc(a.id), { naam: a.data().naam, rol: 'trainer', teams: kies });
        batch.delete(a.ref);
        await batch.commit();
        aanvraagAantal--;
      });
      knop('Afwijzen', WIT, async () => { await a.ref.delete(); aanvraagAantal--; });
      vak.appendChild(blok);
    });
    d.querySelector('#g-lijst').before(vak);
    toonKnop(document.getElementById('team-knop'));
  } catch (e) { meld(d, foutTekst(e)); }
};
