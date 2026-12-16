/** Alle Längen in Metern, sofern nicht anders angegeben. Querschnitte in Millimetern. */

export type AufbauId = 'A' | 'C' | 'D' | 'E' | 'H';
export type HolzartId = 'C24_FICHTE' | 'GL24H_FICHTE' | 'D30_EICHE' | 'C24_LAERCHE' | 'C24_DOUGLASIE';
export type Kante = 'vorne' | 'links' | 'hinten' | 'rechts';
export type Balkenlage = 'aufgelegt' | 'eingehaengt';
export type Treppenart = 'gerade' | 'wendel';
/** Drehsinn beim Hinaufgehen, von oben gesehen. */
export type Drehrichtung = 'rechts' | 'links';

export interface Querschnitt {
  /** true: das Tool wählt den kleinsten ausreichenden Standardquerschnitt. */
  auto: boolean;
  b: number;
  h: number;
}

export interface Konfiguration {
  version: 1;
  name: string;
  haus: {
    /** Länge der Rückwand der Nische (Hauptwand mit breiter Tür). */
    nischeBreite: number;
    /** Länge der rechten Nischenwand (mit schmaler Tür, Hauptzugang). */
    nischeTiefe: number;
    /** Fertiger Fußboden OG über Terrasse. */
    hoeheOG: number;
    /** Oberkante Türschwelle außen über fertigem Fußboden OG. */
    schwelleUeberFFB: number;
    tuerRechtsBreite: number;
    tuerRueckBreite: number;
    /** Abstand der Tür in der Rückwand (linke Kante) von der linken Nischenecke. */
    tuerRueckAbstand: number;
    /** Abstand der Haupttür (Kante zur Rückwand) von der Rückwand. */
    tuerRechtsAbstand: number;
    tuerHoehe: number;
    /** Fallrohr an der Rückwand: Mitte, gemessen von der linken Nischenecke. */
    fallrohrX: number;
    /** Bestehende Terrasse: Tiefe ab Rückwand (Breite = Rückwand). */
    terrasseTiefe: number;
    /** Baum vor der Terrasse in Flucht der linken Nischenecke: Abstand Terrassenkante bis Stamm. */
    baumAbstand: number;
  };
  balkon: {
    laenge: number;
    tiefe: number;
    gefaelleProzent: number;
    /** Mindestabstand Belag-Oberkante unter Türschwelle. */
    abstandSchwelle: number;
    aufbau: AufbauId;
    untersichtVerkleidet: boolean;
    /** Nur Aufbau H: Neigung der Stegplatten; Mehrneigung über Keil-Distanzleisten. */
    lichtdachGefaelleProzent: number;
  };
  tragwerk: {
    balkenlage: Balkenlage;
    stuetzenAnzahl: 4 | 6;
    einrueckLinks: number;
    einrueckRechts: number;
    einrueckVorne: number;
    einrueckHinten: number;
    kopfbaender: boolean;
    balkenAbstand: number;
    holzStuetzen: HolzartId;
    holzTraeger: HolzartId;
    holzBalken: HolzartId;
    holzBelag: HolzartId;
    holzVerkleidung: HolzartId;
    stuetze: Querschnitt;
    traeger: Querschnitt;
    balken: Querschnitt;
  };
  treppe: {
    art: Treppenart;
    kante: Kante;
    /** Abstand der Treppe vom Anfang der Kante (links bzw. hinten bzw. vom Haus weg). */
    position: number;
    breite: number;
    /** Höhe des Geländes am Treppenfuß über Terrasse. */
    gelaendeHoehe: number;
    /** Wendeltreppe (Spindeltreppe): Außendurchmesser. */
    wendelDurchmesser: number;
    wendelDrehung: Drehrichtung;
    /** Stufen je voller Umdrehung (Teilung); bestimmt Auftritt und Kopfhöhe. */
    wendelStufenJeUmdrehung: number;
  };
  gelaender: {
    hoehe: number;
    /** Lichter Abstand der Stäbe. */
    stabAbstand: number;
  };
  lasten: {
    nutzlast: number;
    schnee: number;
    /** Bemessungswert Sohlwiderstand Boden kN/m². */
    sohlwiderstand: number;
  };
  preise: Record<string, number>;
}

export const STANDARD_PREISE: Record<string, number> = {
  'holz.C24_FICHTE': 750,
  'holz.GL24H_FICHTE': 1000,
  'holz.D30_EICHE': 1800,
  'holz.C24_LAERCHE': 1300,
  'holz.C24_DOUGLASIE': 1100,
  'faktor.dielen': 1.6,
  'stuetzenfuss.verzinkt': 45,
  'stuetzenfuss.edelstahl': 140,
  'beton.m3': 220,
  'schalrohr.stk': 15,
  'balkenschuh.stk': 5,
  'schrauben.edelstahl.pauschal': 150,
  'schrauben.verzinkt.pauschal': 80,
  'schalung3s.m2': 38,
  'epdm.m2': 18,
  'epdmKleber.m2': 6,
  'klemmleiste.m': 12,
  'schutzmatte.m2': 8,
  'stelzlager.stk': 4,
  'unterkonstruktionAlu.m': 12,
  'aluDielen.m2': 110,
  'aluWandprofil.m': 25,
  'trapezblech.m2': 18,
  'lattung.m': 3,
  'rinne.m': 15,
  'rinnenhalter.stk': 4,
  'fallrohr.m': 12,
  'rinnenstutzen.stk': 25,
  'mauerwerksanker.stk': 35,
  'gelaender.m': 220,
  'treppe.grund': 600,
  'treppe.steigung': 110,
  'wendel.grund': 900,
  'wendel.steigung': 160,
  'oel.m2': 6,
  'gummiplatten.m2': 32,
  'randprofil.m': 9,
  'stegplatten.m2': 35,
  'aluSprosse.m': 14,
  'gitterrost.m2': 95,
  'gitterrostklemme.stk': 3,
};

export function standardKonfiguration(): Konfiguration {
  return {
    version: 1,
    name: 'Standard 4,0 × 2,0 m – Treppe vorne',
    haus: {
      nischeBreite: 4.0,
      nischeTiefe: 2.0,
      hoeheOG: 3.1,
      schwelleUeberFFB: 0.0,
      tuerRechtsBreite: 0.88,
      tuerRueckBreite: 1.88,
      tuerRueckAbstand: 1.06,
      tuerRechtsAbstand: 0.42,
      tuerHoehe: 2.2,
      fallrohrX: 0.25,
      terrasseTiefe: 3.5,
      baumAbstand: 1.4,
    },
    balkon: {
      laenge: 4.0,
      tiefe: 2.0,
      gefaelleProzent: 2,
      abstandSchwelle: 0.05,
      aufbau: 'A',
      untersichtVerkleidet: true,
      lichtdachGefaelleProzent: 9,
    },
    tragwerk: {
      balkenlage: 'eingehaengt',
      stuetzenAnzahl: 4,
      einrueckLinks: 0.5,
      einrueckRechts: 0.15,
      einrueckVorne: 0.3,
      einrueckHinten: 0.15,
      kopfbaender: false,
      balkenAbstand: 0.5,
      holzStuetzen: 'D30_EICHE',
      holzTraeger: 'C24_FICHTE',
      holzBalken: 'C24_FICHTE',
      holzBelag: 'D30_EICHE',
      holzVerkleidung: 'D30_EICHE',
      stuetze: { auto: true, b: 140, h: 140 },
      traeger: { auto: true, b: 120, h: 240 },
      balken: { auto: true, b: 80, h: 160 },
    },
    treppe: { art: 'gerade', kante: 'vorne', position: 2.85, breite: 0.9, gelaendeHoehe: 0, wendelDurchmesser: 1.6, wendelDrehung: 'rechts', wendelStufenJeUmdrehung: 12 },
    gelaender: { hoehe: 1.0, stabAbstand: 0.1 },
    lasten: { nutzlast: 4.0, schnee: 0.85, sohlwiderstand: 200 },
    preise: { ...STANDARD_PREISE },
  };
}

/** Ergänzt fehlende Felder (z. B. aus älteren JSON-Exporten) mit Standardwerten. */
const HOLZ_IDS: HolzartId[] = ['C24_FICHTE', 'GL24H_FICHTE', 'D30_EICHE', 'C24_LAERCHE', 'C24_DOUGLASIE'];

export const QS_MIN = 40;
export const QS_MAX_B = 400;
export const QS_MAX_H = 600;

export function begrenze(wert: unknown, min: number, max: number, std: number): number {
  const v = Number(wert);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : std;
}

function erlaubt<T>(wert: unknown, liste: readonly T[], std: T): T {
  return liste.includes(wert as T) ? (wert as T) : std;
}

/** Exporte ohne Türabstände hatten beide Türen mittig in ihrer Wand. */
function alteTuerLagen(h: Partial<Konfiguration['haus']> | undefined): Partial<Konfiguration['haus']> {
  if (!h) return {};
  const std = standardKonfiguration().haus;
  const zahl = (v: unknown, d: number) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) ? n : d; };
  const out: Partial<Konfiguration['haus']> = {};
  if (h.tuerRueckAbstand === undefined) out.tuerRueckAbstand = Math.max(0, (zahl(h.nischeBreite, std.nischeBreite) - zahl(h.tuerRueckBreite, std.tuerRueckBreite)) / 2);
  if (h.tuerRechtsAbstand === undefined) out.tuerRechtsAbstand = Math.max(0, (zahl(h.nischeTiefe, std.nischeTiefe) - zahl(h.tuerRechtsBreite, std.tuerRechtsBreite)) / 2);
  return out;
}

/** Ältere oder unvollständige JSON-Exporte mit Standardwerten auffüllen und ungültige Auswahlwerte ersetzen. */
export function normalisiere(roh: unknown): Konfiguration {
  const std = standardKonfiguration();
  const r = (roh ?? {}) as Partial<Konfiguration>;
  const k: Konfiguration = {
    ...std,
    ...r,
    version: 1,
    haus: { ...std.haus, ...alteTuerLagen(r.haus), ...(r.haus ?? {}) },
    balkon: { ...std.balkon, ...(r.balkon ?? {}) },
    tragwerk: {
      ...std.tragwerk,
      ...(r.tragwerk ?? {}),
      stuetze: { ...std.tragwerk.stuetze, ...(r.tragwerk?.stuetze ?? {}) },
      traeger: { ...std.tragwerk.traeger, ...(r.tragwerk?.traeger ?? {}) },
      balken: { ...std.tragwerk.balken, ...(r.tragwerk?.balken ?? {}) },
    },
    treppe: { ...std.treppe, ...(r.treppe ?? {}) },
    gelaender: { ...std.gelaender, ...(r.gelaender ?? {}) },
    lasten: { ...std.lasten, ...(r.lasten ?? {}) },
    preise: { ...STANDARD_PREISE, ...(r.preise ?? {}) },
  };
  // Zahlen und Schalter typprüfen: Unbrauchbare Werte (z. B. "abc") durch den Standard ersetzen.
  for (const bereich of ['haus', 'balkon', 'tragwerk', 'treppe', 'gelaender', 'lasten'] as const) {
    const ziel = k[bereich] as unknown as Record<string, unknown>;
    const vorgabe = std[bereich] as unknown as Record<string, unknown>;
    for (const [key, s] of Object.entries(vorgabe)) {
      if (typeof s === 'number') { const v = Number(ziel[key]); ziel[key] = ziel[key] !== null && ziel[key] !== '' && Number.isFinite(v) ? v : s; }
      else if (typeof s === 'boolean') ziel[key] = typeof ziel[key] === 'boolean' ? ziel[key] : s;
    }
  }
  const t = k.tragwerk;
  k.balkon.aufbau = erlaubt(k.balkon.aufbau, ['A', 'C', 'D', 'E', 'H'] as const, std.balkon.aufbau);
  k.treppe.art = erlaubt(k.treppe.art, ['gerade', 'wendel'] as const, std.treppe.art);
  k.treppe.wendelDrehung = erlaubt(k.treppe.wendelDrehung, ['rechts', 'links'] as const, std.treppe.wendelDrehung);
  k.treppe.wendelDurchmesser = Math.min(2.2, Math.max(1.2, k.treppe.wendelDurchmesser));
  k.treppe.wendelStufenJeUmdrehung = Math.min(16, Math.max(10, Math.round(k.treppe.wendelStufenJeUmdrehung)));
  k.treppe.kante = erlaubt(k.treppe.kante, ['vorne', 'links', 'hinten', 'rechts'] as const, std.treppe.kante);
  t.stuetzenAnzahl = erlaubt(Number(t.stuetzenAnzahl), [4, 6] as const, std.tragwerk.stuetzenAnzahl);
  t.balkenlage = erlaubt(t.balkenlage, ['aufgelegt', 'eingehaengt'] as const, std.tragwerk.balkenlage);
  for (const f of ['holzStuetzen', 'holzTraeger', 'holzBalken', 'holzBelag', 'holzVerkleidung'] as const) t[f] = erlaubt(t[f], HOLZ_IDS, std.tragwerk[f]);
  if (typeof k.name !== 'string' || !k.name.trim()) k.name = std.name;
  for (const q of [t.stuetze, t.traeger, t.balken]) {
    q.auto = q.auto !== false;
    q.b = begrenze(q.b, QS_MIN, QS_MAX_B, 100);
    q.h = begrenze(q.h, QS_MIN, QS_MAX_H, 200);
  }
  k.preise = Object.fromEntries(Object.keys(STANDARD_PREISE).map((key) => {
    const v = Number((r.preise as Record<string, unknown> | undefined)?.[key]);
    return [key, Number.isFinite(v) && v >= 0 ? v : STANDARD_PREISE[key]];
  }));
  return k;
}
