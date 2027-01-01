// help.js: uitleg per pagina. Knop in de bovenbalk, opent op de pagina waar je bent.
(function () {
  const HELP = {
    start: ['Start', null, `<h2>Welkom! 👋</h2>
<p>Wat tof dat je gebruikmaakt van de Trainingsplanner van S.V. Candia '66. Hier bereid je trainingen voor, bewaar je oefeningen, bedenk je tactiek en houd je bij waar je spelers aan werken.</p>
<p>Je bent gestart op het <b>Weekoverzicht</b>, de startpagina. Terug? Tik op het logo.</p>
<ul><li><b>Knop rechtsboven:</b> je instellingen en je team.</li>
<li><b>Weekoverzicht:</b> trainingen samenstellen en bijhouden wie er is.</li>
<li><b>Bibliotheek:</b> oefeningen maken, bewaren en in je trainingen gebruiken. Ook voor tactische analyses.</li>
<li><b>Spelers:</b> waar spelers zelf aan willen werken, en waar jullie als staf met ze aan willen werken.</li></ul>
<p>Per onderdeel vind je hierboven meer uitleg.</p>`],
    week: ['Weekoverzicht', 'week', `<h2>Je trainingsweek</h2>
<ul><li>Met <b>‹ ›</b> blader je door de weken.</li>
<li><b>+ Toevoegen</b> maakt een training. Kies oefeningen uit de bibliotheek of maak nieuwe. De tijdsbalk laat zien of je niet te veel hebt gepland (altijd verleidelijk).</li>
<li>Houd de aanwezigheid bij, met reden van afmelding.</li>
<li>In de trainingsmodus heb je de training op het veld bij de hand.</li>
<li>Onderaan vind je eerdere trainingen en de statistieken.</li></ul>`],
    oefeningen: ['Oefeningen', 'oefeningen', `<h2>Jouw schatkist met oefeningen</h2>
<ul><li><b>+ Nieuwe oefening</b> toevoegen, met uitleg en afbeeldingen. Zoeken kan op naam en categorie.</li>
<li><b>Mijn</b>, <b>Met mij gedeeld</b> en <b>Club</b>: deel een oefening met een collega of met de hele club, of kopieer er een naar Mijn.</li>
<li>Alleen de maker en de beheerder kunnen wijzigen. Opmerkingen plaatsen mag iedereen.</li></ul>`],
    tekenen: ['Tekenen', 'tekenen', `<h2>Breng je oefening tot leven</h2>
<p>Kies in het oefeningformulier <b>✏️ Tekening maken</b>.</p>
<ul><li>Zet onderaan spelers, materiaal, vlakken, pijlen en tekst op het veld.</li>
<li><b>+ Frame</b> en verschuif spelers of bal: de beweging ontstaat vanzelf. Met <b>▶ Speel</b> bekijk je het resultaat.</li>
<li>Met <b>+ Variant</b> maak je een alternatief.</li>
<li>Met <b>⬇</b> download je de animatie als GIF of MP4.</li></ul>`],
    tactiek: ['Tactiek', 'tactiek', `<h2>Tactiek en analyse</h2>
<p>Te vinden in de Bibliotheek onder <b>Tactiek/Analyse</b>.</p>
<ul><li>Een <b>analyse</b> bestaat uit situaties, elke situatie uit een of meer scenario's.</li>
<li>Teken met twee teams, een bal, zones en pijlen, en geef per stap een korte uitleg.</li>
<li>Met <b>▶</b> presenteer je het groot in beeld, handig bij de teambespreking.</li>
<li>Delen met spelers of staf doe je door de animatie te downloaden en te versturen.</li></ul>`],
    spelers: ['Spelers', 'spelers', `<h2>Samen beter worden</h2>
<p>Tik bij een speler op <b>✎ Invullen</b>.</p>
<ul><li><b>Sterk in:</b> waar de speler zelf goed in zegt te zijn.</li>
<li><b>Wil beter worden in:</b> waar de speler zelf beter in wil worden.</li>
<li><b>Ontwikkelen:</b> wat de trainers graag willen ontwikkelen.</li>
<li><b>Speelt mee sinds:</b> vanaf welk seizoen de speler meetelt.</li></ul>`],
    team: ['Team', null, `<h2>Jij en je team</h2>
<p>Via de knop rechtsboven met je naam:</p>
<ul><li>wissel je van team (als je er meer hebt);</li>
<li>beheer je spelers en trainersnamen. Een hele namenlijst plakken kan ook;</li>
<li>log je uit.</li></ul>
<p>Beheerders maken en verwijderen hier ook teams en regelen wie toegang heeft.</p>`]
  };

  const stijl = document.createElement('style');
  stijl.textContent = '#help{position:fixed;inset:0;z-index:100001;overflow:auto;background:var(--bg,#f4f4f4);color:var(--tekst,#1c1c1c);padding:12px 16px 32px}'
    + '#help>div{max-width:34rem;margin:0 auto}#help nav{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}'
    + '#help button{font:600 14px Barlow,sans-serif;min-height:40px;padding:0 12px;border-radius:8px;border:1px solid #bbb;background:#fff;color:#1c1c1c;cursor:pointer}'
    + '#help button[aria-current]{background:#CC1719;border-color:#CC1719;color:#fff}'
    + '#help h2{font:700 24px "Barlow Condensed",sans-serif;margin:12px 0 6px}#help p,#help li{line-height:1.5;margin:6px 0}#help ul{padding-left:20px}'
    + '#help img{display:block;width:100%;max-width:280px;margin:14px auto;border:1px solid #ccc;border-radius:12px}';
  document.head.appendChild(stijl);

  function huidige() {
    const scherm = document.querySelector('.screen.active')?.id || '';
    if (/tekening/.test(scherm)) return 'tekenen';
    if (/tactiek/.test(scherm)) return 'tactiek';
    if (/oefening|bib/.test(scherm)) return 'oefeningen';
    if (/speelster|statistieken/.test(scherm)) return 'spelers';
    if (/training/.test(scherm)) return 'week';
    const zichtbaar = id => document.getElementById(id)?.offsetParent;
    if (zichtbaar('tab-speelsters')) return 'spelers';
    if (zichtbaar('tab-bibliotheek')) return document.querySelector('.bib-sw.active')?.dataset.m === 'tactiek' ? 'tactiek' : 'oefeningen';
    return 'start';
  }

  function toon(kies) {
    document.getElementById('help')?.remove();
    const [, foto, tekst] = HELP[kies];
    const d = document.createElement('div');
    d.id = 'help';
    d.innerHTML = '<div><button data-sluit>← Terug</button><nav>'
      + Object.entries(HELP).map(([k, v]) => `<button data-k="${k}"${k === kies ? ' aria-current="page"' : ''}>${v[0]}</button>`).join('')
      + '</nav>' + tekst + (foto ? `<img src="help-${foto}.jpg" alt="Voorbeeld van ${HELP[kies][0]}">` : '') + '</div>';
    d.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.k) toon(b.dataset.k); else d.remove();
    };
    document.body.appendChild(d);
  }

  const knop = document.createElement('button');
  knop.textContent = '?';
  knop.setAttribute('aria-label', 'Help');
  knop.style.cssText = 'position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:900;width:46px;height:46px;box-shadow:0 2px 8px rgba(0,0,0,.25);border-radius:50%;border:2px solid #B81416;background:#fff;color:#B81416;font:700 20px Barlow,sans-serif;cursor:pointer';
  knop.onclick = e => { e.stopPropagation(); toon(huidige()); };
  document.body.appendChild(knop);

  // de tekeneditor heeft geen bovenbalk, dus daar een eigen knop
  const editorKnop = knop.cloneNode(true);
  editorKnop.onclick = () => toon('tekenen');
  editorKnop.style.cssText += ';position:absolute;top:8px;right:96px;bottom:auto;width:36px;height:36px;box-shadow:none';
  document.getElementById('screen-tekening').appendChild(editorKnop);

  // eerste bezoek: introductie tonen zodra er is ingelogd
  const wacht = setInterval(() => {
    const ik = document.getElementById('team-knop');
    if (!ik) return;
    clearInterval(wacht);
    try {
      if (!localStorage.getItem('test_help_gezien')) { localStorage.setItem('test_help_gezien', '1'); toon('start'); }
    } catch (e) {}
  }, 500);
})();
