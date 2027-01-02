// help.js: uitleg per pagina. Knop in de bovenbalk, opent op de pagina waar je bent.
(function () {
  const TEKEN = `<h2>Tekenen en animeren</h2>
<p>Hier maak je een oefening die je niet alleen tekent, maar ook <b>laat bewegen</b>. Zo zien spelers en collega's meteen wat de bedoeling is, zonder dat je het drie keer hoeft uit te leggen. Met <b>varianten</b> laat je zien hoe dezelfde oefening ook anders kan, bijvoorbeeld moeilijker, makkelijker of met een extra verdediger.</p>
<h2>1. Zet je veld klaar</h2>
<ul><li>Kies half, heel of vrij veld. Op de telefoon vind je die keuze (en Leeg) achter <b>⋯</b>. Kantel je toestel voor een breder veld.</li>
<li>Kies onderaan <b>Spelers</b>, <b>Materiaal</b> (zoals pionnen, ballen en doelen), <b>Vlakken</b>, <b>Pijlen</b> of <b>Tekst</b> en zet ze op het veld.</li>
<li>Met <b>✋ Verplaats</b> sleep je alles op zijn plek. Draaien doe je met het gele bolletje.</li>
<li>Foutje? <b>↩</b> maakt ongedaan, <b>🗑</b> verwijdert wat je hebt geselecteerd.</li></ul>
<h2>2. Breng het in beweging</h2>
<ul><li>Een <b>frame</b> is één moment van de oefening. De beginstand is frame 1.</li>
<li>Tik op <b>+ Frame</b> en sleep spelers of bal naar hun nieuwe plek. De app maakt de beweging zelf.</li>
<li>Zet je de bal bij een speler, dan neemt die hem mee.</li>
<li>De gele lijn toont de looproute. Sleep het bolletje erop om er een bocht in te maken.</li>
<li>Met <b>▶ Speel</b> bekijk je het resultaat. Ernaast pas je de snelheid aan.</li>
<li>Pijlen die je zelf tekent zijn alleen tekening: daar beweegt niemand van.</li></ul>
<h2>3. Maak varianten</h2>
<ul><li><b>+ Variant</b> begint opnieuw vanaf de beginstand, <b>⧉</b> maakt een kopie om aan te passen.</li>
<li>Geef met <b>✎</b> iedere variant een naam en een korte uitleg.</li></ul>
<h2>4. Klaar</h2>
<ul><li><b>⬇</b> downloadt de animatie als GIF of MP4, handig om door te sturen.</li>
<li>Tik op <b>Klaar</b> en vergeet daarna niet <b>Oefening opslaan</b>.</li></ul>`;

  const HELP = {
    start: ['Startpagina', ['start'], `<h2>Welkom! 👋</h2>
<p>Wat tof dat je de Trainingsplanner van S.V. Candia '66 gebruikt. Je bent op de <b>hoofdpagina</b>: hier begint alles.</p>
<ul><li><b>1. Het logo:</b> tik erop en je bent altijd weer terug.</li>
<li><b>2. Je naam:</b> instellingen en je team beheren.</li>
<li><b>3. Weekoverzicht:</b> trainingen maken en bijhouden wie er is.</li>
<li><b>4. Bibliotheek:</b> oefeningen en tactische analyses.</li>
<li><b>5. Spelers:</b> waar ieder aan werkt.</li>
<li><b>6. Het vraagteken:</b> op iedere pagina uitleg over precies die pagina.</li></ul>`],
    week: ['Weekoverzicht', ['week'], `<h2>Weekoverzicht</h2>
<p>Je bent nu op het Weekoverzicht. Dit is de plek waar je je trainingen maakt en je week in één keer ziet.</p>
<ul><li>Met <b>‹ ›</b> blader je door de weken.</li>
<li>Per trainingsdag zie je de trainer en hoeveel minuten al gevuld zijn.</li>
<li><b>+ Toevoegen</b> opent een nieuwe training.</li>
<li>Een opgeslagen training kun je bekijken, aanpassen en op het veld gebruiken in de trainingsmodus.</li>
<li>Onderaan vind je eerdere trainingen en statistieken.</li></ul>`],
    training: ['Nieuwe training', ['training'], `<h2>Een training maken</h2>
<p>Je hebt op <b>+ Toevoegen</b> geklikt. Mooi, aan de slag.</p>
<ul><li>Vul naam, datum en dag in. Notities zijn voor alles wat je niet wilt vergeten.</li>
<li><b>Aanwezigheid:</b> iedereen staat op aanwezig. Meldt iemand zich af, pas dat dan aan met de reden.</li>
<li><b>Uit bibliotheek</b> kiest een bestaande oefening, <b>+ Nieuwe oefening</b> maakt er een. Houd de tijdsbalk in de gaten.</li>
<li>Tik op <b>Opslaan</b>. Anders was het vooral een leuke gedachte.</li></ul>`],
    oefeningen: ['Bibliotheek', ['oefeningen'], `<h2>Bibliotheek</h2>
<p>Je bent nu in de Bibliotheek, de schatkist van de club. Bovenaan kies je tussen <b>Trainingen</b> (oefeningen) en <b>Tactiek/Analyse</b>.</p>
<ul><li><b>+ Nieuwe oefening</b> met uitleg, afbeeldingen of een tekening. Zoeken kan op naam en categorie.</li>
<li><b>Mijn</b>, <b>Met mij gedeeld</b> en <b>Club</b>: deel met een collega of de hele club, of kopieer naar Mijn.</li>
<li>Alleen de maker en de beheerder kunnen wijzigen. Opmerkingen plaatsen mag iedereen.</li></ul>`],
    oefening: ['Nieuwe oefening', ['oefening', 'tekenen'], `<h2>Een oefening maken</h2>
<p>Hier leg je een oefening vast, zodat jij en je collega's er later weer plezier van hebben. Aanpassen werkt op dezelfde manier.</p>
<ul><li><b>Naam, categorie en duur:</b> zo vind je de oefening terug en klopt de tijdsbalk van je training.</li>
<li><b>Beschrijving:</b> opzet, regels en waar je op let.</li>
<li><b>Link:</b> naar een video of website.</li>
<li><b>Afbeeldingen:</b> tik om een foto of screenshot te uploaden.</li>
<li><b>✏️ Tekening maken:</b> opent het tekenbord hieronder.</li></ul>
` + TEKEN],
    tactiek: ['Tactiek/Analyse', ['tactiek'], `<h2>Tactiek en analyse</h2>
<p>Hier laat je zien hoe je als team wilt spelen.</p>
<ul><li><b>+ Nieuwe analyse:</b> geef een naam en kies een categorie, zoals Aanvallen of Spelhervattingen.</li>
<li><b>Situaties:</b> binnen een analyse, bijvoorbeeld de doeltrap.</li>
<li><b>Scenario's:</b> de mogelijkheden binnen een situatie. Teken twee teams, bal, zones en pijlen, met per stap een korte uitleg.</li>
<li><b>▶ Presenteren:</b> groot in beeld, ideaal voor de teambespreking.</li>
<li><b>Delen:</b> download de animatie en stuur die door.</li></ul>`],
    tekenen: ['Tekenen', ['tekenen'], TEKEN],
    spelers: ['Spelers', ['spelers'], `<h2>Spelers</h2>
<p>Je bent nu bij Spelers. Samen beter worden begint hier. Tik bij een speler op <b>✎ Invullen</b>.</p>
<ul><li><b>Sterk in:</b> waar de speler zelf goed in zegt te zijn.</li>
<li><b>Wil beter worden in:</b> waar de speler zelf beter in wil worden.</li>
<li><b>Ontwikkelen:</b> wat de trainers graag willen ontwikkelen.</li>
<li><b>Speelt mee sinds:</b> vanaf welk seizoen de speler meetelt.</li></ul>`],
    team: ['Team', [], `<h2>Jij en je team</h2>
<ul><li>Wissel van team (als je er meer hebt).</li>
<li>Beheer spelers en trainersnamen. Eén naam per regel, zonder nummers of tekens ervoor (een lijst plakken mag). Dubbele naam? Zet er een letter achter. Dan <b>Voeg toe</b> en <b>Opslaan</b>.</li>
<li>Beheerders maken en verwijderen teams en regelen de toegang.</li></ul>`]
  };

  const stijl = document.createElement('style');
  stijl.textContent = 'body{padding-bottom:calc(68px + env(safe-area-inset-bottom,0px))}body:has(#screen-tekening.active)>.help-knop{display:none}#help{position:fixed;inset:0;z-index:100001;overflow:auto;background:var(--bg,#f4f4f4);color:var(--tekst,#1c1c1c);padding:12px 16px 32px}'
    + '#help>div{max-width:34rem;margin:0 auto}#help nav{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}'
    + '#help button{font:600 14px Barlow,sans-serif;min-height:40px;padding:0 12px;border-radius:8px;border:1px solid #bbb;background:#fff;color:#1c1c1c;cursor:pointer}'
    + ''
    + '#help h2{font:700 24px "Barlow Condensed",sans-serif;margin:12px 0 6px}#help p,#help li{line-height:1.5;margin:6px 0}#help ul{padding-left:20px}'
    + '#help img{display:block;width:100%;max-width:280px;margin:14px auto;border:1px solid #ccc;border-radius:12px}';
  document.head.appendChild(stijl);

  function huidige() {
    const scherm = document.querySelector('.screen.active')?.id || '';
    const zichtbaar = id => document.getElementById(id)?.offsetParent;
    if (/tekening/.test(scherm)) return 'tekenen';
    if (/tactiek/.test(scherm)) return 'tactiek';
    if (/oefening-edit/.test(scherm)) return 'oefening';
    if (/oefening|bib/.test(scherm)) return 'oefeningen';
    if (/speelster|statistieken/.test(scherm)) return 'spelers';
    if (/team|beheer|gebruiker/.test(scherm)) return 'team';
    if (/training/.test(scherm)) return 'week';
    if (zichtbaar('tab-nieuw')) return 'training';
    if (zichtbaar('tab-speelsters')) return 'spelers';
    if (zichtbaar('tab-bibliotheek')) return document.querySelector('.bib-sw.active')?.dataset.m === 'tactiek' ? 'tactiek' : 'oefeningen';
    return 'week';
  }

  function toon(kies) {
    document.getElementById('help')?.remove();
    const [titel, fotos, tekst] = HELP[kies];
    const link = (k, t) => `<button data-k="${k}">${t}</button>`;
    const d = document.createElement('div');
    d.id = 'help';
    d.innerHTML = '<div><button data-sluit>← Terug</button>' + tekst
      + fotos.map(f => `<img src="help-${f}.jpg" alt="Voorbeeld van ${titel}">`).join('')
      + '<nav>' + (kies === 'start'
        ? Object.entries(HELP).filter(([k]) => k !== 'start').map(([k, v]) => link(k, v[0])).join('')
        : link('start', 'Algemene uitleg')) + '</nav></div>';
    d.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.k) { toon(b.dataset.k); } else d.remove();
    };
    document.body.appendChild(d);
  }

  const knop = document.createElement('button');
  knop.textContent = '?';
  knop.className = 'help-knop';
  knop.setAttribute('aria-label', 'Help');
  knop.style.cssText = 'position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:900;width:40px;height:40px;box-shadow:0 2px 8px rgba(0,0,0,.25);border-radius:50%;border:2px solid #B81416;background:#fff;color:#B81416;font:700 20px Barlow,sans-serif;cursor:pointer';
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
