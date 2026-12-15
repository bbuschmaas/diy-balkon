# Offene Entscheidungen und Annahmen

Entscheidungen, die ich (Devin) ohne Rückfrage getroffen habe, damit es weitergeht. Bitte durchsehen und bei Bedarf nachsteuern. Alle Werte sind im Konfigurator änderbar, sofern nicht anders vermerkt.

## Maße, die nachgemessen werden müssen

| # | Annahme | Wert | Wo ändern |
|---|---|---|---|
| M1 | Nische Rückwand | 3,50 m | Haus → Nische: Rückwand |
| M2 | Nische rechte Wand | 1,50 m | Haus → Nische: rechte Wand |
| M3 | Terrasse bis FFB OG | 2,80 m | Haus → FFB OG über Terrasse |
| M4 | Türschwelle über FFB | 0 cm | Haus → Türschwelle über FFB |
| M5 | Breite neue Tür Rückwand (ehemals breites Fenster) | 1,51 m | Haus |
| M6 | Breite Haupttür rechts (ehemals schmales Fenster) | 0,76 m | Haus |
| M7 | Türhöhe | 2,20 m | Haus |
| M8 | Traufhöhe 6,20 m, Firsthöhe +3,20 m, Hausbreite rechts der Nische 5,50 m, Haustiefe 8,00 m, EG-Tür und Fenster | nur Optik 3D | `src/model/haus.ts` |
| M9 | Gelände am Treppenfuß auf Terrassenniveau | 0 m | Treppe → Gelände am Treppenfuß |

## Konstruktion

| # | Entscheidung | Begründung | Alternative |
|---|---|---|---|
| K1 | Balkenlage standardmäßig **eingehängt** (Balkenschuhe zwischen den Hauptträgern), Hauptträger direkt an Wand bzw. vorne | spart Aufbauhöhe, mehr Kopfhöhe über der Terrasse (UK vorne ≈ 2,38 m) | „aufgelegt“: Balken auf Trägern, Stützen können von Wand/Vorderkante abrücken |
| K2 | Stützen 30 cm von der linken, 15 cm von der rechten Balkonkante eingerückt (bei „aufgelegt“ 15 cm von der Wand, 30 cm von vorne) | Fundamente nicht direkt am Hausfundament, kurzer Kragarm links | frei einstellbar |
| K3 | Treppe vorne bei Position 0,20 m (links) | lässt Terrasse vor der EG-Tür frei | frei verschiebbar, auch links/hinten |
| K4 | Treppe: Steigungszahl so, dass Steigung ≤ 18,5 cm; Auftritt aus Schrittmaßregel 2s + a = 63 cm (24–30 cm); 90 cm breit, Gitterrost-Stufen | übliche Fertigtreppen-Maße, ergibt ca. 15 × 18 cm | Laufbreite einstellbar |
| K5 | Stützenfuß 15 cm über Gelände, bei Eiche in Edelstahl | konstruktiver Holzschutz, keine Gerbsäure an Zink | – |
| K6 | Fundamente 80 cm tief, Seitenlänge aus Sohlwiderstand 200 kN/m² | ohne Bodengutachten vorsichtiger Wert für bindigen/sandigen Boden | Lasten & Boden → Sohlwiderstand |
| K7 | Wandanker: Injektionsanker M12 durch Klinker in Hintermauerwerk, Anzahl aus Holmlast + 1/100 Imperfektion | Klinker trägt nicht | Verankerung vom Statiker festlegen lassen |
| K8 | Kopfbänder standardmäßig **aus** | Terrasse bleibt frei, Aussteifung über Wandanker | einschaltbar |
| K9 | Geländer 1,00 m, lichter Stababstand 10 cm (≤ 11 cm gefordert), Unterkante ≤ 11 cm über Belag | Kindersicherheit, kleine Reserve | einstellbar |
| K10 | Untersicht standardmäßig verkleidet (Eiche) | Optik von der Terrasse | abschaltbar |
| K11 | Gefälle 2 % für alle Aufbauten; Aufbau D warnt (Trapezblech meist ≥ 3°) | einheitlicher Vergleich | Gefälle einstellbar; in der Export-Variante D sind 5 % eingestellt |
| K12 | Bei Aufbau A Stelzlager-Ebene, Alu-UK quer, Dielen 25 mm | ebener Belag trotz Gefälle der Abdichtung | – |
| K13 | Aufbau E: Gummigranulatplatten 40 mm lose auf EPDM, Rand mit Alu-Winkel | einfachste dichte Variante | Plattendicke/Hersteller frei wählbar |
| K14 | Aufbau H: Balkenlage und Stegplatten liegen in der eigenen **Lichtdach-Neigung** (Standard 9 % ≈ 5°), der Gitterrost im normalen Balkongefälle (2 %). Ausgleich über keilförmige Distanzleisten auf jedem Balken (vom Bauherrn so gewünscht) | Gitterrost bleibt begehbar, Stegplatten bekommen ihre Mindestneigung, Balken bleiben geschützt | Balkenlage im Rostgefälle und Keile unter den Stegplatten: kostet die Keilhöhe an der Wand statt vorne |
| K15 | Folge von K14: Bei 1,50 m Tiefe sind die Keile vorne ca. 10,5 cm dicker, die Balkenlage und die Durchgangshöhe vorne liegen entsprechend tiefer. Keile aus Bohlen (Holzart der Verkleidung) diagonal gesägt; ihr Eigengewicht ist vernachlässigt | geringe Last | Herstellerangabe prüfen; manche Systeme erlauben 3° (≈ 5 %) |
| K16 | Aufbau H: Untersicht immer offen | sonst kein Licht | – |

## Statik-Annahmen

| # | Annahme | Wert |
|---|---|---|
| S1 | Nutzungsklasse 2 für Balken und Hauptträger (unter Abdichtung bzw. Blech), 3 für bewitterte Stützen | bei Aufbau D Balken gut belüftet halten |
| S2 | Schneelast auf dem Balkon μ = 0,8 × s<sub>k</sub> = 0,68 kN/m² (Zone 2, ca. 100 m ü. NN) | |
| S3 | Treppe überträgt die Hälfte ihrer Lasten (Eigengewicht je Stufe + 3,0 kN/m² Nutzlast auf der Lauffläche) als Punktlast an ihrer tatsächlichen Position in Träger bzw. Kragarm | Auflagerkräfte beim Treppenhersteller bestätigen |
| S4 | Stützen als Pendelstäbe, Knicklänge = Stützenlänge (horizontale Halterung über Wandanker) | mit Kopfbändern nicht günstiger angesetzt |
| S5 | Automatische Querschnittswahl aus Standardmaßen (KVH/BSH-Raster) | manuell überschreibbar |
| S6 | Eiche D30 nach EN 338 | Kontakt nach Sortierklasse fragen (LS10/LS13) |

## Kostenannahmen

Startpreise Dezember 2026, grob recherchiert/geschätzt, inkl. MwSt. Alle editierbar im Tab „Materialliste“. Besonders unsicher:

- Eiche 1.800 €/m³ (bitte Kontaktpreis eintragen)
- Stahltreppe 600 € + 110 €/Steigung, Geländer 220 €/m (Schlosserangebote einholen)
- Alu-Dielensystem 110 €/m²
- Gummigranulatplatten 32 €/m², Pressrost verzinkt nach Maß 95 €/m², Stegplatten 16 mm 35 €/m²

## Noch nicht im Tool

- Foto-Überlagerung ist ein einfacher Hintergrund mit Deckkraft- und Brennweitenregler; eine echte Kamera-Kalibrierung auf das Foto kommt, wenn Fotos da sind.
- Viertelgewendelte Treppen oder Podeste.
- Rinne vor den Türen ist nur als Hinweis enthalten, nicht gezeichnet.
- Detailpunkte (Wandanschluss Abdichtung, Stützenfuß, Balkenschuh) als eigene Detailzeichnungen.
