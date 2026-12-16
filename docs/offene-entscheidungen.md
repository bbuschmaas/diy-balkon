# Offene Entscheidungen und Annahmen

Entscheidungen, die ich (Devin) ohne Rückfrage getroffen habe, damit es weitergeht. Bitte durchsehen und bei Bedarf nachsteuern. Alle Werte sind im Konfigurator änderbar, sofern nicht anders vermerkt.

## Maße, die nachgemessen werden müssen

| # | Annahme | Wert | Wo ändern |
|---|---|---|---|
| M1 | Nische Rückwand | 4,00 m (Skizze 16.12.) | Haus → Nische: Rückwand |
| M2 | Nische rechte Wand | 2,00 m (Skizze) | Haus → Nische: rechte Wand |
| M3 | Terrasse bis FFB OG | 3,10 m (gemessen: Unterkante Fenster OG; als FFB übernommen, Schwelle 0) | Haus → FFB OG über Terrasse |
| M4 | Türschwelle über FFB | 0 cm | Haus → Türschwelle über FFB |
| M5 | Tür Rückwand (ehemals breites Fenster) | 1,88 m breit, mittig (1,06 m ab linker Ecke) | Haus |
| M6 | Haupttür rechts (ehemals schmales Fenster) | 0,88 m breit, 0,42 m ab Rückwand | Haus |
| M7 | Türhöhe | 2,20 m | Haus |
| M8 | Traufhöhe 6,20 m, Firsthöhe +3,20 m, Hausbreite rechts der Nische 5,50 m (ohne Fenster, laut Nutzer 16.12.), EG-Tür | nur Optik 3D | `src/model/haus.ts` |
| M10 | Fallrohr Ø 10 cm an der Rückwand: „20“ in der Skizze als **lichter** Abstand zur linken Hauskante gelesen, Rohrmitte 25 cm | 0,25 m | Haus → Fallrohr ab linker Ecke |
| M11 | Terrasse (Bestand) 4,00 m breit, 3,50 m tief ab Rückwand | 3,50 m | Haus → Terrasse |
| M12 | Baum 1,40 m vor der Terrassenkante, in Flucht der linken Nischenecke; Stamm Ø 40 cm, Krone Ø 4 m geschätzt | 1,40 m | Haus → Baum |
| M13 | Linke Hauswand 8,20 m lang; Fenster 88 cm (nicht bodentief) 2,60 m hinter der Ecke, im EG und OG übereinander; Brüstung 0,90 m und Höhe 1,35 m geschätzt | nur Optik/Hinweis | `src/model/haus.ts` |
| M14 | Anbau (Klinker, 2,5 Geschosse) am hinteren Ende der linken Hauswand, ragt 5,20 m nach links; Tiefe 4,00 m geschätzt | nur Optik | `src/model/haus.ts` |
| M15 | Automatisch gemerkter Browser-Stand aus der Zeit vor dem Aufmaß wird verworfen (Start mit Standardwerten); im Browser gespeicherte Varianten bekommen die gemessenen Hausmaße, ihre Balkonmaße bleiben. JSON-Dateien behalten ihre eigenen Hausmaße. | – | `src/ui/speicher.ts` |
| M16 | Schmale Tür in der rechten Nischenwand gibt es auch im EG (laut Nutzer 16.12.): gleiche Breite und Lage wie die Haupttür im OG, Höhe 2,10 m wie die EG-Terrassentür angenommen | nur Optik 3D/Ansicht links | `src/view3d/szene.ts`, `src/view2d/plaene.ts` |
| M9 | Gelände am Treppenfuß auf Terrassenniveau | 0 m | Treppe → Gelände am Treppenfuß |

## Konstruktion

| # | Entscheidung | Begründung | Alternative |
|---|---|---|---|
| K1 | Balkenlage standardmäßig **eingehängt** (Balkenschuhe zwischen den Hauptträgern), Hauptträger direkt an Wand bzw. vorne | spart Aufbauhöhe, mehr Kopfhöhe über der Terrasse (UK vorne ≈ 2,38 m) | „aufgelegt“: Balken auf Trägern, Stützen können von Wand/Vorderkante abrücken |
| K2 | Stützen 50 cm von der linken (Abstand zum Fallrohr), 15 cm von der rechten Balkonkante eingerückt (bei „aufgelegt“ 15 cm von der Wand, 30 cm von vorne) | Fundamente nicht direkt am Hausfundament, kurzer Kragarm links | frei einstellbar |
| K3 | Treppe vorne bei Position 2,85 m (rechts, nahe Haupttür) | kurzer Weg von der Haupttür, 2,6 m Abstand zum Baum; links würde die Treppe den Baum treffen | frei verschiebbar, auch links/hinten |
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
| K17 | Standard-Balkon füllt die gemessene Nische: 4,00 × 2,00 m | wie bisher „Balkon = Nische“ | Länge/Tiefe frei |
| K19 | Wendeltreppe = verzinkte **Spindeltreppe als Komplettbausatz** (Spindel Ø 114 mm, Gitterroststufen, Außengeländer mit senkrechten Stäben, Austrittsgeländer). Standard Ø 1,60 m, 12 Stufen je Umdrehung, aufwärts im Uhrzeigersinn | gängige Bausatzgrößen Ø 1,20–2,20 m; Ø 1,60 m ergibt ca. 21 cm Auftritt auf der Gehlinie und ca. 2,25 m Kopfhöhe | Durchmesser, Drehrichtung, Stufen je Umdrehung einstellbar |
| K20 | Lage: Der Treppenkreis steht **außen vor der gewählten Kante** und berührt sie (3 cm Spalt, überbrückt mit Austrittsblech). Die oberste Stufe zeigt zur Balkonkante, man tritt nach vorne auf den Balkon. Geländeröffnung = nutzbare Laufbreite + 10 cm (60–90 cm), mittig am Kreis | einfachste Montage am fertigen Balkon, keine Aussparung im Belag | Treppe in einer Belagaussparung (Treppenloch) oder mit Austrittspodest: beim Hersteller anfragen |
| K21 | Steigungen ≈ 19 cm (Bausätze meist 18–21 cm). Gehlinie in der Mitte der nutzbaren Laufbreite (Spindel bis Handlauf). Warnungen: Steigung > 21 cm, Auftritt < 20 cm, Kopfhöhe < 2,00 m (DIN 18065), Laufbreite < 60 cm | DIN 18065 für nicht notwendige Treppen plus Komfortwerte | – |
| K22 | Preis Wendeltreppe: 900 € + 160 €/Steigung bei Ø 1,60 m, linear mit dem Durchmesser skaliert; Austrittsblech 15 % des Grundpreises; Spindelfundament 60 × 60 × 80 cm | grobe Marktwerte für verzinkte Außen-Bausätze (ca. 3.000–4.500 €) | Angebot einholen, Preise im Tab „Materialliste“ |
| K18 | Das bestehende Fallrohr läuft durch die Balkonebene; das Tool warnt nur, die Lösung (Manschette, Ausklinkung oder Fallrohr versetzen) ist offen | braucht Entscheidung vor Ort | – |

## Statik-Annahmen

| # | Annahme | Wert |
|---|---|---|
| S1 | Nutzungsklasse 2 für Balken und Hauptträger (unter Abdichtung bzw. Blech), 3 für bewitterte Stützen | bei Aufbau D Balken gut belüftet halten |
| S2 | Schneelast auf dem Balkon μ = 0,8 × s<sub>k</sub> = 0,68 kN/m² (Zone 2, ca. 100 m ü. NN) | |
| S3 | Treppe überträgt die Hälfte ihrer Lasten (Eigengewicht je Stufe + 3,0 kN/m² Nutzlast auf der Lauffläche) als Punktlast an ihrer tatsächlichen Position in Träger bzw. Kragarm | Auflagerkräfte beim Treppenhersteller bestätigen |
| S4 | Stützen als Pendelstäbe, Knicklänge = Stützenlänge (horizontale Halterung über Wandanker) | mit Kopfbändern nicht günstiger angesetzt |
| S5 | Automatische Querschnittswahl aus Standardmaßen (KVH/BSH-Raster) | manuell überschreibbar |
| S7 | Wendeltreppe trägt über die Spindel in ein eigenes Fundament; am Balkon wird nur die oberste Stufe horizontal gehalten. Es wird **keine** Treppenlast auf Balkon oder Stützen angesetzt. Die Treppe selbst ist ein Fertigprodukt mit Typenstatik des Herstellers | Herstellerangabe zur Kopfhalterung bestätigen |
| S6 | Eiche D30 nach EN 338 | Kontakt nach Sortierklasse fragen (LS10/LS13) |

## Kostenannahmen

Startpreise Dezember 2026, grob recherchiert/geschätzt, inkl. MwSt. Alle editierbar im Tab „Materialliste“. Besonders unsicher:

- Eiche 1.800 €/m³ (bitte Kontaktpreis eintragen)
- Stahltreppe 600 € + 110 €/Steigung, Geländer 220 €/m (Schlosserangebote einholen)
- Alu-Dielensystem 110 €/m²
- Gummigranulatplatten 32 €/m², Pressrost verzinkt nach Maß 95 €/m², Stegplatten 16 mm 35 €/m²

## Noch nicht im Tool

- Foto-Überlagerung ist ein einfacher Hintergrund mit Deckkraft- und Brennweitenregler; eine echte Kamera-Kalibrierung auf das Foto kommt, wenn Fotos da sind.
- Viertelgewendelte Treppen oder Podeste; bei der Wendeltreppe kein separates Austrittspodest und keine Aufstellung in einem Belagausschnitt.
- Rinne vor den Türen ist nur als Hinweis enthalten, nicht gezeichnet.
- Detailpunkte (Wandanschluss Abdichtung, Stützenfuß, Balkenschuh) als eigene Detailzeichnungen.
