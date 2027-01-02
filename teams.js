// teams.js: teamkeuze, spelers en trainers per team
let TEAM = new URLSearchParams(location.search).get('team');
try { TEAM = TEAM || localStorage.getItem('test_team'); } catch (e) {}
let teamData = {}, teamSpelers = [];

function teamRef(col) { return db.collection('teams').doc(TEAM).collection(col); }

async function startTeam() {
  const btn = document.createElement('button');
  btn.id = 'team-knop';
  btn.style.cssText = 'margin-left:auto;font:600 16px Barlow,sans-serif;min-height:44px;padding:0 14px;border-radius:8px;border:0;background:#B81416;color:#fff;flex-shrink:0;cursor:pointer';
  btn.id = 'team-knop';
  btn.setAttribute('aria-label', 'Mijn instellingen');
  btn.style.textAlign = 'right';
  btn.style.lineHeight = '1.2';
  btn.style.maxWidth = '50vw';
  toonKnop(btn);
  btn.onclick = e => { e.stopPropagation(); teamMenu(); };
  const balk = document.querySelector('.app-topbar');
  balk.style.display = 'flex';
  balk.style.alignItems = 'center';
  balk.appendChild(btn);
  if (gebruiker && !isBeheerder() && !gebruiker.teams.includes(TEAM)) TEAM = gebruiker.teams[0];
  try {
    const doc = TEAM ? await db.collection('teams').doc(TEAM).get() : null;
    if (!doc || !doc.exists) { TEAM = null; laadBibliotheek(); return isBeheerder() ? teamBeheer(true) : setSyncStatus('error', 'Je team bestaat niet. Meld dit bij de beheerder.'); }
    teamData = doc.data();
    toonKnop(btn);
    const snap = await teamRef('spelers').get();
    teamSpelers = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.naam.localeCompare(b.naam, 'nl'));
  } catch (e) {
    return setSyncStatus('error', 'Team laden mislukt: ' + (e.code || e.message));
  }
  // bestaande lijsten ter plekke vullen, zodat app.js niet verbouwd hoeft te worden
  SPEELSTERS.splice(0, SPEELSTERS.length, ...teamSpelers.map(s => s.naam));
  Object.keys(SPEELSTER_INTREDE).forEach(k => delete SPEELSTER_INTREDE[k]);
  teamSpelers.forEach(s => { if (s.intrede) SPEELSTER_INTREDE[s.naam] = s.intrede; });
  SPEELSTER_PROFIEL.splice(0, SPEELSTER_PROFIEL.length, ...teamSpelers.map(s => ({ naam: s.naam, sterk: s.sterk || '', beter: s.beter || '', ontwikkel: s.ontwikkel || '' })));
  toonTrainers();
  [laadTrainingen, laadBibliotheek, laadTactieken].forEach(f => { f(); setInterval(f, 30000); });
}

const mijnNaam = () => gebruiker.naam || gebruiker.email.split('@')[0];
const mijnRol = () => isBeheerder() ? 'Beheerder' : 'Trainer';

// knop rechtsboven: naam, daaronder rol en actief team
function toonKnop(btn) {
  btn.replaceChildren(...[mijnNaam() + (aanvraagAantal ? ' (' + aanvraagAantal + ' nieuw)' : '') + ' ▾', mijnRol() + (teamData.naam ? ', ' + teamData.naam : '')].map((tekst, i) => {
    const regel = document.createElement('div');
    regel.textContent = tekst;
    regel.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis' + (i ? ';font-weight:400;font-size:13px' : '');
    return regel;
  }));
}

const teamSchema = () => teamData.schema?.length ? teamData.schema : [
  { dag: 'Maandag', duur: 80, trainer: teamData.trainerMa || '' },
  { dag: 'Woensdag', duur: 90, trainer: teamData.trainerWo || '' }
];

function toonTrainers() {
  zetSchema(teamSchema());
  const keuze = document.getElementById('f-dag');
  const huidig = keuze.value;
  keuze.replaceChildren(...DAGEN.map(dag => {
    const s = SCHEMA.find(x => x.dag === dag);
    return new Option(s ? dag + (s.trainer ? ' (' + s.trainer + ')' : '') + ', ' + s.duur + ' min' : dag, dag);
  }));
  keuze.value = huidig || SCHEMA[0].dag;
  renderOverzicht();
}

// alleen beheerder (ook afgedwongen door de regels)
function teamVerwijderen(id, naam) {
  const d = scherm('weg-scherm', 'Team verwijderen?', `<p style="color:#B81416;font-weight:600">Let op: dit kan niet ongedaan worden gemaakt.</p>
<p id="w-wat"></p><label id="w-label"></label><input id="w-naam" autocomplete="off" style="${VELD}">
<button id="w-ok" style="${ROOD}" disabled>Definitief verwijderen</button><button id="w-terug" style="${WIT}">Annuleren</button>`);
  const el = x => d.querySelector('#w-' + x);
  el('wat').textContent = 'Van "' + naam + '" verdwijnen alle spelers, trainingen, aanwezigheid en tactieken. De bibliotheek blijft.';
  el('label').textContent = 'Typ ter bevestiging de teamnaam: ' + naam;
  el('ok').style.opacity = '0.4';
  el('naam').oninput = () => {
    el('ok').disabled = el('naam').value.trim() !== naam.trim();
    el('ok').style.opacity = el('ok').disabled ? '0.4' : '1';
  };
  el('terug').onclick = () => d.remove();
  el('ok').onclick = async () => {
    el('ok').disabled = el('terug').disabled = true;
    meld(d, 'Bezig met verwijderen...');
    try {
      const team = db.collection('teams').doc(id);
      for (const soort of ['spelers', 'trainingen', 'tactieken']) {
        const docs = (await team.collection(soort).get()).docs;
        for (let i = 0; i < docs.length; i += 400) {
          const batch = db.batch();
          docs.slice(i, i + 400).forEach(x => batch.delete(x.ref));
          await batch.commit();
        }
      }
      const leden = (await db.collection('gebruikers').where('teams', 'array-contains', id).get()).docs;
      await Promise.all(leden.map(x => x.ref.update({ teams: firebase.firestore.FieldValue.arrayRemove(id) })));
      const zonder = leden.filter(x => x.data().rol !== 'beheerder' && x.data().teams.length === 1).map(x => x.data().naam || x.id);
      await team.delete();
      const ander = (await db.collection('teams').get()).docs[0];
      const klaar = scherm('weg-scherm', 'Team verwijderd', `<p id="w-uit"></p><button id="w-verder" style="${ROOD}">Verder</button>`);
      klaar.querySelector('#w-uit').textContent = '"' + naam + '" is verwijderd.' + (zonder.length ? ' Zonder team en dus zonder toegang: ' + zonder.join(', ') + '.' : '');
      klaar.querySelector('#w-verder').onclick = () => kiesTeam(ander ? ander.id : '');
    } catch (e) {
      meld(d, 'Verwijderen niet afgerond: ' + (e.code || e.message) + '. Probeer het opnieuw.');
      el('ok').disabled = el('terug').disabled = false;
    }
  };
}

function kiesTeam(id) {
  try { localStorage.setItem('test_team', id); } catch (e) {}
  location.href = location.pathname;
}

const KNOP = 'font:600 16px Barlow,sans-serif;min-height:44px;border-radius:8px;cursor:pointer;padding:0 14px;';
const ROOD = KNOP + 'background:#B81416;color:#fff;border:0;';
const VELD = 'font:inherit;padding:10px;border:1px solid #ccc;border-radius:8px;min-height:44px;box-sizing:border-box;width:100%;background:#fff;color:#1c1c1c';
const KAART = 'background:#fff;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:8px';
const TITEL = "margin:0;font:700 22px 'Barlow Condensed',sans-serif";

async function teamMenu() {
  const open = document.getElementById('team-menu');
  if (open) return open.remove();
  const m = document.createElement('div');
  m.id = 'team-menu';
  m.style.cssText = KAART + ';position:fixed;right:8px;top:64px;z-index:100000;min-width:14rem;max-height:70vh;overflow:auto;box-shadow:0 6px 24px rgba(0,0,0,.25);color:#1c1c1c';
  document.body.appendChild(m);
  const titel = document.createElement('h2');
  titel.style.cssText = TITEL;
  titel.textContent = mijnNaam();
  m.appendChild(titel);
  const regel = (tekst, stijl) => {
    const p = document.createElement('div');
    p.textContent = tekst;
    p.style.cssText = stijl;
    m.appendChild(p);
  };
  regel(mijnRol() + ', ' + gebruiker.email, 'font-size:14px;color:#555;overflow-wrap:anywhere');
  const lijn = () => m.appendChild(document.createElement('hr')).style.width = '100%';
  lijn();
  regel('Wissel van team', 'font-weight:600');
  const item = (tekst, actie, actief) => {
    const b = document.createElement('button');
    b.style.cssText = KNOP + 'text-align:left;border:0;color:#1c1c1c;background:' + (actief ? '#fbeaea' : '#fff');
    b.textContent = tekst;
    b.onclick = () => { m.remove(); actie(); };
    m.appendChild(b);
  };
  try {
    const snap = isBeheerder() ? await db.collection('teams').get()
      : (await Promise.all(gebruiker.teams.map(id => db.collection('teams').doc(id).get()))).filter(t => t.exists);
    snap.forEach(t => item((t.id === TEAM ? '✓ ' : '') + t.data().naam, () => kiesTeam(t.id), t.id === TEAM));
  } catch (e) { item('Teams ophalen mislukt', () => {}); }
  lijn();
  if (TEAM) item('Dit team beheren', () => teamBeheer(false));
  if (isBeheerder()) {
    item('+ Nieuw team', () => teamBeheer(true));
    item('Gebruikers', gebruikersBeheer);
  }
  item('Uitloggen', uitloggen);
}

function teamBeheer(nieuw) {
  document.getElementById('team-beheer')?.remove();
  const bewerk = !nieuw && !!TEAM;
  let namen = bewerk ? teamSpelers.map(s => s.naam) : [];
  const d = document.createElement('div');
  d.id = 'team-beheer';
  d.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#f4f4f4;color:#1c1c1c;overflow:auto';
  const veld = (label, id) => `<label>${label}<input id="tb-${id}" style="${VELD}"></label>`;
  d.innerHTML = `<div style="background:#B81416;color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between">
<h1 style="margin:0;font:700 28px 'Barlow Condensed',sans-serif">${bewerk ? 'Team beheren' : 'Nieuw team'}</h1><button id="tb-terug" style="${KNOP}background:none;color:#fff;border:1px solid #fff">Terug</button></div>
<div style="max-width:32rem;margin:0 auto;padding:12px;display:flex;flex-direction:column;gap:12px">
<div style="${KAART}"><h2 style="${TITEL}">Team</h2>${veld('Teamnaam', 'naam')}</div>
<div style="${KAART}"><h2 style="${TITEL}">Trainingen</h2><div id="tb-dagen" style="display:flex;flex-direction:column;gap:10px"></div>
<button id="tb-dag" style="${KNOP}background:#fff;color:#B81416;border:1px solid #B81416">+ Trainingsdag</button></div>
<div style="${KAART}"><h2 id="tb-teller" style="${TITEL}"></h2><div id="tb-lijst"></div>
<p style="margin:10px 0 6px;font-size:14px;line-height:1.4">Eén naam per regel, zonder nummers of tekens ervoor. Dubbele naam? Zet er een letter achter. Dan <b>Voeg toe</b> en <b>Opslaan</b>.</p>
<textarea id="tb-nieuw" rows="4" placeholder="Naam, of plak een lijst" aria-label="Nieuwe speler" style="${VELD}"></textarea>
<button id="tb-voeg" style="${KNOP}background:#fff;color:#B81416;border:1px solid #B81416">Voeg toe</button></div>
<div id="tb-fout" role="alert" style="color:#b00"></div><button id="tb-ok" style="${ROOD}">Opslaan</button></div>`;
  document.body.appendChild(d);
  const el = x => document.getElementById('tb-' + x);
  if (bewerk) {
    el('naam').value = teamData.naam || '';
  }
  el('naam').readOnly = !isBeheerder();
  // grijs: alleen de beheerder kan de teamnaam wijzigen
  if (!isBeheerder()) el('naam').style.cssText += ';background:#e9e9e9;color:#666;cursor:not-allowed';
  const dagRij = s => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;border-bottom:1px solid #eee;padding-bottom:8px';
    r.innerHTML = `<select aria-label="Dag" style="${VELD};flex:1 1 9rem">${DAGEN.map(d => `<option>${d}</option>`).join('')}</select>
<input type="number" min="15" max="240" step="5" aria-label="Duur in minuten" style="${VELD};width:5rem">min
<input placeholder="Trainer" aria-label="Trainer" style="${VELD};flex:1 1 8rem"><button aria-label="Dag verwijderen" style="${KNOP}border:0;background:none;color:#666">✕</button>`;
    const [duur, trainer] = r.querySelectorAll('input');
    r.querySelector('select').value = s.dag;
    duur.value = s.duur;
    trainer.value = s.trainer || '';
    r.querySelector('button').onclick = () => r.remove();
    el('dagen').appendChild(r);
  };
  (bewerk ? teamSchema() : [{ dag: 'Maandag', duur: 75 }]).forEach(dagRij);
  el('dag').onclick = () => {
    const bezet = [...el('dagen').querySelectorAll('select')].map(x => x.value);
    const vrij = DAGEN.find(d => !bezet.includes(d));
    if (vrij) dagRij({ dag: vrij, duur: 75 });
  };
  const teken = () => {
    el('teller').textContent = 'Spelers (' + namen.length + ')';
    el('lijst').replaceChildren(...namen.map((n, i) => {
      const r = document.createElement('div');
      r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #eee';
      r.append(n);
      const x = document.createElement('button');
      x.textContent = '✕';
      x.setAttribute('aria-label', n + ' verwijderen');
      x.style.cssText = KNOP + 'border:0;background:none;color:#666';
      x.onclick = () => { namen.splice(i, 1); teken(); };
      r.appendChild(x);
      return r;
    }));
  };
  const voegToe = () => {
    const dubbel = [];
    el('nieuw').value.split(/[\n,;]/).map(s => s.trim()).filter(Boolean).forEach(n => {
      if (namen.some(m => m.toLowerCase() === n.toLowerCase())) dubbel.push(n); else namen.push(n);
    });
    // dubbele namen blijven in het invoerveld staan, zodat je ze kunt aanpassen
    el('nieuw').value = dubbel.join('\n');
    el('fout').textContent = dubbel.length ? 'Staat er al in: ' + dubbel.join(', ') + '. Zet er een letter achter.' : '';
    teken();
    return !dubbel.length;
  };
  teken();
  el('lijst').insertAdjacentHTML('afterend', '<p style="margin:6px 0 0;font-size:13px;color:#666">Toevoegen en verwijderen geldt pas na <b>Opslaan</b>.</p>');
  el('voeg').onclick = voegToe;
  if (bewerk && isBeheerder()) {
    const weg = document.createElement('button');
    weg.textContent = 'Team verwijderen';
    weg.style.cssText = KNOP + 'background:none;color:#B81416;border:1px solid #B81416;margin-top:24px';
    weg.onclick = () => teamVerwijderen(TEAM, teamData.naam);
    el('ok').parentNode.appendChild(weg);
  }
  const stand = () => JSON.stringify([namen, [...d.querySelectorAll('input,select,textarea')].map(x => x.value)]);
  const begin = stand();
  el('terug').onclick = () => {
    if (stand() === begin || confirm('Je wijzigingen zijn nog niet opgeslagen. Toch teruggaan?')) d.remove();
  };
  el('ok').onclick = async () => {
    if (!voegToe()) return el('fout').scrollIntoView();
    const naam = el('naam').value.trim();
    const id = bewerk ? TEAM : naam.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id || !naam) return el('fout').textContent = 'Vul een teamnaam in.';
    const schema = [...el('dagen').children].map(r => {
      const [duur, trainer] = r.querySelectorAll('input');
      return { dag: r.querySelector('select').value, duur: parseInt(duur.value, 10), trainer: trainer.value.trim() };
    });
    if (!schema.length) return el('fout').textContent = 'Kies minstens een trainingsdag.';
    if (new Set(schema.map(s => s.dag)).size !== schema.length) return el('fout').textContent = 'Elke dag kan maar een keer.';
    if (schema.some(s => !(s.duur >= 15 && s.duur <= 240))) return el('fout').textContent = 'Vul een duur in tussen 15 en 240 minuten.';
    const oud = bewerk ? teamSpelers : [];
    const weg = oud.filter(s => !namen.includes(s.naam));
    if (weg.length && !confirm('Verwijderen uit het team: ' + weg.map(s => s.naam).join(', ') + '?')) return;
    el('ok').disabled = true;
    try {
      const team = db.collection('teams').doc(id);
      if (!bewerk && (await team.get()).exists) throw new Error('Dit team bestaat al.');
      const batch = db.batch();
      batch.set(team, { naam, schema }, { merge: true });
      weg.forEach(s => batch.delete(team.collection('spelers').doc(s.id)));
      namen.filter(n => !oud.some(s => s.naam === n)).forEach(n => batch.set(team.collection('spelers').doc(), { naam: n }));
      await batch.commit();
      kiesTeam(id);
    } catch (e) {
      el('fout').textContent = 'Opslaan mislukt: ' + e.message;
      el('ok').disabled = false;
    }
  };
}
