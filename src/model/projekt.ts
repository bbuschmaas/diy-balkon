import type { Konfiguration } from './konfiguration';
import { HOLZARTEN } from './holz';
import { HAUS } from './haus';
import { aufbau, aufbauDicke, type Aufbau } from './aufbau';
import {
  abstandZuRechteck, baumMitte, berechneGrundriss, berechneHoehen, berechneTreppe, fallrohrMitte, gelaenderAbschnitte, STUETZENFUSS_HOEHE, treppenEcken,
  type Gelaenderabschnitt, type Grundriss, type Hoehen, type TreppenGeometrie, type WendelGeometrie, WENDEL_STUFE_DICKE,
} from './geometrie';
import { berechneStatik, type Statikergebnis } from '../calc/statik';
import { berechneMaterial, type Materialliste } from '../calc/material';

export type HinweisStufe = 'info' | 'warnung' | 'fehler';
export interface Hinweis { stufe: HinweisStufe; text: string }

export interface Projekt {
  k: Konfiguration;
  aufbau: Aufbau;
  grundriss: Grundriss;
  hoehen: Hoehen;
  statik: Statikergebnis;
  treppe: TreppenGeometrie;
  gelaender: Gelaenderabschnitt[];
  material: Materialliste;
  hinweise: Hinweis[];
}

export const MIN_DURCHGANGSHOEHE = 2.1;

export function berechneProjekt(k: Konfiguration): Projekt {
  const a = aufbau(k.balkon.aufbau, k);
  const t = k.tragwerk;
  let bT = t.traeger.b;
  let bB = t.balken.b;
  let g = berechneGrundriss(k, bT, bB);
  let statik!: Statikergebnis;
  let treppe!: TreppenGeometrie;
  const rechne = (breiten?: { traeger: number; balken: number }) => {
    const vorl = berechneHoehen(k, g, t.traeger.h, t.balken.h);
    treppe = berechneTreppe(k, g, vorl);
    const gg = g;
    const stuetzenLaenge = (hT: number, hB: number) => Math.max(...berechneHoehen(k, gg, hT, hB).stuetzeOben) - STUETZENFUSS_HOEHE;
    statik = berechneStatik(k, g, treppe, stuetzenLaenge, breiten);
  };
  let konsistent = false;
  for (let i = 0; i < 4 && !konsistent; i++) {
    rechne();
    konsistent = statik.traeger.b === bT && statik.balken.b === bB;
    if (!konsistent) {
      // Bei Pendeln zwischen zwei Breiten die größere nehmen und die Höhe auf genau dieser Geometrie wählen.
      if (i > 0) { bT = Math.max(bT, statik.traeger.b); bB = Math.max(bB, statik.balken.b); }
      else { bT = statik.traeger.b; bB = statik.balken.b; }
      g = berechneGrundriss(k, bT, bB);
    }
  }
  if (!konsistent) rechne({ traeger: bT, balken: bB });
  const hoehen = berechneHoehen(k, g, statik.traeger.h, statik.balken.h);
  treppe = berechneTreppe(k, g, hoehen);
  const gelaender = gelaenderAbschnitte(g, treppe);
  const material = berechneMaterial(k, a, g, hoehen, statik, treppe, gelaender);
  const hinweise = pruefeHinweise(k, a, g, hoehen, statik, treppe);
  return { k, aufbau: a, grundriss: g, hoehen, statik, treppe, gelaender, material, hinweise };
}

/** Kollisionen mit Bestand: Fallrohr an der Rückwand und Baum vor der Terrasse. */
function pruefeBestand(k: Konfiguration, g: Grundriss, s: Statikergebnis, treppe: TreppenGeometrie): Hinweis[] {
  const out: Hinweis[] = [];
  const cm = (x: number) => `${Math.max(0, x * 100).toFixed(0)} cm`;
  const fr = fallrohrMitte(k), rF = HAUS.fallrohrD / 2;
  if (fr.x + rF > g.x0 && fr.x - rF < g.x1) {
    out.push({ stufe: 'warnung', text: `Das bestehende Fallrohr (${cm(fr.x)} ab linker Ecke) läuft durch die Balkonebene. Entweder mit Manschette durch Belag und Abdichtung führen, den Balkon dort ausklinken oder das Fallrohr versetzen.` });
  }
  const sb = s.stuetze.b / 1000, sh = s.stuetze.h / 1000, fs = s.fundamentSeite;
  for (const sx of g.stuetzenX) for (const sz of g.stuetzenZ) {
    const dS = abstandZuRechteck(fr, sx - sb / 2, sx + sb / 2, sz - sh / 2, sz + sh / 2) - rF;
    if (dS < 0.05) out.push({ stufe: 'warnung', text: `Stütze bei x = ${cm(sx)} steht nur ${cm(dS)} neben dem Fallrohr. Einrückung ändern oder Fallrohr versetzen.` });
    else if (abstandZuRechteck(fr, sx - fs / 2, sx + fs / 2, sz - fs / 2, sz + fs / 2) < rF + 0.1) out.push({ stufe: 'info', text: `Punktfundament bei x = ${cm(sx)} liegt am Fallrohr: Lage der Grundleitung vor dem Graben prüfen.` });
  }
  if (treppe.gueltig && treppe.kante === 'hinten') {
    const zEnde = treppe.start.z - treppe.lauflaenge;
    if (zEnde < -HAUS.linksFensterAbstand) out.push({ stufe: 'info', text: `Die Treppe läuft an der linken Hauswand am EG-Fenster (${cm(HAUS.linksFensterAbstand)} hinter der Ecke) vorbei. Abstand zur Wand und Sicht/Einbruchschutz prüfen.` });
  }
  if (treppe.gueltig) {
    const e = treppenEcken(treppe), bm = baumMitte(k), w = treppe.wendel;
    const d = w ? Math.hypot(bm.x - w.mitte.x, bm.z - w.mitte.z) - w.radius - HAUS.baumStammD / 2 : abstandZuRechteck(bm, Math.min(...e.map((q) => q.x)), Math.max(...e.map((q) => q.x)), Math.min(...e.map((q) => q.z)), Math.max(...e.map((q) => q.z))) - HAUS.baumStammD / 2;
    if (d <= 0) out.push({ stufe: 'fehler', text: 'Die Treppe trifft den Baumstamm. Treppe verschieben oder andere Kante wählen.' });
    else if (d < 0.5) out.push({ stufe: 'warnung', text: `Die Treppe ist nur ${cm(d)} vom Baumstamm entfernt (Wurzeln beim Fundament, Äste über dem Lauf).` });
  }
  return out;
}

/** Grenzwerte für Spindeltreppen nach DIN 18065 (nicht notwendige Treppe) und Herstellerangaben. */
function pruefeWendel(t: TreppenGeometrie, w: WendelGeometrie): Hinweis[] {
  const out: Hinweis[] = [];
  const cm = (x: number) => `${(x * 100).toFixed(0)} cm`;
  const cm1 = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} cm`;
  if (t.steigung > 0.21) out.push({ stufe: 'warnung', text: `Wendeltreppe: Steigung ${cm1(t.steigung)} ist steiler als bei Bausätzen üblich (≤ 21 cm). Mehr Stufen bestellen.` });
  if (t.auftritt < 0.2) out.push({ stufe: 'warnung', text: `Wendeltreppe: Auftritt auf der Gehlinie nur ${cm(t.auftritt)} (bequem ≥ 20 cm). Größeren Durchmesser oder weniger Stufen je Umdrehung wählen.` });
  if (w.ueberdeckt && w.durchgangshoehe < 2.0) out.push({ stufe: 'warnung', text: `Wendeltreppe: Kopfhöhe unter der Stufe eine Umdrehung höher nur ${cm(w.durchgangshoehe)} (DIN 18065: ≥ 2,00 m). Mehr Stufen je Umdrehung wählen.` });
  if (w.laufbreite < 0.6) out.push({ stufe: 'warnung', text: `Wendeltreppe: nutzbare Laufbreite nur ${cm(w.laufbreite)} (bequem ≥ 60 cm, DIN-Minimum 50 cm). Größeren Durchmesser wählen.` });
  const luecke = t.steigung - WENDEL_STUFE_DICKE;
  out.push({ stufe: 'info', text: `Wendeltreppe als verzinkter Bausatz: ${luecke > 0.12 ? `offene Stufen haben ${cm(luecke)} Luft, beim Hersteller Kinderschutz-Stäbe (Öffnung ≤ 12 cm) mitbestellen; ` : ''}Geländer mit senkrechten Stäben, Austrittsgeländer passend zur Balkonöffnung. Große Möbel kommen über eine Wendeltreppe kaum nach oben.` });
  return out;
}

function pruefeHinweise(k: Konfiguration, a: Aufbau, g: Grundriss, h: Hoehen, s: Statikergebnis, treppe: TreppenGeometrie): Hinweis[] {
  const out: Hinweis[] = [];
  const t = k.tragwerk;
  const cm = (x: number) => `${(x * 100).toFixed(0)} cm`;

  if (g.einrueckungGekappt) out.push({ stufe: 'warnung', text: 'Die Stützen-Einrückungen sind zusammen größer als Balkonlänge bzw. -tiefe; sie wurden für die Berechnung verkleinert. Einrückungen anpassen.' });
  if (!treppe.gueltig) out.push({ stufe: 'fehler', text: `Treppe: ${treppe.meldung}` });
  out.push(...pruefeBestand(k, g, s, treppe));
  for (const b of [s.balken, s.traeger, s.stuetze]) {
    if (!b.ok) out.push({ stufe: 'fehler', text: `${b.name}: Ausnutzung ${(b.etaMax * 100).toFixed(0)} % > 100 %${b.auto ? ' – auch der größte Standardquerschnitt reicht nicht. Mehr Stützen, geringere Einrückung oder Brettschichtholz wählen.' : ' – Querschnitt vergrößern oder auf „automatisch“ stellen.'}` });
  }
  if (h.unterkanteVorne < MIN_DURCHGANGSHOEHE) {
    out.push({ stufe: 'warnung', text: `Durchgangshöhe unter dem Balkon vorne nur ${cm(h.unterkanteVorne)} (empfohlen ≥ ${cm(MIN_DURCHGANGSHOEHE)}). Abhilfe: eingehängte Balkenlage, Aufbau C oder E, ohne Untersicht oder BSH-Träger.` });
  }
  const abstand = g.balkenX.length > 1 ? g.balkenX[1] - g.balkenX[0] : t.balkenAbstand;
  if (abstand > a.maxBalkenAbstand + 1e-6) {
    out.push({ stufe: 'warnung', text: `Balkenabstand ${cm(abstand)} ist größer als für Aufbau ${a.id} zulässig (${cm(a.maxBalkenAbstand)}).` });
  }
  if ((a.id === 'A' || a.id === 'E') && k.balkon.gefaelleProzent < 2) out.push({ stufe: 'warnung', text: 'Abdichtung mit weniger als 2 % Gefälle: Pfützenbildung möglich (Flachdachrichtlinie empfiehlt ≥ 2 %).' });
  if (a.id === 'C' && k.balkon.gefaelleProzent < 1.5) out.push({ stufe: 'warnung', text: 'Alu-Dielensysteme verlangen meist ≥ 1,5–2 % Gefälle (Herstellerangabe prüfen).' });
  if (a.id === 'D' && k.balkon.gefaelleProzent < 5) out.push({ stufe: 'warnung', text: `Trapezblech braucht je nach Hersteller meist ≥ 3° (≈ 5 %) Gefälle; eingestellt sind ${k.balkon.gefaelleProzent} %. Alternativ nur das Blech steiler legen und die Konterlattung keilförmig ausgleichen.` });
  if (a.id === 'H' && h.balkenGefaelle < 0.09 - 1e-9) out.push({ stufe: 'warnung', text: `Polycarbonat-Stegplatten brauchen je nach Hersteller meist ≥ 5° (≈ 9 %) Neigung; das Lichtdach liegt mit ${(h.balkenGefaelle * 100).toFixed(1).replace('.', ',')} %. Lichtdach-Neigung erhöhen.` });
  if (a.id === 'H' && h.keil(g.z1) > 0.005) out.push({ stufe: 'info', text: `Lichtdach ${(h.balkenGefaelle * 100).toFixed(1).replace('.', ',')} %, Gitterrost ${k.balkon.gefaelleProzent} %: Die Keil-Distanzleisten sind vorne ${cm(h.keil(g.z1))} dicker als an der Wand, die Balkenlage liegt vorne entsprechend tiefer.` });
  if (!a.untersichtMoeglich && k.balkon.untersichtVerkleidet) out.push({ stufe: 'info', text: `Bei Aufbau ${a.id} bleibt die Untersicht offen, damit Licht auf die Terrasse fällt; die Einstellung „Untersicht verkleidet“ wird ignoriert.` });
  if (a.id === 'H') out.push({ stufe: 'info', text: 'Gitterrost mit enger Masche (30/10 mm) wählen: angenehmer barfuß, Kinderfüße und Spielzeug bleiben oben. Treppenöffnung und Geländerbefestigung beim Rost-Hersteller mit angeben.' });
  if (treppe.gueltig && !treppe.wendel && (treppe.steigung < 0.16 || treppe.steigung > 0.19)) out.push({ stufe: 'warnung', text: `Treppensteigung ${cm(treppe.steigung)} liegt außerhalb des üblichen Bereichs 16–19 cm.` });
  if (treppe.gueltig && treppe.wendel) out.push(...pruefeWendel(treppe, treppe.wendel));
  if (k.gelaender.hoehe < 0.9) out.push({ stufe: 'fehler', text: 'Geländer niedriger als 0,90 m (BauO NRW, Absturzhöhe < 12 m).' });
  if (k.gelaender.stabAbstand > 0.12) out.push({ stufe: 'fehler', text: 'Stababstand > 12 cm: Kinder könnten den Kopf durchstecken.' });
  const bSt = s.stuetze.b / 1000;
  if (g.traegerZ[0] < bSt / 2 + 0.01 && t.balkenlage === 'aufgelegt') out.push({ stufe: 'fehler', text: 'Hintere Stützen stoßen an die Wand: Einrückung hinten vergrößern.' });
  if (g.kragTraegerRechts < bSt / 2 + 0.01) out.push({ stufe: 'fehler', text: 'Rechte Stützen stoßen an die Nischenwand: Einrückung rechts vergrößern.' });
  if (g.spannweiteTraeger > 3.6 && t.stuetzenAnzahl === 4) out.push({ stufe: 'info', text: `Trägerspannweite ${g.spannweiteTraeger.toFixed(2)} m: Mit 6 Stützen werden die Querschnitte deutlich kleiner.` });
  const eiche = [t.holzStuetzen, t.holzTraeger, t.holzBalken, t.holzVerkleidung, ...(a.holzbelag ? [t.holzBelag] : [])].some((x) => HOLZARTEN[x].gerbsaeure);
  if (eiche) out.push({ stufe: 'info', text: 'Eiche enthält Gerbsäure: Verbindungsmittel in Edelstahl A4, Trennlage (z. B. EPDM-Streifen) zwischen Eiche und verzinkten Teilen. Frisches Eichenholz nicht verwenden (Schwinden, Gerbsäureauswaschung färbt Klinker/Terrasse).' });
  if (HOLZARTEN[t.holzBalken].dauerhaftigkeit >= 4 && (a.id === 'D' || a.id === 'H')) out.push({ stufe: 'info', text: `Bei Aufbau ${a.id} liegen die Balken unter ${a.id === 'D' ? 'dem Trapezblech' : 'den Stegplatten'} geschützt; Fichte ist ausreichend, Hirnholz trotzdem abdecken.` });
  out.push({ stufe: 'info', text: `Belag-Oberkante an der Hauswand ${cm(h.belagOK(0))} über Terrasse, ${cm(k.balkon.abstandSchwelle)} unter Türschwelle. Vor beiden Türen eine Entwässerungsrinne vorsehen.` });
  out.push({ stufe: 'info', text: `Aufbauhöhe über der Balkenlage ${cm(aufbauDicke(a))}${h.keil(g.z1) > 0.005 ? ` an der Wand, ${cm(aufbauDicke(a) + h.keil(g.z1))} vorne` : ''}; Unterkante vorne ${cm(h.unterkanteVorne)} über Terrasse.` });
  out.push({ stufe: 'info', text: 'Ein neuer Balkon/Altan ist in NRW in der Regel baugenehmigungspflichtig (inkl. Umbau Fenster→Tür). Statik durch Tragwerksplaner prüfen lassen.' });
  return out;
}
