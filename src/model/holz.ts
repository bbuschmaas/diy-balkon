import type { HolzartId } from './konfiguration';

export interface Holzart {
  id: HolzartId;
  name: string;
  klasse: string;
  /** Festigkeiten und Steifigkeiten in N/mm² (EN 338 / EN 14080). */
  fmk: number;
  fvk: number;
  fc0k: number;
  e0mean: number;
  e005: number;
  /** Mittlere Rohdichte kg/m³ (für Eigengewicht). */
  rhoMean: number;
  brettschicht: boolean;
  /** Dauerhaftigkeitsklasse Kernholz nach EN 350 (1 sehr dauerhaft … 5 nicht dauerhaft). */
  dauerhaftigkeit: number;
  gerbsaeure: boolean;
  farbe: string;
}

export const HOLZARTEN: Record<HolzartId, Holzart> = {
  C24_FICHTE: { id: 'C24_FICHTE', name: 'Fichte KVH', klasse: 'C24', fmk: 24, fvk: 4.0, fc0k: 21, e0mean: 11000, e005: 7400, rhoMean: 420, brettschicht: false, dauerhaftigkeit: 4, gerbsaeure: false, farbe: '#e3c58f' },
  GL24H_FICHTE: { id: 'GL24H_FICHTE', name: 'Fichte BSH', klasse: 'GL24h', fmk: 24, fvk: 3.5, fc0k: 24, e0mean: 11500, e005: 9600, rhoMean: 420, brettschicht: true, dauerhaftigkeit: 4, gerbsaeure: false, farbe: '#e8cc98' },
  D30_EICHE: { id: 'D30_EICHE', name: 'Eiche', klasse: 'D30', fmk: 30, fvk: 3.9, fc0k: 24, e0mean: 11000, e005: 9200, rhoMean: 690, brettschicht: false, dauerhaftigkeit: 2, gerbsaeure: true, farbe: '#a87b4f' },
  C24_LAERCHE: { id: 'C24_LAERCHE', name: 'Lärche', klasse: 'C24', fmk: 24, fvk: 4.0, fc0k: 21, e0mean: 11000, e005: 7400, rhoMean: 590, brettschicht: false, dauerhaftigkeit: 3, gerbsaeure: false, farbe: '#c98d5a' },
  C24_DOUGLASIE: { id: 'C24_DOUGLASIE', name: 'Douglasie', klasse: 'C24', fmk: 24, fvk: 4.0, fc0k: 21, e0mean: 11000, e005: 7400, rhoMean: 530, brettschicht: false, dauerhaftigkeit: 3, gerbsaeure: false, farbe: '#c4835a' },
};

/** Wichte in kN/m³. */
export function wichte(id: HolzartId): number {
  return (HOLZARTEN[id].rhoMean * 9.81) / 1000;
}

const KVH_QUERSCHNITTE: [number, number][] = [
  [60, 120], [60, 140], [60, 160], [60, 180], [60, 200], [60, 240],
  [80, 120], [80, 140], [80, 160], [80, 180], [80, 200], [80, 240],
  [100, 100], [100, 120], [100, 160], [100, 200], [100, 240],
  [120, 120], [120, 160], [120, 200], [120, 240],
  [140, 140], [140, 200], [140, 240], [160, 160], [160, 200], [160, 240], [200, 200],
];
const BSH_QUERSCHNITTE: [number, number][] = [
  [100, 200], [100, 240], [100, 280], [120, 200], [120, 240], [120, 280], [120, 320],
  [140, 240], [140, 280], [140, 320], [140, 360], [160, 280], [160, 320], [160, 360], [160, 400], [200, 400],
];

/** Standardquerschnitte, aufsteigend nach Fläche, bei gleicher Fläche nach Höhe. */
export function standardQuerschnitte(id: HolzartId, art: 'stuetze' | 'biegetraeger'): [number, number][] {
  let liste = HOLZARTEN[id].brettschicht ? [...BSH_QUERSCHNITTE, ...KVH_QUERSCHNITTE.filter(([b, h]) => b === h)] : KVH_QUERSCHNITTE;
  if (art === 'stuetze') liste = liste.filter(([b, h]) => b === h && b >= 120);
  return [...liste].sort((a, c) => a[0] * a[1] - c[0] * c[1] || a[1] - c[1]);
}
