import type { Kante, Konfiguration, Treppenart } from './konfiguration';
import { HAUS } from './haus';
import { aufbau, aufbauDicke, balkenGefaelle, mitUntersicht, UNTERSICHT_DICKE } from './aufbau';

/**
 * Koordinaten: x entlang der Rückwand (nach rechts), z vom Haus weg in den Garten, y nach oben.
 * Ursprung: Fuß der Rückwand auf Terrassenhöhe an der linken Hausecke.
 * Die Rückwand der Nische liegt bei z = 0 für 0 ≤ x ≤ nischeBreite,
 * die rechte Nischenwand bei x = nischeBreite für 0 ≤ z ≤ nischeTiefe.
 */

export const WANDABSTAND = 0.02;
export const STUETZENFUSS_HOEHE = 0.15;
export const STIRNBRETT_DICKE = 0.025;

export interface P2 { x: number; z: number }

export interface KantenSegment {
  kante: Kante;
  start: P2;
  /** Einheitsvektor entlang der Kante. */
  u: P2;
  /** Nach außen zeigende Normale. */
  n: P2;
  laenge: number;
}

export interface Grundriss {
  x0: number; x1: number; z0: number; z1: number;
  laenge: number; tiefe: number; flaeche: number;
  stuetzenX: number[];
  stuetzenZ: number[];
  traegerZ: number[];
  balkenX: number[];
  spannweiteTraeger: number;
  kragTraegerLinks: number;
  kragTraegerRechts: number;
  spannweiteBalken: number;
  kragBalkenHinten: number;
  kragBalkenVorne: number;
  /** Einzugsbreite (Balkenlänge-Anteil) je Hauptträger: Linienlast = Flächenlast · Faktor. */
  einzugTraeger: number[];
  freieKanten: KantenSegment[];
  /** Einrückungen wurden gekappt, weil sie zusammen größer als Länge bzw. Tiefe abzüglich Mindestspannweite waren. */
  einrueckungGekappt: boolean;
}

export const MIN_SPANNWEITE = 0.5;

/** Zwei gegenüberliegende Einrückungen so verkleinern, dass mindestens MIN_SPANNWEITE dazwischen bleibt. */
function kappe(a: number, b: number, mass: number): [number, number, boolean] {
  const platz = Math.max(0, mass - MIN_SPANNWEITE);
  if (a + b <= platz) return [a, b, false];
  const f = a + b > 0 ? platz / (a + b) : 0;
  return [a * f, b * f, true];
}

/** Eine Trittstufe der Wendeltreppe: Kreissektor von w0 bis w1 (Winkel in der x-z-Ebene, x = cos, z = sin). */
export interface WendelStufe { w0: number; w1: number; y: number }

export interface WendelGeometrie {
  mitte: P2;
  radius: number;
  spindelR: number;
  /** Stufen je voller Umdrehung. */
  teilung: number;
  /** Winkel je Stufe (rad). */
  alpha: number;
  /** +1: aufwärts im Uhrzeigersinn (von oben), -1: gegen den Uhrzeigersinn. */
  sinn: number;
  /** Radius der Gehlinie (Mitte der nutzbaren Laufbreite). */
  gehlinieR: number;
  /** Nutzbare Laufbreite zwischen Spindel und Handlauf. */
  laufbreite: number;
  /** Lichte Kopfhöhe über einer Stufe bis Unterkante der Stufe eine Umdrehung höher. */
  /** Lichte Höhe unter der Stufe eine Umdrehung höher; ohne Überdeckung (≤ 1 Umdrehung) = Gesamthöhe. */
  durchgangshoehe: number;
  ueberdeckt: boolean;
  /** Gesamtdrehung vom Antritt bis zur obersten Stufe (Grad). */
  drehungGrad: number;
  /** Winkel vom Mittelpunkt zur Balkonkante (Austritt). */
  winkelAustritt: number;
  /** Geländeröffnung an der Balkonkante (Abstand vom Kantenanfang). */
  oeffnung: [number, number];
  /** Breite des Austrittsblechs zwischen Kreis und Balkonkante. */
  spalt: number;
  stufen: WendelStufe[];
}

export const WENDEL_SPINDEL_R = 0.057;
export const WENDEL_STUFE_DICKE = 0.04;
export const WENDEL_SPALT = 0.03;

export interface TreppenGeometrie {
  art: Treppenart;
  kante: Kante;
  gueltig: boolean;
  meldung?: string;
  /** Ecke an der Balkonkante, an der der Lauf beginnt (Position entlang der Kante). */
  start: P2;
  u: P2;
  n: P2;
  breite: number;
  position: number;
  hoehe: number;
  /** Höhe des Treppenaustritts (Belag) über Terrasse. */
  yOben: number;
  yUnten: number;
  steigungen: number;
  steigung: number;
  auftritt: number;
  lauflaenge: number;
  /** Nur bei Wendeltreppe; breite und lauflaenge sind dann der Kreis-Durchmesser (Außenmaß). */
  wendel?: WendelGeometrie;
}

/** Platzbedarf der Treppe entlang der Kante. */
export function treppenFussbreite(k: Konfiguration): number {
  return k.treppe.art === 'wendel' ? k.treppe.wendelDurchmesser : k.treppe.breite;
}

export interface Gelaenderabschnitt { start: P2; ende: P2; n: P2; laenge: number; kante: Kante }

export interface Hoehen {
  /** Aufbaudicke an der Hauswand (ohne Keil). */
  aufbauDicke: number;
  /** Zusatzdicke der Keilschicht bei Abstand z von der Wand. */
  keil: (z: number) => number;
  balkenGefaelle: number;
  /** Oberkante der Aufbauschicht i (0 = oberste). */
  schichtOK: (i: number, z: number) => number;
  /** Dicke der Aufbauschicht i bei z. */
  schichtDicke: (i: number, z: number) => number;
  belagOK: (z: number) => number;
  /** Oberkante der wasserführenden Ebene an der Vorderkante (bei H das Lichtdach, sonst der Belag). */
  wasserVorne: number;
  /** Abstand Belag-OK bis Mitte Geländerkonsole am vorderen Stirnbrett (bei H im oberen Stirnbrett über dem Wasserschlitz). */
  konsoleVorne: number;
  balkenOK: (z: number) => number;
  traegerOK: number[];
  traegerUK: number[];
  balkenUKVorne: number;
  stuetzeOben: number[];
  stuetzeUnten: number;
  unterkanteVorne: number;
  untersichtDicke: number;
}

export function berechneGrundriss(k: Konfiguration, traegerB = k.tragwerk.traeger.b, balkenB = k.tragwerk.balken.b): Grundriss {
  const { nischeBreite, nischeTiefe } = k.haus;
  const laenge = k.balkon.laenge;
  const tiefe = k.balkon.tiefe;
  const x1 = nischeBreite;
  const x0 = nischeBreite - laenge;
  const z0 = 0;
  const z1 = tiefe;
  const t = k.tragwerk;
  const bT = traegerB / 1000;

  const [eL, eR, gekapptX] = kappe(t.einrueckLinks, t.einrueckRechts, laenge);
  const [eH, eV, gekapptZ] = t.balkenlage === 'aufgelegt' ? kappe(t.einrueckHinten, t.einrueckVorne, tiefe) : [t.einrueckHinten, t.einrueckVorne, false];
  const xL = x0 + eL;
  const xR = x1 - eR;
  const stuetzenX = t.stuetzenAnzahl === 6 ? [xL, (xL + xR) / 2, xR] : [xL, xR];
  const spannweiteTraeger = (xR - xL) / (stuetzenX.length - 1);

  let traegerZ: number[];
  let kragBalkenHinten: number;
  let kragBalkenVorne: number;
  if (t.balkenlage === 'eingehaengt') {
    traegerZ = [WANDABSTAND + bT / 2, z1 - STIRNBRETT_DICKE - bT / 2];
    kragBalkenHinten = 0;
    kragBalkenVorne = 0;
  } else {
    traegerZ = [eH, z1 - eV];
    kragBalkenHinten = Math.max(0, eH - WANDABSTAND);
    kragBalkenVorne = Math.max(0, eV - STIRNBRETT_DICKE);
  }
  const spannweiteBalken = traegerZ[1] - traegerZ[0];

  // Balkenreihe: Randbalken bündig, dazwischen gleichmäßig mit Abstand ≤ balkenAbstand.
  const bB = balkenB / 1000;
  const bx0 = x0 + STIRNBRETT_DICKE + bB / 2;
  const bx1 = x1 - WANDABSTAND - bB / 2;
  const felder = Math.max(1, Math.ceil((bx1 - bx0) / t.balkenAbstand - 1e-9));
  const balkenX = Array.from({ length: felder + 1 }, (_, i) => bx0 + ((bx1 - bx0) * i) / felder);

  // Auflagerkräfte eines Balkens (Gleichlast über die ganze Tiefe) auf hinteren/vorderen Träger.
  const zSchwer = tiefe / 2;
  const rVorne = (tiefe * (zSchwer - traegerZ[0])) / spannweiteBalken;
  const einzugTraeger = [tiefe - rVorne, rVorne];

  const freieKanten: KantenSegment[] = [
    { kante: 'vorne', start: { x: x0, z: z1 }, u: { x: 1, z: 0 }, n: { x: 0, z: 1 }, laenge: laenge },
    { kante: 'links', start: { x: x0, z: z0 }, u: { x: 0, z: 1 }, n: { x: -1, z: 0 }, laenge: tiefe },
  ];
  const hintenLaenge = Math.min(0, x1) - x0;
  if (hintenLaenge > 1e-6) freieKanten.push({ kante: 'hinten', start: { x: x0, z: z0 }, u: { x: 1, z: 0 }, n: { x: 0, z: -1 }, laenge: hintenLaenge });
  const rechtsLaenge = z1 - nischeTiefe;
  if (rechtsLaenge > 1e-6) freieKanten.push({ kante: 'rechts', start: { x: x1, z: nischeTiefe }, u: { x: 0, z: 1 }, n: { x: 1, z: 0 }, laenge: rechtsLaenge });

  return {
    x0, x1, z0, z1, laenge, tiefe, flaeche: laenge * tiefe,
    stuetzenX, stuetzenZ: traegerZ, traegerZ, balkenX,
    spannweiteTraeger, kragTraegerLinks: xL - x0, kragTraegerRechts: x1 - xR,
    spannweiteBalken, kragBalkenHinten, kragBalkenVorne,
    einzugTraeger, freieKanten, einrueckungGekappt: gekapptX || gekapptZ,
  };
}

export function berechneHoehen(k: Konfiguration, g: Grundriss, traegerH: number, balkenH: number): Hoehen {
  const a = aufbau(k.balkon.aufbau, k);
  const dicke = aufbauDicke(a);
  const gef = k.balkon.gefaelleProzent / 100;
  const belag0 = k.haus.hoeheOG + k.haus.schwelleUeberFFB - k.balkon.abstandSchwelle;
  const belagOK = (z: number) => belag0 - gef * z;
  const gefB = balkenGefaelle(k, a);
  const keil = (z: number) => (gefB - gef) * z;
  const schichtDicke = (i: number, z: number) => a.schichten[i].dicke + (a.schichten[i].keil ? keil(z) : 0);
  const schichtOK = (i: number, z: number) => {
    let y = belagOK(z);
    for (let j = 0; j < i; j++) y -= schichtDicke(j, z);
    return y;
  };
  const balkenOK = (z: number) => belagOK(z) - dicke - keil(z);
  const iLicht = a.schichten.findIndex((s) => s.rolle === 'lichtdach');
  const wasserVorne = iLicht >= 0 ? schichtOK(iLicht, g.z1) : belagOK(g.z1);
  const hT = traegerH / 1000;
  const hB = balkenH / 1000;
  const traegerOK = g.traegerZ.map((z) => (k.tragwerk.balkenlage === 'eingehaengt' ? balkenOK(z) : balkenOK(z) - hB));
  const traegerUK = traegerOK.map((y) => y - hT);
  const balkenUKVorne = balkenOK(g.z1) - hB;
  const untersichtDicke = mitUntersicht(k, a) ? UNTERSICHT_DICKE : 0;
  const unterkanteVorne = Math.min(traegerUK[1], balkenUKVorne - untersichtDicke);
  return {
    aufbauDicke: dicke,
    keil,
    balkenGefaelle: gefB,
    schichtOK,
    schichtDicke,
    belagOK,
    wasserVorne,
    konsoleVorne: wasserVorne < belagOK(g.z1) - 0.005 ? Math.min(0.135, (belagOK(g.z1) + 0.01 - (wasserVorne + 0.02)) / 2 - 0.01) : 0.135,
    balkenOK,
    traegerOK,
    traegerUK,
    balkenUKVorne,
    stuetzeOben: traegerUK,
    stuetzeUnten: STUETZENFUSS_HOEHE,
    unterkanteVorne,
    untersichtDicke,
  };
}

export function kantenSegment(g: Grundriss, kante: Kante): KantenSegment | undefined {
  return g.freieKanten.find((s) => s.kante === kante);
}

export function berechneTreppe(k: Konfiguration, g: Grundriss, h: Hoehen): TreppenGeometrie {
  const t = k.treppe;
  const seg = kantenSegment(g, t.kante);
  const fb = treppenFussbreite(k);
  const leer: TreppenGeometrie = {
    art: t.art, kante: t.kante, gueltig: false, start: { x: g.x0, z: g.z1 }, u: { x: 1, z: 0 }, n: { x: 0, z: 1 },
    breite: t.breite, position: 0, hoehe: 0, yOben: 0, yUnten: 0, steigungen: 0, steigung: 0, auftritt: 0, lauflaenge: 0,
  };
  if (!seg) {
    return { ...leer, meldung: kantenMeldung(t.kante) };
  }
  if (seg.laenge + 1e-9 < fb) {
    return { ...leer, breite: fb, meldung: `Kante „${t.kante}“ ist nur ${seg.laenge.toFixed(2)} m lang, Treppe braucht ${fb.toFixed(2)} m.` };
  }
  const position = Math.min(Math.max(0, t.position), seg.laenge - fb);
  const start = { x: seg.start.x + seg.u.x * position, z: seg.start.z + seg.u.z * position };
  const zMitte = start.z + seg.u.z * (fb / 2);
  const yOben = h.belagOK(Math.min(Math.max(zMitte, g.z0), g.z1));
  const yUnten = t.gelaendeHoehe;
  const hoehe = yOben - yUnten;
  if (t.art === 'wendel') return berechneWendel(k, seg, start, position, yOben, yUnten);
  const steigungen = Math.max(2, Math.round(hoehe / 0.18));
  const steigung = hoehe / steigungen;
  const auftritt = Math.min(0.3, Math.max(0.24, 0.63 - 2 * steigung));
  const lauflaenge = (steigungen - 1) * auftritt;
  return { art: 'gerade', kante: t.kante, gueltig: true, start, u: seg.u, n: seg.n, breite: t.breite, position, hoehe, yOben, yUnten, steigungen, steigung, auftritt, lauflaenge };
}

function kantenMeldung(kante: Kante): string {
  if (kante === 'hinten') return 'Treppe hinten ist nur möglich, wenn der Balkon links über die Hausecke hinausragt (Länge > Nischenbreite).';
  if (kante === 'rechts') return 'Treppe rechts ist nur möglich, wenn der Balkon tiefer als die rechte Nischenwand ist.';
  return `Kante „${kante}“ ist nicht frei.`;
}

function berechneWendel(
  k: Konfiguration, seg: { u: P2; n: P2 }, start: P2, position: number, yOben: number, yUnten: number,
): TreppenGeometrie {
  const t = k.treppe;
  const D = t.wendelDurchmesser, R = D / 2;
  const hoehe = yOben - yUnten;
  const steigungen = Math.max(2, Math.round(hoehe / 0.19));
  const steigung = hoehe / steigungen;
  const teilung = t.wendelStufenJeUmdrehung;
  const alpha = (2 * Math.PI) / teilung;
  const sinn = t.wendelDrehung === 'rechts' ? 1 : -1;
  const laufbreite = R - WENDEL_SPINDEL_R - 0.04;
  const gehlinieR = WENDEL_SPINDEL_R + laufbreite / 2;
  const auftritt = gehlinieR * alpha;
  const tangente = { x: start.x + seg.u.x * R, z: start.z + seg.u.z * R };
  const mitte = { x: tangente.x + seg.n.x * (R + WENDEL_SPALT), z: tangente.z + seg.n.z * (R + WENDEL_SPALT) };
  const winkelAustritt = Math.atan2(-seg.n.z, -seg.n.x);
  const stufen: WendelStufe[] = [];
  for (let j = 1; j < steigungen; j++) {
    const wm = winkelAustritt - sinn * (j - 1) * alpha;
    stufen.push({ w0: wm - alpha / 2, w1: wm + alpha / 2, y: yOben - j * steigung });
  }
  // Überdeckung erst ab Stufe j = teilung + 1 unter Stufe 1; das Austrittsblech liegt außerhalb des Kreises.
  const ueberdeckt = stufen.length > teilung;
  const durchgangshoehe = ueberdeckt ? teilung * steigung - WENDEL_STUFE_DICKE : hoehe;
  const wOeff = Math.min(0.9, Math.max(0.6, laufbreite + 0.1));
  return {
    art: 'wendel', kante: t.kante, gueltig: true, start, u: seg.u, n: seg.n, breite: D, position, hoehe, yOben, yUnten,
    steigungen, steigung, auftritt, lauflaenge: D + WENDEL_SPALT,
    wendel: {
      mitte, radius: R, spindelR: WENDEL_SPINDEL_R, teilung, alpha, sinn, gehlinieR, laufbreite, durchgangshoehe, ueberdeckt,
      drehungGrad: ((steigungen - 2) * 360) / teilung, winkelAustritt,
      oeffnung: [position + R - wOeff / 2, position + R + wOeff / 2], spalt: WENDEL_SPALT, stufen,
    },
  };
}

export function treppenEcken(t: TreppenGeometrie): P2[] {
  const { start: s, u, n, breite: b, lauflaenge: L } = t;
  return [
    s,
    { x: s.x + u.x * b, z: s.z + u.z * b },
    { x: s.x + u.x * b + n.x * L, z: s.z + u.z * b + n.z * L },
    { x: s.x + n.x * L, z: s.z + n.z * L },
  ];
}

export function baumMitte(k: Konfiguration): P2 {
  return { x: 0, z: k.haus.terrasseTiefe + k.haus.baumAbstand + HAUS.baumStammD / 2 };
}

export function fallrohrMitte(k: Konfiguration): P2 {
  return { x: k.haus.fallrohrX, z: HAUS.fallrohrWandabstand };
}

/** Abstand eines Punkts zu einem achsparallelen Rechteck (0, wenn innen). */
export function abstandZuRechteck(p: P2, xa: number, xb: number, za: number, zb: number): number {
  const dx = Math.max(Math.min(xa, xb) - p.x, 0, p.x - Math.max(xa, xb));
  const dz = Math.max(Math.min(za, zb) - p.z, 0, p.z - Math.max(za, zb));
  return Math.hypot(dx, dz);
}

export function gelaenderAbschnitte(g: Grundriss, treppe: TreppenGeometrie): Gelaenderabschnitt[] {
  const out: Gelaenderabschnitt[] = [];
  for (const s of g.freieKanten) {
    const punkt = (d: number): P2 => ({ x: s.start.x + s.u.x * d, z: s.start.z + s.u.z * d });
    const teile: [number, number][] = [];
    if (treppe.gueltig && treppe.kante === s.kante) {
      const [a, b] = treppe.wendel ? treppe.wendel.oeffnung : [treppe.position, treppe.position + treppe.breite];
      teile.push([0, a], [b, s.laenge]);
    } else {
      teile.push([0, s.laenge]);
    }
    for (const [a, b] of teile) {
      if (b - a > 0.05) out.push({ start: punkt(a), ende: punkt(b), n: s.n, laenge: b - a, kante: s.kante });
    }
  }
  return out;
}
