// teams.js: teamkeuze, spelers en trainers per team
let TEAM = new URLSearchParams(location.search).get('team');
try { TEAM = TEAM || localStorage.getItem('test_team'); } catch (e) {}
let teamData = {}, teamSpelers = [];

function teamRef(col) { return db.collection('teams').doc(TEAM).collection(col); }

async function startTeam() {
  const btn = document.createElement('button');
  btn.id = 'team-knop';
  btn.style.cssText = 'margin-top:.5rem;padding:6px 12px;border-radius:8px;border:1px solid #ccc;background:#fff;color:#222;font-weight:600;cursor:pointer';
  btn.textContent = 'Kies team';
  btn.onclick = () => teamDialoog(false);
  document.querySelector('.tabs').before(btn);
  try {
    const doc = TEAM ? await db.collection('teams').doc(TEAM).get() : null;
    if (!doc || !doc.exists) { TEAM = null; laadBibliotheek(); return teamDialoog(false); }
    teamData = doc.data();
    btn.textContent = teamData.naam + ' ▾';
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

async function teamDialoog(nieuw) {
  document.getElementById('team-dialoog')?.remove();
  const bewerk = !nieuw && TEAM;
  const d = document.createElement('div');
  d.id = 'team-dialoog';
  d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML = '<div style="background:#fff;color:#222;border-radius:12px;padding:1rem;width:100%;max-width:24rem;max-height:90vh;overflow:auto;display:flex;flex-direction:column;gap:.4rem">'
    + '<label>Team <select id="td-keuze"></select></label>'
    + '<label>Teamnaam <input id="td-naam"></label>'
    + '<label>Trainer maandag <input id="td-ma"></label>'
    + '<label>Trainer woensdag <input id="td-wo"></label>'
    + '<label>Spelers, één per regel<br><textarea id="td-spelers" rows="10" style="width:100%"></textarea></label>'
    + '<div id="td-fout" style="color:#b00"></div>'
    + '<button id="td-ok">Opslaan</button><button id="td-nieuw">Nieuw team</button><button id="td-dicht">Sluiten</button></div>';
  document.body.appendChild(d);
  const el = x => document.getElementById('td-' + x);
  el('keuze').add(new Option('Kies...', ''));
  if (bewerk) {
    el('naam').value = teamData.naam || '';
    el('ma').value = teamData.trainerMa || '';
    el('wo').value = teamData.trainerWo || '';
    el('spelers').value = teamSpelers.map(s => s.naam).join('\n');
  }
  el('dicht').onclick = () => d.remove();
  el('nieuw').onclick = () => teamDialoog(true);
  el('keuze').onchange = e => e.target.value && kiesTeam(e.target.value);
  el('ok').onclick = async () => {
    const naam = el('naam').value.trim();
    const namen = el('spelers').value.split('\n').map(s => s.trim()).filter(Boolean);
    const id = bewerk ? TEAM : naam.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!id) return el('fout').textContent = 'Vul een teamnaam in.';
    const dubbel = [...new Set(namen.filter((n, i) => namen.findIndex(m => m.toLowerCase() === n.toLowerCase()) !== i))];
    if (dubbel.length) return el('fout').textContent = 'Dubbel ingevoerd: ' + dubbel.join(', ') + '. Zet er een letter achter.';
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
  try {
    (await db.collection('teams').get()).forEach(t => el('keuze').add(new Option(t.data().naam, t.id, false, t.id === TEAM)));
  } catch (e) { el('fout').textContent = 'Teams ophalen mislukt: ' + e.message; }
}
