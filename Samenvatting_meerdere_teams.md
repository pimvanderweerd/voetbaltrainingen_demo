# Trainingsplanner voor meerdere teams: stand van zaken (2 januari 2027)

Aanvulling op `Samenvatting_project.md`. Waar ze verschillen over de testversie, geldt dit bestand.

## Doel
De app geschikt maken voor meerdere teams binnen Candia (voorlopig geen andere clubs), met teams en spelers inladen, inloggen, beveiliging en aparte omgevingen. Eis: de huidige app ondervindt geen hinder.

## Omgevingen
| | Productie | Test |
|---|---|---|
| Repo | `voetbaltrainingen` (niet aanraken) | `pimvanderweerd/voetbaltrainingen_demo` |
| Adres | pimvanderweerd.github.io/voetbaltrainingen | pimvanderweerd.github.io/voetbaltrainingen_demo/voetbaltrainingen.html |
| Firebase | `app-voor-voetbaltrainingen` | `candia-trainingen-test` |

- Firestore in test draait op eigen regels (`firestore.rules`, gepubliceerd in de console). De testmodus met vervaldatum is daarmee vervangen.
- Authentication: Google en e-mail/wachtwoord aan, `pimvanderweerd.github.io` als toegestaan domein.
- In test alleen verzonnen namen.
- De repo is openbaar: een nieuwe chat kan de actuele testbestanden daar lezen via raw.githubusercontent.com.

## Gedaan
- `backup.html` gemaakt: downloadt `trainingen`, `bibliotheek` en `tactieken` uit productie als JSON. Alleen lezen. Lokaal openen, niet op GitHub zetten. Niet bevestigd dat de back-up is gedraaid.
- Testomgeving werkt.
- `config.js`: Firebase-instellingen per omgeving (nieuw).
- `teams.js` (nieuw), geladen vóór `firebase.js`: teamkeuze, spelers en trainersnamen per team. Rode teamknop in de bovenbalk met menu (wisselen, beheren, nieuw team) en een beheerscherm (spelers toevoegen, plakken, verwijderen; dubbele namen worden genoemd).
- `logo.png` staat nu ook in de testrepo (gekopieerd uit productie).
- Zichtbare teksten: "spelers" in plaats van "speelsters". Interne namen in de code zijn niet gewijzigd.
- Testspecifiek: geel TEST-label, `localStorage`-sleutels met `test_`.
- Ontwerp teamscherm (akkoord): https://claude.ai/artifact/NYs9HZPiWxr8Qy6onCe5ha

### Stap 1: inloggen (af, getest met twee accounts)
- `auth.js` (nieuw, geladen na `firebase.js`, start de app pas na inloggen). `firebase-auth-compat` 9.23.0.
- Google (pop-up) of e-mail en wachtwoord met verplichte e-mailverificatie, wachtwoord vergeten.
- Beheerder: alle teams, teams aanmaken, scherm Gebruikers (toevoegen, wijzigen, toegang intrekken).
- Trainer: eigen team(s), spelers en trainersnamen beheren, niet de teamnaam. Bibliotheek: zie hieronder.
- Knop rechtsboven: naam, rol en team. Menu met wissel van team, beheren, Gebruikers en uitloggen.
- Ontwerp: https://claude.ai/artifact/XGrU55ao7WCoWpCgk3FTtJ

### Stap 2: beveiligingsregels (af)
- App werkt met de regels; lektest als trainer op een ander team gaf `permission-denied`.
- **Delen via link is uit de testversie gehaald** (besluit Pim): downloaden van tekeningen en tactieken is genoeg. Een hele training kun je niet meer doorsturen. Productie houdt delen.

### Daarna gebouwd (niet of niet volledig getest in de browser)
- **Toegangsaanvraag** (`bib.js`): op "Nog geen toegang" kan iemand toegang aanvragen. Beheerder ziet "(n nieuw)" en keurt goed onder Gebruikers. Geen mail.
- **Oefeningen delen** (`bib.js`): tabs Mijn, Met mij gedeeld, Club (opent op Club). Deel met per persoon of openbaar, Kopieer naar Mijn. Alleen maker en beheerder wijzigen en verwijderen; anderen kunnen opmerkingen plaatsen. Bestaande oefeningen worden Club zodra de beheerder inlogt. Iemand staat pas in "Deel met" na een eerste keer inloggen. Beheerder kan technisch ook privé-oefeningen lezen.
- **Weekschema per team** (`app.js`, `teams.js`, `formulier.js`): dag, duur en trainer per trainingsdag. Bestaande teams: maandag 80 en woensdag 90. Geen losse extra trainingen (besluit Pim).
- **Team verwijderen** (`teams.js`): alleen beheerder, teamnaam overtypen, verwijdert spelers, trainingen en tactieken en ontkoppelt gebruikers. Bibliotheek blijft.
- Laadvolgorde: `... config.js, teams.js, firebase.js, auth.js, bib.js, help.js`.

### Spelers invullen (`app.js`)
- Knop ✎ Invullen per spelerskaart: Sterk in, Wil beter worden in, Ontwikkelen (elk met korte toelichting) en Speelt mee sinds (`intrede`). Lege velden blijven verborgen.
- Sterk in en Wil beter worden in: eigen inschatting van de speler. Ontwikkelen: wat de trainers willen.
- De 30 seconden-verversing overschrijft een open formulier niet.

### Help (`help.js`, nieuw)
- Rood vraagteken rechtsonder (in het tekenscherm bovenin). Toont alleen de uitleg van de huidige pagina: Weekoverzicht, Nieuwe training, Bibliotheek, Nieuwe oefening, Tekenen, Tactiek/Analyse, Spelers, Team.
- Startuitleg met genummerde screenshot bij het eerste bezoek (`test_help_gezien`) en via "Algemene uitleg". Er is geen aparte hoofdpagina: het logo gaat naar het Weekoverzicht.
- Tekenuitleg (doel, veld, beweging, varianten, afronden) staat in `TEKEN` en wordt bij Nieuwe oefening en Tekenen gebruikt.
- Screenshots `help-*.jpg` in de hoofdmap (start, week, training, oefeningen, oefening, tekenen, tactiek, spelers), gemaakt met verzonnen gegevens. Na een visuele wijziging opnieuw maken.
- `voetbaltrainingen.html` laadt `help.js` na `bib.js`.

### Op te letten
- Laatst gecontroleerd in de testrepo: `app.js` bij; `voetbaltrainingen.html` en `help.js` nog oud. Nog uploaden: die twee, `teams.js`, `help-tekenen.jpg`, `help-oefeningen.jpg`.
- Screenshots maken kan in de container: Playwright met nagebootste Firebase, openen met `?team=<id>`.

### Gebruikerstest (2 januari 2027, nagebootste Firebase)
- Opgelost: dubbel vraagteken in het tekenscherm, "undefined min" in help-screenshot, vraagteken in de weg (kleiner, ruimte onderaan), categoriefilter buiten beeld.
- Tekenscherm nieuwe indeling (`voetbaltrainingen.html`): telefoon rechtop compacte balken, veldkeuze en Leeg achter ⋯; breed of gekanteld gereedschap links, veld op volle hoogte.
- Team beheren (`teams.js`): vaste instructie voor namen plakken, melding bij Terug met niet-opgeslagen wijzigingen, teamnaam grijs voor trainers.
- Nog te testen op echte apparaten: slepen met de vinger, kantelen, tactiekmodus tekenen, GIF/MP4.

## Commercieel verkopen (verkend, niet besloten)
- Inschatting: nu geen bedrijf, hooguit een kleine betaalde dienst. KNVB Rinus is gratis, betaalde alternatieven zijn goedkoop, de code is na te bouwen en staat openbaar.
- Bij verkopen nodig: privacy en verwerkersovereenkomsten (minderjarigen), betalingen, back-ups, KvK, btw, voorwaarden, arbeidscontract checken, afspraak met Candia over naam, logo en eigendom.
- Voorgestelde test: eerst afmaken voor Candia, half seizoen met een paar teams, dan drie clubs vragen om 200 euro per jaar.

## Datamodel
```
teams/{teamId}              naam, schema[{dag, duur, trainer}] (oud: trainerMa, trainerWo)
  spelers/{id}              naam (optioneel intrede, sterk, beter, ontwikkel)
  trainingen/{id}
  tactieken/{id}
bibliotheek/{id}            eigenaar (uid), gedeeldMet[uid], openbaar
namen/{uid}                 naam
aanvragen/{email}           naam
gebruikers/{email}  naam, rol ('beheerder' of 'trainer'), teams[] (collectie op het hoogste niveau)
```
Aanwezigheid wordt op naam opgeslagen. Namen zijn uniek binnen een team.

## Nog te testen (niet bevestigd)
- Spelersprofiel opslaan tegen echte Firestore (ook als trainer).
- Help op telefoon en Chromebook nalopen, teksten controleren.
- Delen met een tweede account (PimW moet eerst inloggen), opmerking en kopie als trainer.
- Toegangsaanvraag met een nieuw account.
- Weekschema met andere dagen.
- Team verwijderen, eerst op een wegwerpteam.
- Namenlijst plakken met een dubbele, speler verwijderen.
- E-mail: wachtwoord vergeten.

## Nog te doen, in volgorde
1. Inloggen: af.
2. Beveiligingsregels: af.
3. **Privacy (Pim pakt dit op):** akkoord bestuur, privacyverklaring, toestemming ouders voor blessureregistratie. Tot dan alleen verzonnen namen in test. Opgeslagen: namen van trainers (zichtbaar voor andere trainers), spelersnamen, aanwezigheid met afmeldreden, eventuele profielvelden, e-mailadressen van trainers.
4. **Historie importeren** vanuit de back-up (pas na 3, want het zijn echte namen): namen koppelen en instroomjaar instellen.
5. **Proef** met één ander team.
6. **Overstap productie:** TEST-label en `test_` eruit, eigen `config.js`, back-up vooraf, Authentication aanzetten, `gebruikers` vullen en regels publiceren. Let op: delen via link verdwijnt dan ook daar, tenzij anders besloten.

## Nog open, los van de volgorde
- Eventueel: positie, voorkeursbeen of vrije notitie bij spelers.
- Eventueel: echte startpagina met tegels (eerst ontwerp).
- Speler hernoemen: nu is dat verwijderen en toevoegen, waardoor de historie niet meeverhuist.
- Minder Firestore-reads: nu wordt elke 30 seconden alles opgehaald.
- Twee trainers tegelijk: laatste opslag wint.
- `backup.html` neemt de subcollecties onder `teams` nog niet mee.
- Delen met een heel team in een keer (nu alleen per persoon).

## Keuzes van Pim
- Een training zonder oefeningen mag opgeslagen worden, om alleen aanwezigheid bij te houden.
- Blessure blijft voorlopig als afmeldreden.
- De spelersprofielen in de productie-`app.js` blijven voorlopig staan.

## Werkafspraken
Zie `Samenvatting_project.md`. Daarnaast: grotere visuele wijzigingen eerst als ontwerp tonen, en bij "eerst de vragen beantwoorden" niets aanpassen.
