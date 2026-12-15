# diy-balkon

DIY-Holzbalkon (baurechtlich ein **Altan**) im 1. OG mit fertiger, verzinkter Stahltreppe in den Garten. Haus in Rheda-Wiedenbrück (NRW), Klinkerfassade.

Dieses Repo enthält:

| Ordner / Datei | Inhalt |
|---|---|
| [`balkon-konfigurator.html`](balkon-konfigurator.html) | **Der Konfigurator.** Eine einzige Datei, läuft offline: herunterladen und im Browser öffnen. Online: <https://bbuschmaas.github.io/diy-balkon/> (wird bei jedem Push auf `main` neu gebaut). |
| [`VARIANTEN.md`](VARIANTEN.md) | Übersicht der exportierten Varianten mit Statik-Kurzergebnis und Kosten |
| [`plaene/`](plaene/) | Grundriss, Ansichten, Schnitt, Explosionsdarstellung je Variante (SVG) |
| [`materiallisten/`](materiallisten/) | Materiallisten je Variante (CSV, Excel-kompatibel mit `;`) |
| [`varianten/`](varianten/) | Varianten als JSON, im Konfigurator über „JSON ↑“ ladbar |
| [`fotos/`](fotos/) | Fotos vom Haus (für Maße und die realistische Ansicht) |
| [`GLOSSAR.md`](GLOSSAR.md) | Begriffe, wie sie im Projekt verwendet werden |
| [`docs/adr/`](docs/adr/) | Grundsatzentscheidungen (Architecture/Design Decision Records) |
| [`docs/offene-entscheidungen.md`](docs/offene-entscheidungen.md) | Annahmen und Entscheidungen, die noch bestätigt werden müssen |

## Konfigurator bedienen

- **Links** alle Parameter: Balkongröße, Treppe (Kante, Position), Aufbau A/C/D/E/H, Stützen, Holzarten, Querschnitte (automatisch oder manuell), Geländer, Hausmaße, Lasten.
- **3D:** Maus ziehen = drehen, rechte Maustaste = verschieben, Mausrad = zoomen. Regler „Explosion“ zieht die Schichten auseinander. „Foto…“ legt ein Hausfoto hinter das Modell.
- **Pläne:** fünf Pläne mit Bemaßung, als SVG herunterladbar oder über „Alle Pläne drucken / PDF“.
- **Aufbau-Vergleich:** A, C, D, E und H nebeneinander mit Höhe, Gewicht, Kosten, Selbstbau-Aufwand, Dichtheit, Licht für die Terrasse, Lebensdauer und Explosionszeichnung.
- **Statik:** Lastannahmen und alle Nachweise mit Rechenweg und Ausnutzung.
- **Materialliste:** Mengen und Kosten, Preise editierbar, CSV-Export.
- **Varianten:** Name oben eintragen → „Speichern“ (bleibt im Browser), „JSON ↓“ zum Ablegen im Repo unter `varianten/`.

> **Wichtig:** Das Tool ist eine **Vordimensionierung** zum Variantenvergleich. Es ersetzt weder die Statik eines Tragwerksplaners noch die Baugenehmigung. Ein Balkon/Altan ist in NRW in der Regel genehmigungspflichtig.

## Entwickeln

Benötigt Node.js ≥ 20.

```bash
npm install
npm run dev        # Entwicklungsserver mit Live-Reload
npm test           # Unit-Tests (Statik-Formeln, Geometrie, Treppe, Import)
npm run typecheck
npm run build      # erzeugt balkon-konfigurator.html (alles inline, offline)
npm run export     # erzeugt plaene/, materiallisten/, VARIANTEN.md aus varianten/*.json
```

Code-Aufbau (`src/`):

- `model/` – Konfiguration, Geometrie (Grundriss, Höhen, Treppe, Geländer), Aufbau-Varianten, Holzarten, Haus-Annahmen, `projekt.ts` als zentrale Berechnung
- `calc/` – Statik (EC5-Vordimensionierung) und Materialliste
- `view2d/` – SVG-Pläne
- `view3d/` – three.js-Szene
- `ui/` – Formularbeschreibung, Speichern/Laden
