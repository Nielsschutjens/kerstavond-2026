# De Grote Kerstavond Quiz 2026 🎄

Een multiplayer-quiz in Kahoot-stijl voor kerstavond: het grote scherm (laptop, tv of beamer) is de host en iedereen speelt mee op zijn telefoon.

Live: https://nielsschutjens.github.io/kerstavond-2026/

## Zo speel je

1. Open op de laptop of tv **Spel hosten** (`/host`). Je krijgt een PIN en een QR-code.
2. Spelers scannen de QR-code (of gaan naar `/join` en typen de PIN), kiezen een naam (of gooien de 🎲) en zitten in de lobby.
3. Druk op **Start!**. De vraag staat op het grote scherm, op de telefoons staan alleen de 4 gekleurde knoppen.
4. Sneller goed antwoorden = meer punten (max 1000). Na 12, 23, 35 en 46 vragen komt de tussenstand, aan het eind het podium met tromgeroffel. Daar klik je per plek (3, 2, 1), zodat er tijd is om iemand naar voren te roepen. Nog een klik toont de hele ranglijst met staven.

Handig: spatie, Enter of → op de laptop is "volgende". Klik op een naam in de lobby om iemand eruit te zetten. Herlaadt de host per ongeluk? Dan kun je verder spelen met dezelfde PIN.

## Vragen aanpassen

Alle vragen staan in [`vragen.json`](vragen.json):

- `vragen`: deze doen mee (in willekeurige volgorde, met de inschattingsvragen gelijk verdeeld; een vraag met `plek: 5` komt altijd als vijfde; ook de antwoorden worden geschud).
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

`fout` heeft altijd precies 3 antwoorden (behalve bij `inschatting`, `invullen`, `stemmen`, `kaart` en `typen`, zie hieronder). `weetje` en `afbeelding` zijn optioneel. Een afbeelding mag een foto, GIF of stil filmpje (`.webm`/`.mp4`) zijn; die staat groot op een polaroid. Extra knoppen bij een afbeelding: `fotobron` (maker en licentie, komt niet op het scherm; zet hem ook in de lijst hieronder), `fotopas: "heel"` (niet bijsnijden), `fotoachtergrond` (kleur naast een hele foto), `fotofocus` (welk stuk zichtbaar blijft bij bijsnijden, bijv. `"50% 20%"`), `fotostart` (filmpje vanaf zoveel seconden laten lopen) en `kwibusopfoto: true` (bij de uitslag geen losse Kwibus, omdat hij al op de foto staat). Met `tijd: 30` krijgt een vraag een eigen aantal seconden. Let op de komma's tussen de vragen: als het bestand niet klopt, meldt het host-scherm dat.

### Inschattingsvragen

Bij `"soort": "inschatting"` typen de spelers zelf een getal. Zet bij `goed` een heel getal, laat `fout` weg en geef een `eenheid` (bijv. `"meter"`) of `"jaartal": true`. Spelers krijgen 30 seconden (`tijdPerInschatting`).

Bij een inschatting kan ook een `tip`, voor als niet duidelijk is hoe je het getal opschrijft, bijvoorbeeld `"in centen, dus 1 euro is 100"`. Die staat op het grote scherm en op de telefoon.

Bij `"soort": "invullen"` typen de spelers ook zelf een getal, maar telt alleen precies goed (met punten voor snelheid, net als bij een gewone vraag). Gebruik dit voor bijvoorbeeld een som.

Bij `"soort": "typen"` typen de spelers zelf een woord. Spelfouten mogen: het antwoord wordt op klank vergeleken en er mogen een paar letters fout zijn. Extra schrijfwijzen zet je in `ookgoed`. Met `mild: ["Kuip", "Feyenoord"]` is alles goed waarin een woord staat dat daar een beetje op lijkt.

Met `zoom: 9` begint een foto 9x ingezoomd en zoomt hij tijdens de vraag langzaam uit (na 80% van de tijd zie je alles). `zoomplek: "28% 44%"` is het punt waar hij begint. Met `zoomduur: 0.95` gaat het uitzoomen langzamer (dan zie je pas na 95% van de tijd alles). Dit werkt bij elk soort vraag. `fotobreed: true` geeft een bredere lijst, voor een liggende foto.

**Eén vraag testen:** open `host.html?test=poort`. Dan speelt de quiz alleen vragen met dat woord in de vraag, categorie of soort (bijv. `?test=stemmen`). Een echt lopend spel blijft gewoon bewaard.

Bij `"soort": "kaart"` prikken de spelers een plek op de kaart van Nederland. Geef `naam` (tekst op de kaart) en `plaats` (`[breedtegraad, lengtegraad]`). Hoe dichterbij, hoe meer punten; binnen 5 km is raak. Met `"kaart": "denbosch"` prikken ze op de kaart van Den Bosch (binnen 50 meter is raak); `"kaart": "wereld"` geeft de wereldkaart (binnen 300 km is raak). De foto van de plek zet je in `afbeelding`. Laat `fout` weg.

Bij elke vraag, behalve gewone vragen met vier antwoorden, staat eerst 10 seconden een korte uitleg over de punten (`UITLEG` in `assets/host.js`).

Bij `"soort": "stemmen"` kiezen de spelers een naam uit alle spelers. De top 5 met de meeste stemmen levert punten op: wie op nummer 1 stemde krijgt 1000 punten, daarna 800, 600, 400 en 200 (evenveel stemmen is dezelfde plek). Laat `fout` weg.

Bij een inschatting: de punten hangen alleen af van hoe dichtbij je zit, niet van hoe snel je bent: `1000 × 0,5^((jouw afwijking / middelste afwijking)²)`. Precies goed is 1000 punten, de middelste speler krijgt 500, wie er twee keer zo dichtbij zit 841 en wie er twee keer zo ver naast zit 63.

## Foto's en GIF's

Het linkje "Fotobronnen" op het eindscherm van de quiz wijst naar deze lijst. De beelden in de tabel (behalve het filmpje van Binkie en de kerstgroepsfoto) komen van Wikimedia Commons en zijn vrij te gebruiken (publiek domein, CC0, CC BY of CC BY-SA). Sommige zijn verkleind of bijgesneden (de beker, de maan).

Met `antwoordfoto` geef je een vraag een tweede foto, die pas bij de uitslag verschijnt en het antwoord mag laten zien. `q29-kerstballenbaard.jpg` en `q27-engel.jpg` zijn aangeleverd door de organisatie (maker onbekend).

Deze 10 GIF's zijn voor deze quiz met AI gemaakt (Higgsfield): `q02-kwibus-en-eend.gif` (Kwibus met de eend van de organisatie), `q03-kwibus-spuwt-vuur.gif` (idem), `q10-wombat-wc.gif`, `q11-fruitdisco.gif`, `q14-wacht-kat.gif`, `q15-kipkoekoek.gif`, `q19-coole-bij.gif`, `q20-slaapplaneet.gif`, `q23-elandcamper.gif`, `q25-darts.gif`.

Ook deze bewegende plaatjes (webp, kleiner dan een GIF) zijn met AI gemaakt (Higgsfield): `q06-schaatspinguin.webp`, `q18-ballenhond.webp`, `q34-fietsdief.webp`, `q37-spaarvarken.webp`, `q44-popcornhamster.webp`, `q46-gamekat.webp`, `q16-medaille-eekhoorn.webp`, `q43-zinghond.webp`, `q22-kaartenrendier.webp`, `q41-fietskikker.webp`, `q08-tompoucecavia.webp`, `q32-burgemeester-alpaca.webp`, `q35-keeperkip.webp`, `q17-huilotter.webp`, `q31-verdwaald-rendier.webp`, `q42-voetbalhamster.webp`, `q45-tv-luiaard.webp`, `q47-dartsganzen.webp`, `q04-huilende-leeuw.webp`, `q33-blutte-muis.webp`, `q29-baardbok.webp`, `q30-pinguintoren.webp`, `q36-ijsbeer.webp`, `q21-geweihond.webp`, `q39-rekenuil.webp`, `q40-rekenpaard.webp`, `q26-bekerhamster.webp`. De gewone foto's die er eerst stonden, staan nog in de map en in de tabel: `q26-beker.jpg`, `q40-slimme-hans.jpg`, `q39-rekenklas.jpg`, `q21-kerstmanhond.jpg`, `q36-hond-in-badje.jpg`, `q30-sneeuwvrouw.jpg`, `q29-baard.jpg`, `q33-te-koop.jpg`, `q04-oranjefans.jpg`, `q47-dartbord.jpg`, `q45-televizierring.jpg`, `q42-wk-tribune.jpg`, `q31-kerstmandorp.jpg`, `q17-oscar.jpg`, `q35-wk-oranje.jpg`, `q32-stadhuis.jpg`, `q08-tompouce.jpg`, `q06-schaatser.jpg`, `q18-ballenjongen.jpg`, `q34-fietswiel.jpg`, `q37-benzineoorlog.jpg`, `q44-popcorn.jpg`, `q46-spelcomputer.jpg`, `q16-goudstaaf.jpg`, `q43-grammy.jpg`, `q22-kerstkaarten.jpg`, `q41-gele-trui.jpg`.

| Bestand | Maker | Licentie | Bron |
|---|---|---|---|
| `q01-van-dale.jpg` | Donald Trung Quoc Don (bijgesneden) | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Van_Dale_Groot_Woordenboek_der_Nederlandse_Taal_gratis_at_a_public_bookcase,_Provenierswijk,_Rotterdam_%282021%29_02.jpg) |
| `q04-oranjefans.jpg` | FvS | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Netherlands-Australia_02.JPG) |
| `q05-discobal.gif` | Esteban Ultimanet | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Disco-ball.gif) |
| `q06-schaatser.jpg` | FaceMePLS | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rechtsom_(3186816641).jpg) |
| `q07-maan.gif` | Tomruen | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Lunar_libration_with_phase2.gif) |
| `q08-tompouce.jpg` | Opzwartbeek | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Oranje_tompouce.jpg) |
| `q09-schoppende-ezel.gif` | Eadweard Muybridge | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kicking_Mule_Muybridge.gif) |
| `q12-boksende-katten.webm` | William K.L. Dickson | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Boxing_cats_(1894)_-_yt.webm) |
| `q13-kerstballen.gif` | Oxana59 | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Christmas_snow_animation.gif) |
| `q16-goudstaaf.jpg` | Szaaman | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gold_bullion_2.jpg) |
| `q17-oscar.jpg` | onbekend | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gregory_Peck_Jean_Hersholt_Humanitarian_Award.jpg) |
| `q18-ballenjongen.jpg` | Carine06 | CC BY-SA 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Court_3_ballboy_(9156709974).jpg) |
| `q21-kerstmanhond.jpg` | Mdk572 | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Acd_santa.jpg) |
| `q22-kerstkaarten.jpg` | Annie Spratt | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Annie_Spratt_2016-12-06_%28Unsplash%29.jpg) |
| `q26-beker.jpg` | Damine178 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Europa_league_trophy.jpg) |
| `q27-sint-jan.jpg` | Gerd Eichmann | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%27s-Hertogenbosch-Sint-Janskathedraal-06-Ostchor-2010-gje.jpg) |
| `q28-binkie.mp4` | eigen filmpje | alle rechten voorbehouden | niet van toepassing |
| `q29-baard.jpg` | Vittoria2011 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:MONDIALE.jpg) |
| `q30-sneeuwvrouw.jpg` | Chris Darling | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:OlympiaSnowWomanBethelMaine.jpg) |
| `q31-kerstmandorp.jpg` | Romano Ando | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Arctic_circle_santa_village.jpg) |
| `q32-stadhuis.jpg` | Havang(nl) | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:%27s-Hertogenbosch_Rijksmonument_21719_Stadhuis,_Markt_1.JPG) |
| `q33-te-koop.jpg` | Michiel1972 | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tekoop.jpg) |
| `q34-fietswiel.jpg` | Kristian Ovaska | CC BY-SA 2.5 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:StolenBike-FrontWheel.jpg) |
| `q35-wk-oranje.jpg` | elisfkc3 | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Netherlands_v_Tunisia_2026_World_Cup_-_55373563127.jpg) |
| `q36-hond-in-badje.jpg` | Laura | CC BY 2.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hot_August_Dog_In_Pool.jpg) |
| `q37-benzineoorlog.jpg` | Ron Kroon (Anefo) | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Benzineoorlog_tussen_witte_pomphouders_en_bonafide_maatschappijen,_Bestanddeelnr_919-9077.jpg) |
| `q38-van-gogh.jpg` | Vincent van Gogh | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Ch%C3%A2taigniers_en_fleurs.jpg) |
| `q39-rekenklas.jpg` | Nikolaj Bogdanov-Belski | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mental_calculation_at_primary_school.jpg) |
| `q40-slimme-hans.jpg` | onbekend | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Osten_und_Hans.jpg) |
| `q41-gele-trui.jpg` | MFonzatti | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:TDF2026-1_32_Jonas_Vingegaard.jpg) |
| `q42-wk-tribune.jpg` | Bryan Berlin | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cote_D%27Ivoire_v_Ecuador_14_June_2026-114.jpg) |
| `q43-grammy.jpg` | Bernd Schwabe | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2024-12-07_Musik_Kiosk_Hannover_City_of_Music_72.jpg) |
| `q44-popcorn.jpg` | Judgefloro | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:0842Malolos_Historic_Town_Center_Bulacan_Landmarks_02.jpg) |
| `q45-televizierring.jpg` | Eric Koch (Anefo) | CC0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Dimitri_Frenkel_Frank,_Rinus_Ferdinandusse,_Jan_Blokker_en_Leen_Timp_%28regisseur%29,_Bestanddeelnr_919-6858.jpg) |
| `q46-spelcomputer.jpg` | Electronic Engineering Times | Publiek domein | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Gametronics_Conference_%281977%29_-_p117.jpg) |
| `q47-dartbord.jpg` | Acabashi | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:The_Jolly_Tanners_dartboard_Staplefield_West_Sussex.jpg) |
| `q48-kerstgroep.jpg` | eigen foto | alle rechten voorbehouden | niet van toepassing |
| `../nederland.svg` | Lencer (randen bijgesneden) | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Netherlands_location_map.svg) |
| `../denbosch.svg` | OpenStreetMap-bijdragers | ODbL | [OpenStreetMap](https://www.openstreetmap.org/copyright), via Overture Maps |
| `q52-poort.jpg` | © 2026 Google (bijgesneden) | alle rechten voorbehouden | Google Street View |
| `q53-binnenplaats.jpg` | R Annokkeé (bijgesneden) | alle rechten voorbehouden | Google Maps |
| `q54-rots.jpg` | Bernard Gagnon | CC BY-SA 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Al_Khazneh_04.jpg) |
| `q55-gracht.jpg` | Eriksw (bijgesneden) | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Kasteel_Leli%C3%ABnhuyze_(3).jpg) |
| `q56-studio.jpg` | Frozen19 (bijgesneden) | CC BY-SA 4.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Robert_ten_Brink_(2020).jpg) |
| `q57-staal.jpg` | F.Eveleens (bijgesneden) | CC BY 3.0 | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Rotterdam_feyenoord_stadion_1.jpg) |
| `../kwibus.svg` (en de png's) | eigen tekening | eigen werk | icoontje in het tabblad |
| `../wereld.svg` | Natural Earth | publiek domein | [Natural Earth](https://www.naturalearthdata.com/) |

## Techniek

Statische site (HTML, CSS en JavaScript, geen build) op GitHub Pages. De realtime verbinding loopt via Supabase Realtime (Broadcast en Presence), zonder database. De host houdt de spelstatus bij en stuurt die naar alle telefoons. De Supabase-sleutel in `assets/common.js` is de publieke *publishable key*.
