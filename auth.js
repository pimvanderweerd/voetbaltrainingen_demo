// auth.js: inloggen (Google of e-mail) en gebruikersbeheer. Geladen na firebase.js.
let gebruiker = null;
const isBeheerder = () => gebruiker?.rol === 'beheerder';
const LINK = KNOP + 'border:0;background:none;color:#B81416;text-decoration:underline';
const WIT = KNOP + 'background:#fff;color:#1c1c1c;border:1px solid #767676';

function scherm(id, titel, html) {
  document.getElementById(id)?.remove();
  const d = document.createElement('div');
  d.id = id;
  d.style.cssText = 'position:fixed;inset:0;z-index:100002;background:#f4f4f4;color:#1c1c1c;overflow:auto';
  d.innerHTML = `<div style="background:#B81416;color:#fff;padding:18px 16px;font:700 22px 'Barlow Condensed',sans-serif">S.V. Candia '66 Trainingsplanner</div>
<div style="max-width:24rem;margin:0 auto;padding:16px"><div style="${KAART};gap:12px"><h1 style="${TITEL}">${titel}</h1>${html}<div class="melding" role="alert"></div></div></div>`;
  document.body.appendChild(d);
  return d;
}

const meld = (d, tekst) => { d.querySelector('.melding').textContent = tekst; };

function foutTekst(e) {
  const t = {
    'auth/invalid-credential': 'E-mailadres of wachtwoord klopt niet.',
    'auth/invalid-login-credentials': 'E-mailadres of wachtwoord klopt niet.',
    'auth/wrong-password': 'E-mailadres of wachtwoord klopt niet.',
    'auth/user-not-found': 'E-mailadres of wachtwoord klopt niet.',
    'auth/email-already-in-use': 'Dit adres heeft al een account. Log in of kies Wachtwoord vergeten.',
    'auth/weak-password': 'Kies een wachtwoord van minstens 6 tekens.',
    'auth/invalid-email': 'Dit is geen geldig e-mailadres.',
    'auth/missing-password': 'Vul een wachtwoord in.',
    'auth/popup-blocked': 'De pop-up is geblokkeerd. Sta pop-ups toe en probeer opnieuw.',
    'auth/popup-closed-by-user': '',
    'auth/too-many-requests': 'Te vaak geprobeerd. Wacht even.'
  };
  return t[e.code] ?? 'Mislukt: ' + (e.code || e.message);
}

function schermLogin() {
  const d = scherm('auth-scherm', 'Inloggen', `<button id="a-google" style="${ROOD}">Inloggen met Google</button>
<div style="text-align:center;color:#555">of met e-mail</div>
<label>E-mailadres<input id="a-mail" type="email" autocomplete="username" style="${VELD}"></label>
<label>Wachtwoord<input id="a-ww" type="password" autocomplete="current-password" style="${VELD}"></label>
<button id="a-in" style="${ROOD}">Inloggen</button>
<button id="a-nieuw" style="${WIT}">Account aanmaken</button>
<button id="a-vergeten" style="${LINK}">Wachtwoord vergeten</button>
<div style="font-size:14px;color:#555">Open je dit vanuit WhatsApp? Open de pagina dan eerst in Chrome of Safari.</div>`);
  const el = x => d.querySelector('#a-' + x);
  const doe = f => async () => { meld(d, ''); try { await f(el('mail').value.trim(), el('ww').value); } catch (e) { meld(d, foutTekst(e)); } };
  el('google').onclick = doe(() => firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()));
  el('in').onclick = doe((m, w) => firebase.auth().signInWithEmailAndPassword(m, w));
  el('ww').onkeydown = e => { if (e.key === 'Enter') el('in').click(); };
  el('nieuw').onclick = doe(async (m, w) => {
    const r = await firebase.auth().createUserWithEmailAndPassword(m, w);
    await r.user.sendEmailVerification();
  });
  el('vergeten').onclick = doe(async m => {
    if (!m) return meld(d, 'Vul eerst je e-mailadres in.');
    await firebase.auth().sendPasswordResetEmail(m);
    meld(d, 'Als dit adres een account heeft, is er een mail onderweg. Kijk ook in je spambox.');
  });
}

function schermBevestig(user) {
  const d = scherm('auth-scherm', 'Bevestig je e-mailadres', `<p>Klik op de link in de mail aan <b id="a-adres"></b> en kom terug. Niets ontvangen? Kijk in je spambox.</p>
<button id="a-klaar" style="${ROOD}">Ik heb bevestigd</button>
<button id="a-weer" style="${WIT}">Stuur opnieuw</button>
<button id="a-uit" style="${LINK}">Ander account gebruiken</button>`);
  d.querySelector('#a-adres').textContent = user.email;
  d.querySelector('#a-klaar').onclick = async () => {
    try {
      await user.reload();
      if (!firebase.auth().currentUser.emailVerified) return meld(d, 'Nog niet bevestigd.');
      await user.getIdToken(true);
      controleer(firebase.auth().currentUser);
    } catch (e) { meld(d, foutTekst(e)); }
  };
  d.querySelector('#a-weer').onclick = async () => {
    try { await user.sendEmailVerification(); meld(d, 'Verstuurd.'); } catch (e) { meld(d, foutTekst(e)); }
  };
  d.querySelector('#a-uit').onclick = uitloggen;
}

function schermGeenToegang(user, tekst) {
  const d = scherm('auth-scherm', 'Nog geen toegang', `<p id="a-tekst"></p>
<button id="a-weer" style="${ROOD}">Opnieuw proberen</button>
<button id="a-uit" style="${WIT}">Ander account gebruiken</button>`);
  d.querySelector('#a-tekst').textContent = tekst || 'Je bent ingelogd als ' + user.email + '. Dit adres staat nog niet in de lijst. Vraag de beheerder om je toe te voegen.';
  d.querySelector('#a-weer').onclick = () => controleer(user);
  d.querySelector('#a-uit').onclick = uitloggen;
}

async function uitloggen() {
  await firebase.auth().signOut();
  location.reload();
}

let gestart = false;
async function controleer(user) {
  if (!user) return schermLogin();
  if (!user.emailVerified) return schermBevestig(user);
  const email = user.email.toLowerCase();
  try {
    const doc = await db.collection('gebruikers').doc(email).get();
    const g = doc.exists ? doc.data() : null;
    if (!g || (g.rol !== 'beheerder' && !(g.teams || []).length)) return schermGeenToegang(user);
    gebruiker = { email, naam: g.naam || '', rol: g.rol, teams: g.teams || [] };
  } catch (e) {
    return schermGeenToegang(user, 'Controleren mislukt: ' + (e.code || e.message));
  }
  document.getElementById('auth-scherm')?.remove();
  document.body.classList.toggle('geen-beheer', !isBeheerder());
  if (!gestart) { gestart = true; startTeam(); }
}

async function gebruikersBeheer() {
  const d = scherm('gebruikers-scherm', 'Gebruikers', `<button id="g-terug" style="${WIT}">Terug</button><div id="g-lijst"></div>
<h2 style="${TITEL}">Toevoegen of wijzigen</h2>
<label>E-mailadres<input id="g-mail" type="email" style="${VELD}"></label>
<label>Naam<input id="g-naam" style="${VELD}"></label>
<label><input id="g-beheer" type="checkbox"> Beheerder (alle teams)</label>
<div id="g-teams" style="display:flex;flex-direction:column;gap:8px"></div>
<button id="g-ok" style="${ROOD}">Opslaan</button>`);
  const el = x => d.querySelector('#g-' + x);
  const vinkjes = () => [...el('teams').querySelectorAll('input')];
  el('terug').onclick = () => d.remove();
  const vul = (mail, g) => {
    el('mail').value = mail;
    el('naam').value = g.naam || '';
    el('beheer').checked = g.rol === 'beheerder';
    vinkjes().forEach(v => v.checked = (g.teams || []).includes(v.value));
    el('mail').scrollIntoView();
  };
  const teamNamen = {};
  const laad = async () => {
    const snap = await db.collection('gebruikers').get();
    el('lijst').replaceChildren(...snap.docs.map(doc => {
      const g = doc.data(), rij = document.createElement('div');
      rij.style.cssText = 'display:flex;gap:8px;align-items:center;border-bottom:1px solid #eee;padding:6px 0';
      const tekst = document.createElement('div');
      tekst.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere';
      tekst.textContent = (g.naam || doc.id) + ': ' + (g.rol === 'beheerder' ? 'beheerder' : (g.teams || []).map(t => teamNamen[t] || t).join(', '));
      const knop = (label, actie) => {
        const b = document.createElement('button');
        b.style.cssText = WIT;
        b.textContent = label;
        b.onclick = actie;
        return b;
      };
      rij.append(tekst, knop('Wijzig', () => vul(doc.id, g)));
      if (doc.id !== gebruiker.email) rij.append(knop('✕', async () => {
        if (!confirm('Toegang intrekken van ' + doc.id + '?')) return;
        try { await doc.ref.delete(); await laad(); } catch (e) { meld(d, foutTekst(e)); }
      }));
      return rij;
    }));
  };
  el('ok').onclick = async () => {
    const mail = el('mail').value.trim().toLowerCase();
    const rol = el('beheer').checked ? 'beheerder' : 'trainer';
    const teams = vinkjes().filter(v => v.checked).map(v => v.value);
    if (!/^[^@\s\/]+@[^@\s\/]+\.[^@\s\/]+$/.test(mail)) return meld(d, 'Vul een geldig e-mailadres in.');
    if (rol === 'trainer' && !teams.length) return meld(d, 'Kies minstens een team.');
    if (mail === gebruiker.email && rol !== 'beheerder') return meld(d, 'Je kunt je eigen beheerdersrol niet afnemen.');
    try {
      await db.collection('gebruikers').doc(mail).set({ naam: el('naam').value.trim(), rol, teams });
      vul('', {});
      meld(d, 'Opgeslagen.');
      await laad();
    } catch (e) { meld(d, foutTekst(e)); }
  };
  try {
    const teams = await db.collection('teams').get();
    teams.forEach(t => {
      teamNamen[t.id] = t.data().naam;
      const l = document.createElement('label'), v = document.createElement('input');
      v.type = 'checkbox';
      v.value = t.id;
      l.append(v, ' ' + t.data().naam);
      el('teams').appendChild(l);
    });
    await laad();
  } catch (e) { meld(d, foutTekst(e)); }
}

document.head.insertAdjacentHTML('beforeend', '<style>body.geen-beheer [onclick^="verwijderLibOef"]{display:none!important}</style>');
if (location.hash.startsWith('#delen')) {
  startTeam();
} else {
  firebase.auth().languageCode = 'nl';
  scherm('auth-scherm', 'Even laden', '');
  firebase.auth().onAuthStateChanged(controleer);
}
