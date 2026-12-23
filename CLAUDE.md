# Kerstavondquiz

## Werkwijze
- Werk gewoon door en push altijd direct naar `main`, ook als de sessie een eigen werkbranch heeft gekregen. De eigenaar heeft hier vaste toestemming voor gegeven. Geen pull requests nodig.
- Haal eerst de laatste versie op (`git fetch origin main`), want er wordt soms ook vanaf een andere plek gewerkt. Nooit force-pushen.
- Antwoord in eenvoudig Nederlands.

## Techniek
- Statische site zonder build. Een push naar `main` staat na ongeveer een minuut live op https://nielsschutjens.github.io/kerstavond-2026/.
- Verhoog bij elke wijziging aan css of js het nummer `?v=N` in `host.html`, `join.html` en `index.html`.
- Controleer voor het pushen: `node --check` op de js-bestanden en geldige JSON in `vragen.json`. Elke vraag heeft precies 3 foute antwoorden, behalve vragen met `soort: "inschatting"` (zie README).

## Vragenlijst (artifact)
- De eigenaar heeft een privé-artifact "Vragen kerstavondquiz" (slug `6f99491b-2a31-4b41-86bd-8b85cbd9d202`) dat bij moet blijven. Zet na elke wijziging aan `vragen.json` dat bestand opnieuw in het artifact (als `vragen.json`; de pagina zelf hoeft niet mee).
