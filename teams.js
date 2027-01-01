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

function toonTrainers() {
  const ma = teamData.trainerMa || '', wo = teamData.trainerWo || '';
  const kop = document.querySelectorAll('.trainer');
  if (kop[0]) kop[0].textContent = ma;
  if (kop[1]) kop[1].textContent = wo;
  const optie = (dag, naam, min) => {
    const o = document.querySelector('#f-dag option[value="' + dag + '"]');
    if (o) o.textContent = dag + (naam ? ' (' + naam + ')' : '') + ', ' + min + ' min';
  };
  optie('Maandag', ma, 80);
  optie('Woensdag', wo, 90);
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
<div style="${KAART}"><h2 style="${TITEL}">Trainers</h2>${veld('Maandag', 'ma')}${veld('Woensdag', 'wo')}</div>
<div style="${KAART}"><h2 id="tb-teller" style="${TITEL}"></h2><div id="tb-lijst"></div>
<textarea id="tb-nieuw" rows="2" placeholder="Naam, of plak een lijst" aria-label="Nieuwe speler" style="${VELD}"></textarea>
<button id="tb-voeg" style="${KNOP}background:#fff;color:#B81416;border:1px solid #B81416">Voeg toe</button></div>
<div id="tb-fout" role="alert" style="color:#b00"></div><button id="tb-ok" style="${ROOD}">Opslaan</button></div>`;
  document.body.appendChild(d);
  const el = x => document.getElementById('tb-' + x);
  if (bewerk) {
    el('naam').value = teamData.naam || '';
    el('ma').value = teamData.trainerMa || '';
    el('wo').value = teamData.trainerWo || '';
  }
  el('naam').readOnly = !isBeheerder();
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
  el('voeg').onclick = voegToe;
  el('terug').onclick = () => d.remove();
  el('ok').onclick = async () => {
    if (!voegToe()) return el('fout').scrollIntoView();
    const naam = el('naam').value.trim();
    const id = bewerk ? TEAM : naam.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id || !naam) return el('fout').textContent = 'Vul een teamnaam in.';
    const oud = bewerk ? teamSpelers : [];
    const weg = oud.filter(s => !namen.includes(s.naam));
    if (weg.length && !confirm('Verwijderen uit het team: ' + weg.map(s => s.naam).join(', ') + '?')) return;
    el('ok').disabled = true;
    try {
      const team = db.collection('teams').doc(id);
      if (!bewerk && (await team.get()).exists) throw new Error('Dit team bestaat al.');
      const batch = db.batch();
      batch.set(team, { naam, trainerMa: el('ma').value.trim(), trainerWo: el('wo').value.trim() }, { merge: true });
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
