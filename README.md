# De Grote Kerstavond Quiz 2026 🎄

Een multiplayer-quiz in Kahoot-stijl voor kerstavond: het grote scherm (laptop, tv of beamer) is de host en iedereen speelt mee op zijn telefoon.

Live: https://nielsschutjens.github.io/kerstavond-2026/

## Zo speel je

1. Open op de laptop of tv **Spel hosten** (`host.html`). Je krijgt een PIN en een QR-code.
2. Spelers scannen de QR-code (of gaan naar `join.html` en typen de PIN), kiezen een naam (of gooien de 🎲) en zitten in de lobby.
3. Druk op **Start!**. De vraag staat op het grote scherm, op de telefoons staan alleen de 4 gekleurde knoppen.
4. Sneller goed antwoorden = meer punten (max 1000). Na 7, 14 en 20 vragen komt de tussenstand, aan het eind het podium met tromgeroffel.

Handig: spatie, Enter of → op de laptop is "volgende". Klik op een naam in de lobby om iemand eruit te zetten. Herlaadt de host per ongeluk? Dan kun je verder spelen met dezelfde PIN.

## Vragen aanpassen

Alle vragen staan in [`vragen.json`](vragen.json):

- `vragen`: deze doen mee (in willekeurige volgorde, ook de antwoorden worden geschud).
- `reserve`: doen niet mee. Verplaats een vraag tussen de twee lijsten om te wisselen.

Per vraag:

```json
{
  "vraag": "Hoe heet een 170-finish bij darten?",
  "goed": "The Big Fish",
  "fout": ["Shanghai", "Bed and Breakfast", "Madhouse"],
  "categorie": "Sport",
  "weetje": "Verschijnt na de vraag op het grote scherm (optioneel).",
  "afbeelding": "assets/vlaggen/nepal.svg"
}
```

`fout` heeft altijd precies 3 antwoorden. `weetje` en `afbeelding` zijn optioneel. Let op de komma's tussen de vragen: als het bestand niet klopt, meldt het host-scherm dat.

## Techniek

Statische site (HTML, CSS en JavaScript, geen build) op GitHub Pages. De realtime verbinding loopt via Supabase Realtime (Broadcast en Presence), zonder database. De host houdt de spelstatus bij en stuurt die naar alle telefoons. De Supabase-sleutel in `assets/common.js` is de publieke *publishable key*.
