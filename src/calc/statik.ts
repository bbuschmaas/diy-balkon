import type { HolzartId, Konfiguration, Querschnitt } from '../model/konfiguration';
import { HOLZARTEN, standardQuerschnitte, wichte } from '../model/holz';
import { aufbau, aufbauLast, mitUntersicht, untersichtLast } from '../model/aufbau';
import type { Grundriss, TreppenGeometrie } from '../model/geometrie';

/**
 * Vereinfachte Vordimensionierung nach DIN EN 1995-1-1 (Eurocode 5) mit NA.
 * Ersetzt keinen Standsicherheitsnachweis durch einen Tragwerksplaner.
 */

export const GAMMA_M = 1.3;
export const GAMMA_G = 1.35;
export const GAMMA_Q = 1.5;
export const PSI0_SCHNEE = 0.5;
export const PSI2_NUTZ = 0.3;
export const FORMBEIWERT_SCHNEE = 0.8;
export const KMOD = { nkl2: 0.8, nkl3: 0.65 };
export const KDEF = { nkl2: 0.8, nkl3: 2.0 };
export const KCR = 0.67;
export const GRENZE_W_INST = 300;
export const GRENZE_W_FIN = 250;
export const GRENZE_KRAG = 150;
export const FUNDAMENT_TIEFE = 0.8;
export const TREPPE_NUTZLAST = 3.0;
export const TREPPE_EIGENLAST_JE_STUFE = 0.4;
export const HOLMLAST = 0.5;

export interface Nachweis {
  name: string;
  /** Ausnutzung η = Einwirkung / Widerstand. */
  eta: number;
  detail: string;
}

export interface Bauteilergebnis {
  id: 'balken' | 'traeger' | 'stuetze';
  name: string;
  holz: HolzartId;
  b: number;
  h: number;
  auto: boolean;
  nachweise: Nachweis[];
  etaMax: number;
  ok: boolean;
  /** Erläuterung der angesetzten Lasten und Systeme. */
  system: string[];
}

export interface Lastannahmen {
  gAufbau: number;
  gUntersicht: number;
  q: number;
  s: number;
  /** Bemessungswert Flächenlast ohne Eigengewicht Balken. */
  edFlaeche: number;
  kombination: string;
}

export interface Statikergebnis {
  lasten: Lastannahmen;
  balken: Bauteilergebnis;
  traeger: Bauteilergebnis;
  stuetze: Bauteilergebnis;
  stuetzenlastD: number;
  stuetzenlastK: number;
  fundamentSeite: number;
  fundamentTiefe: number;
  treppenlastD: number;
  ankerAnzahl: number;
  ankerKraftD: number;
  ok: boolean;
}

interface Biegefall {
  /** Linienlasten in kN/m (charakteristisch g, q inkl. Schnee, Bemessung). */
  gk: number;
  qk: number;
  ed: number;
  l: number;
  krag: number;
  /** Faktor für Durchbiegung Feld (5/384 Einfeldträger, 0,0054 Zweifeldträger). */
  wFaktor: number;
  /** Querkraftbeiwert (0,5 Einfeld, 0,625 Zweifeld). */
  vFaktor: number;
  /** Zusätzliches Bemessungsmoment kNm und Querkraft kN aus Einzellast. */
  mZusatz: number;
  vZusatz: number;
  nkl: 'nkl2' | 'nkl3';
  /** Charakteristische Einzellast (kN) für die Durchbiegung: im Feld (ungünstig in Feldmitte) oder am Kragarmende. */
  pGk?: number;
  pQk?: number;
  pAmKragarm?: boolean;
  /** Abstand der Einzellast vom näheren Auflager (m); ohne Angabe Feldmitte. */
  pAbstand?: number;
}

function fd(fk: number, nkl: 'nkl2' | 'nkl3') {
  return (KMOD[nkl] * fk) / GAMMA_M;
}

export function biegenachweise(holz: HolzartId, b: number, h: number, f: Biegefall): Nachweis[] {
  const m = HOLZARTEN[holz];
  const W = (b * h * h) / 6; // mm³
  const I = (b * h ** 3) / 12; // mm⁴
  const E = m.e0mean; // N/mm²
  const { l, krag, ed, gk, qk } = f;
  const mFeld = (ed * l * l) / 8;
  const mKrag = (ed * krag * krag) / 2;
  const mEd = Math.max(mFeld, mKrag) + f.mZusatz; // kNm
  const vEd = ed * (f.vFaktor * l + krag) + f.vZusatz; // kN
  const sigma = (mEd * 1e6) / W;
  const tau = (1.5 * vEd * 1e3) / (KCR * b * h);
  const fmd = fd(m.fmk, f.nkl);
  const fvd = fd(m.fvk, f.nkl);
  const lmm = l * 1000;
  const cmm = krag * 1000;
  const w = (lin: number) => (f.wFaktor * lin * lmm ** 4) / (E * I); // lin in kN/m = N/mm
  const pg = f.pAmKragarm ? 0 : f.pGk ?? 0;
  const pq = f.pAmKragarm ? 0 : f.pQk ?? 0;
  // Größte Durchbiegung eines Einfeldträgers unter Einzellast im Abstand b vom näheren Auflager: P·b·(l²−b²)^1,5 / (9·√3·l·EI)
  const bmm = Math.min(Math.max(f.pAbstand ?? l / 2, 0), l / 2) * 1000;
  const wP = (p: number) => (p * 1e3 * bmm * (lmm ** 2 - bmm ** 2) ** 1.5) / (9 * Math.sqrt(3) * lmm * E * I);
  const wg = w(gk) + wP(pg);
  const wq = w(qk) + wP(pq);
  const kdef = KDEF[f.nkl];
  const wInst = wq;
  const wFin = wg * (1 + kdef) + wq * (1 + PSI2_NUTZ * kdef);
  const nachweise: Nachweis[] = [
    { name: 'Biegung', eta: sigma / fmd, detail: `M_Ed = ${mEd.toFixed(2)} kNm, σ = ${sigma.toFixed(1)} N/mm² ≤ f_m,d = ${fmd.toFixed(1)} N/mm²` },
    { name: 'Schub', eta: tau / fvd, detail: `V_Ed = ${vEd.toFixed(2)} kN, τ = ${tau.toFixed(2)} N/mm² ≤ f_v,d = ${fvd.toFixed(2)} N/mm²` },
    { name: 'Durchbiegung w_inst', eta: wInst / (lmm / GRENZE_W_INST), detail: `w_inst = ${wInst.toFixed(1)} mm ≤ l/${GRENZE_W_INST} = ${(lmm / GRENZE_W_INST).toFixed(1)} mm` },
    { name: 'Durchbiegung w_fin', eta: wFin / (lmm / GRENZE_W_FIN), detail: `w_fin = ${wFin.toFixed(1)} mm ≤ l/${GRENZE_W_FIN} = ${(lmm / GRENZE_W_FIN).toFixed(1)} mm` },
  ];
  if (krag > 0.05) {
    const pk = f.pAmKragarm ? ((f.pGk ?? 0) * (1 + kdef) + (f.pQk ?? 0) * (1 + PSI2_NUTZ * kdef)) * 1e3 : 0;
    const wk = ((gk * (1 + kdef) + qk * (1 + PSI2_NUTZ * kdef)) * cmm ** 4) / (8 * E * I) + (pk * cmm ** 3) / (3 * E * I);
    nachweise.push({ name: 'Durchbiegung Kragarm', eta: wk / (cmm / GRENZE_KRAG), detail: `w_krag = ${wk.toFixed(1)} mm ≤ l_k/${GRENZE_KRAG} = ${(cmm / GRENZE_KRAG).toFixed(1)} mm` });
  }
  return nachweise;
}

export function knicknachweis(holz: HolzartId, b: number, lk: number, nEd: number): Nachweis[] {
  const m = HOLZARTEN[holz];
  const A = b * b;
  const i = b / Math.sqrt(12);
  const lambda = (lk * 1000) / i;
  const lrel = (lambda / Math.PI) * Math.sqrt(m.fc0k / m.e005);
  const beta = m.brettschicht ? 0.1 : 0.2;
  const kk = 0.5 * (1 + beta * (lrel - 0.3) + lrel * lrel);
  const kc = lrel <= 0.3 ? 1 : 1 / (kk + Math.sqrt(kk * kk - lrel * lrel));
  const fc0d = fd(m.fc0k, 'nkl3');
  const sigma = (nEd * 1e3) / A;
  return [
    { name: 'Knicken', eta: sigma / (kc * fc0d), detail: `N_Ed = ${nEd.toFixed(1)} kN, λ = ${lambda.toFixed(0)}, k_c = ${kc.toFixed(2)}, σ_c = ${sigma.toFixed(2)} ≤ k_c·f_c,0,d = ${(kc * fc0d).toFixed(2)} N/mm²` },
  ];
}

function bemesse(
  id: Bauteilergebnis['id'],
  name: string,
  holz: HolzartId,
  qs: Querschnitt,
  art: 'stuetze' | 'biegetraeger',
  nachweise: (b: number, h: number) => Nachweis[],
  system: (b: number, h: number) => string[],
  filter: (b: number, h: number) => boolean = () => true,
  breite?: number,
): Bauteilergebnis {
  const pruefe = (b: number, h: number, auto: boolean): Bauteilergebnis => {
    const n = nachweise(b, h);
    const etaMax = Math.max(...n.map((x) => x.eta));
    return { id, name, holz, b, h, auto, nachweise: n, etaMax, ok: etaMax <= 1, system: system(b, h) };
  };
  if (!qs.auto) return pruefe(qs.b, qs.h, false);
  const alle = standardQuerschnitte(holz, art).filter(([b, h]) => filter(b, h));
  const gleicheBreite = breite === undefined ? [] : alle.filter(([b]) => b === breite);
  const kandidaten = gleicheBreite.length ? gleicheBreite : alle;
  let letzter: Bauteilergebnis | undefined;
  for (const [b, h] of kandidaten) {
    letzter = pruefe(b, h, true);
    if (letzter.ok) return letzter;
  }
  return letzter ?? pruefe(qs.b, qs.h, true);
}

export function lastannahmen(k: Konfiguration): Lastannahmen {
  const a = aufbau(k.balkon.aufbau, k);
  const gAufbau = aufbauLast(a);
  const gUntersicht = mitUntersicht(k, a) ? untersichtLast(k) : 0;
  const q = k.lasten.nutzlast;
  const s = k.lasten.schnee * FORMBEIWERT_SCHNEE;
  const edFlaeche = GAMMA_G * (gAufbau + gUntersicht) + GAMMA_Q * q + GAMMA_Q * PSI0_SCHNEE * s;
  return { gAufbau, gUntersicht, q, s, edFlaeche, kombination: '1,35·g + 1,5·q + 1,5·0,5·s' };
}

export function treppenAuflagerlast(t: TreppenGeometrie, k: Konfiguration): number {
  if (!t.gueltig || t.wendel) return 0;
  const g = TREPPE_EIGENLAST_JE_STUFE * t.steigungen;
  const q = TREPPE_NUTZLAST * k.treppe.breite * t.lauflaenge;
  return (GAMMA_G * g + GAMMA_Q * q) / 2;
}

/** Charakteristische Auflagerlast der Treppe am Balkon (kN), je Hälfte von Eigengewicht und Nutzlast. */
export function treppenAuflagerlastK(t: TreppenGeometrie, k: Konfiguration): { g: number; q: number } {
  if (t.wendel) return { g: 0, q: 0 };
  if (!t.gueltig) return { g: 0, q: 0 };
  return { g: (TREPPE_EIGENLAST_JE_STUFE * t.steigungen) / 2, q: (TREPPE_NUTZLAST * k.treppe.breite * t.lauflaenge) / 2 };
}

/** Einzellast an Stelle x auf einem Träger mit Auflagern xs: Momentenhebel (a·b/l im Feld, Abstand am Kragarm) und größter Auflageranteil. */
export function einzellastWirkung(x: number, xs: number[]): { hebel: number; anteil: number; amKragarm: boolean; abstand: number } {
  const a0 = xs[0], an = xs[xs.length - 1];
  if (xs.length < 2 || an - a0 < 1e-9) return { hebel: 0, anteil: 1, amKragarm: false, abstand: 0 };
  if (x <= a0) { const l = xs[1] - a0, c = a0 - x; return { hebel: c, anteil: (l + c) / l, amKragarm: c > 1e-9, abstand: 0 }; }
  if (x >= an) { const l = an - xs[xs.length - 2], c = x - an; return { hebel: c, anteil: (l + c) / l, amKragarm: c > 1e-9, abstand: 0 }; }
  for (let i = 0; i < xs.length - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const l = xs[i + 1] - xs[i], a = x - xs[i];
      return { hebel: (a * (l - a)) / l, anteil: Math.max(a, l - a) / l, amKragarm: false, abstand: Math.min(a, l - a) };
    }
  }
  return { hebel: 0, anteil: 1, amKragarm: false, abstand: 0 };
}

export function berechneStatik(
  k: Konfiguration,
  g: Grundriss,
  treppe: TreppenGeometrie,
  stuetzenLaenge: (traegerH: number, balkenH: number) => number,
  breiten?: { traeger: number; balken: number },
): Statikergebnis {
  const t = k.tragwerk;
  const L = lastannahmen(k);
  const gFl = L.gAufbau + L.gUntersicht;
  const qFl = L.q + L.s;
  const abstand = g.balkenX.length > 1 ? g.balkenX[1] - g.balkenX[0] : t.balkenAbstand;
  const pTreppe = treppenAuflagerlast(treppe, k);
  const pK = treppenAuflagerlastK(treppe, k);
  const treppeAmBalken = treppe.gueltig && !treppe.wendel && (treppe.kante === 'links' || treppe.kante === 'rechts');
  const treppeMitte = { x: treppe.start.x + treppe.u.x * treppe.breite / 2, z: treppe.start.z + treppe.u.z * treppe.breite / 2 };
  const wirkungBalken = einzellastWirkung(treppeMitte.z, g.traegerZ);

  const balken = bemesse(
    'balken', 'Balken (Balkenlage)', t.holzBalken, t.balken, 'biegetraeger',
    (b, h) => {
      const eg = (b * h * 1e-6) * wichte(t.holzBalken);
      return biegenachweise(t.holzBalken, b, h, {
        gk: gFl * abstand + eg,
        qk: qFl * abstand,
        ed: L.edFlaeche * abstand + GAMMA_G * eg,
        l: g.spannweiteBalken,
        krag: Math.max(g.kragBalkenHinten, g.kragBalkenVorne),
        wFaktor: 5 / 384,
        vFaktor: 0.5,
        mZusatz: treppeAmBalken ? (pTreppe * g.spannweiteBalken) / 4 : 0,
        vZusatz: treppeAmBalken ? pTreppe / 2 : 0,
        nkl: 'nkl2',
        pGk: treppeAmBalken ? pK.g : 0,
        pQk: treppeAmBalken ? pK.q : 0,
        pAbstand: wirkungBalken.abstand,
      });
    },
    () => [
      `Einfeldträger l = ${g.spannweiteBalken.toFixed(2)} m` + (g.kragBalkenVorne + g.kragBalkenHinten > 0.05 ? `, Kragarm ${Math.max(g.kragBalkenHinten, g.kragBalkenVorne).toFixed(2)} m` : ''),
      `Balkenabstand e = ${(abstand * 100).toFixed(1)} cm`,
      ...(treppeAmBalken ? [`Treppenauflager am Randbalken: P_d = ${pTreppe.toFixed(1)} kN (Feldmitte angesetzt)`] : []),
    ],
    undefined,
    breiten?.balken,
  );

  const einzug = Math.max(...g.einzugTraeger);
  const balkenEg = (balken.b * balken.h * 1e-6 * wichte(t.holzBalken)) / abstand;
  const zweifeld = g.stuetzenX.length === 3;
  const treppeVorne = treppe.gueltig && !treppe.wendel && treppe.kante === 'vorne';
  const treppeHinten = treppe.gueltig && !treppe.wendel && treppe.kante === 'hinten';
  const lT = g.spannweiteTraeger;
  const kragT = Math.max(g.kragTraegerLinks, g.kragTraegerRechts);
  const treppeAmTraeger = treppeVorne || treppeHinten;
  // Treppen-Einzellast am vorderen bzw. hinteren Träger an ihrer tatsächlichen Position
  const wirkungTraeger = treppeAmTraeger ? einzellastWirkung(treppeMitte.x, g.stuetzenX) : { hebel: 0, anteil: 0, amKragarm: false, abstand: 0 };

  const traeger = bemesse(
    'traeger', 'Hauptträger', t.holzTraeger, t.traeger, 'biegetraeger',
    (b, h) => {
      const eg = b * h * 1e-6 * wichte(t.holzTraeger);
      const gk = (gFl + balkenEg) * einzug + eg;
      const qk = qFl * einzug;
      const ed = (L.edFlaeche + GAMMA_G * balkenEg) * einzug + GAMMA_G * eg;
      const n = biegenachweise(t.holzTraeger, b, h, {
        gk, qk, ed, l: lT, krag: kragT,
        wFaktor: zweifeld ? 0.0054 : 5 / 384,
        vFaktor: zweifeld ? 0.625 : 0.5,
        mZusatz: pTreppe * wirkungTraeger.hebel,
        vZusatz: treppeAmTraeger ? pTreppe * Math.max(1, wirkungTraeger.anteil) : 0,
        nkl: 'nkl2',
        pGk: treppeAmTraeger ? pK.g : 0,
        pQk: treppeAmTraeger ? pK.q : 0,
        pAmKragarm: wirkungTraeger.amKragarm,
        pAbstand: wirkungTraeger.abstand,
      });
      if (t.balkenlage === 'eingehaengt') {
        n.push({ name: 'Balken eingehängt', eta: balken.h / h, detail: `Balkenhöhe ${balken.h} mm ≤ Trägerhöhe ${h} mm (Balkenschuhe)` });
      }
      return n;
    },
    () => [
      `${zweifeld ? 'Zweifeldträger' : 'Einfeldträger'} l = ${lT.toFixed(2)} m, Kragarm bis ${kragT.toFixed(2)} m`,
      `Einzugsbreite ${einzug.toFixed(2)} m (Auflagerkraft der Balken)`,
      ...(treppeAmTraeger ? [`Treppenauflager ${treppeVorne ? 'vorne' : 'hinten'}: P_d = ${pTreppe.toFixed(1)} kN an ihrer Position (${wirkungTraeger.amKragarm ? 'Kragarm, ' : ''}Hebel ${wirkungTraeger.hebel.toFixed(2)} m)`] : []),
    ],
    t.balkenlage === 'eingehaengt' ? (_b, h) => h >= balken.h : undefined,
    breiten?.traeger,
  );

  // Stützenlast: größte Auflagerkraft des Hauptträgers
  const egT = traeger.b * traeger.h * 1e-6 * wichte(t.holzTraeger);
  const wd = (L.edFlaeche + GAMMA_G * balkenEg) * einzug + GAMMA_G * egT;
  const wk = (gFl + qFl + balkenEg) * einzug + egT;
  const auflager = (w: number) => {
    if (zweifeld) return Math.max(1.25 * w * lT, 0.375 * w * lT + w * kragT + (w * kragT * kragT) / (2 * lT));
    const Lges = g.laenge;
    const xL = g.stuetzenX[0];
    const xR = g.stuetzenX[g.stuetzenX.length - 1];
    const xc = g.x0 + Lges / 2;
    const rR = (w * Lges * (xc - xL)) / (xR - xL);
    return Math.max(rR, w * Lges - rR);
  };
  const nTreppe = treppeAmTraeger ? pTreppe * wirkungTraeger.anteil : treppeAmBalken ? pTreppe * wirkungBalken.anteil : 0;
  const stuetzenlastD0 = auflager(wd) + nTreppe;
  const stuetzenlastK = auflager(wk) + nTreppe / 1.45;

  const stuetze = bemesse(
    'stuetze', 'Stützen', t.holzStuetzen, t.stuetze, 'stuetze',
    (b) => {
      const lk = stuetzenLaenge(traeger.h, balken.h);
      const eg = b * b * 1e-6 * lk * wichte(t.holzStuetzen);
      return knicknachweis(t.holzStuetzen, b, lk, stuetzenlastD0 + GAMMA_G * eg);
    },
    (b) => [
      `Pendelstütze, Knicklänge = Stützenlänge ${stuetzenLaenge(traeger.h, balken.h).toFixed(2)} m (Kopf horizontal über Hausanker gehalten)`,
      `Größte Auflagerkraft N_Ed ≈ ${stuetzenlastD0.toFixed(1)} kN`,
      `Nutzungsklasse 3 (bewittert), b = ${b} mm`,
    ],
  );

  const lk = stuetzenLaenge(traeger.h, balken.h);
  const stuetzenlastD = stuetzenlastD0 + GAMMA_G * stuetze.b * stuetze.b * 1e-6 * lk * wichte(t.holzStuetzen);
  const fundamentSeite = Math.max(0.4, Math.ceil((Math.sqrt(stuetzenlastD / k.lasten.sohlwiderstand) + 1e-9) * 20) / 20);

  // Horizontale Verankerung: Holmlast auf freie Geländerlänge, verteilt auf Anker an Rück- und Seitenwand
  const freieLaenge = g.freieKanten.reduce((s, x) => s + x.laenge, 0);
  const wandRueck = g.x1 - Math.max(g.x0, 0);
  const ankerRueck = Math.max(2, Math.ceil(wandRueck / 1.0) + 1);
  const ankerAnzahl = ankerRueck + 2;
  const ankerKraftD = (GAMMA_Q * HOLMLAST * freieLaenge) / Math.min(ankerRueck, 4);

  return {
    lasten: L,
    balken,
    traeger,
    stuetze,
    stuetzenlastD,
    stuetzenlastK,
    fundamentSeite,
    fundamentTiefe: FUNDAMENT_TIEFE,
    treppenlastD: pTreppe,
    ankerAnzahl,
    ankerKraftD,
    ok: balken.ok && traeger.ok && stuetze.ok,
  };
}
