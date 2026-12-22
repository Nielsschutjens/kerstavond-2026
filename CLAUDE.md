# Kerstavondquiz

## Werkwijze
- Werk gewoon door en push altijd direct naar `main`, ook als de sessie een eigen werkbranch heeft gekregen. De eigenaar heeft hier vaste toestemming voor gegeven. Geen pull requests nodig.
- Haal eerst de laatste versie op (`git fetch origin main`), want er wordt soms ook vanaf een andere plek gewerkt. Nooit force-pushen.
- Antwoord in eenvoudig Nederlands.

## Techniek
- Statische site zonder build. Een push naar `main` staat na ongeveer een minuut live op https://nielsschutjens.github.io/kerstavond-2026/.
- Verhoog bij elke wijziging aan css of js het nummer `?v=N` in `host.html`, `join.html` en `index.html`.
- Controleer voor het pushen: `node --check` op de js-bestanden en geldige JSON in `vragen.json`. Elke vraag heeft precies 3 foute antwoorden.
