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

`fout` heeft altijd precies 3 antwoorden. `weetje` en `afbeelding` zijn optioneel. Een afbeelding mag een foto, GIF of stil filmpje (`.webm`/`.mp4`) zijn; die staat op een polaroid met Kwibus op de hoek. Extra knoppen bij een afbeelding: `fotobron` (maker en licentie, komt niet op het scherm; zet hem ook in de lijst hieronder), `fotopas: "heel"` (niet bijsnijden), `fotoachtergrond` (kleur naast een hele foto), `fotofocus` (welk stuk zichtbaar blijft bij bijsnijden, bijv. `"50% 20%"`) en `fotostart` (filmpje vanaf zoveel seconden laten lopen). Let op de komma's tussen de vragen: als het bestand niet klopt, meldt het host-scherm dat.

## Foto's en GIF's

Het linkje "Fotobronnen" op het eindscherm van de quiz wijst naar deze lijst. Alle beelden in `assets/fotos/` komen van Wikimedia Commons en zijn vrij te gebruiken (publiek domein, CC0, CC BY of CC BY-SA). Sommige zijn verkleind of bijgesneden (de beker, de maan). `zoute-bek.webp` is aangeleverd door de organisatie; het alcoholpercentage is van het etiket gehaald, want dat is het antwoord op een andere vraag.

| Bestand | Maker | Licentie | Bron |
|---|---|---|---|
| `q01-typemachine.gif` | Phrontis | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Erika_Typenbewegung_Animation.gif) |
| `q03-eend.gif` | Drummyfish | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cartoon_steamer_duck_walking_animation.gif) |
| `q04-oranjefans.jpg` | FvS | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Netherlands-Australia_02.JPG) |
| `q05-discobal.gif` | Esteban Ultimanet | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Disco-ball.gif) |
| `q06-schaatser.jpg` | FaceMePLS | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rechtsom_(3186816641).jpg) |
| `q07-maan.gif` | Tomruen | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Lunar_libration_with_phase2.gif) |
| `q08-tompouce.jpg` | Opzwartbeek | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Oranje_tompouce.jpg) |
| `q09-schoppende-ezel.gif` | Eadweard Muybridge | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kicking_Mule_Muybridge.gif) |
| `q10-wombat.jpg` | Charles J. Sharp | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Common_wombat_(Vombatus_ursinus)_Maria_Island_3.jpg) |
| `q11-fruitkraam.jpg` | Daderot | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Fruit_Stall_in_Barcelona_Market.jpg) |
| `q12-boksende-katten.webm` | William K.L. Dickson | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Boxing_cats_(1894)_-_yt.webm) |
| `q13-kerstballen.gif` | Oxana59 | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_snow_animation.gif) |
| `q14-trafalgar-boom.jpg` | Anneke_B | CC BY-SA 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Trafalgar_Square_Christmas_tree9.jpg) |
| `q15-koekoeksklokken.jpg` | Runner1928 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Titisee_in_winter_2005_03.jpg) |
| `q16-goudstaaf.jpg` | Szaaman | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gold_bullion_2.jpg) |
| `q17-oscar.jpg` | onbekend | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gregory_Peck_Jean_Hersholt_Humanitarian_Award.jpg) |
| `q18-ballenjongen.jpg` | Carine06 | CC BY-SA 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Court_3_ballboy_(9156709974).jpg) |
| `q19-bij.jpg` | Richard Bartz | CC BY-SA 2.5 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Apis_mellifera_carnica_worker_hive_entrance_3.jpg) |
| `q20-zonnestelsel.png` | NASA | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Solar_System_graphic_by_NASA.png) |
| `q21-kerstmanhond.jpg` | Mdk572 | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Acd_santa.jpg) |
| `q22-roodborstje.jpg` | Tony Hisgett | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Robin_in_the_snow_3_(4250400943).jpg) |
| `q23-autowrak.jpg` | Ximonic (Simo Räsänen) | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Car_wreck_in_the_highlands_of_Sunndal,_2013_June.jpg) |
| `q25-dartbord.jpg` | kallerna | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tikkataulu.JPG) |
| `q26-beker.jpg` | Damine178 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Europa_league_trophy.jpg) |
| `q27-sint-jan.jpg` | Gerd Eichmann | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%27s-Hertogenbosch-Sint-Janskathedraal-06-Ostchor-2010-gje.jpg) |

## Techniek

Statische site (HTML, CSS en JavaScript, geen build) op GitHub Pages. De realtime verbinding loopt via Supabase Realtime (Broadcast en Presence), zonder database. De host houdt de spelstatus bij en stuurt die naar alle telefoons. De Supabase-sleutel in `assets/common.js` is de publieke *publishable key*.
