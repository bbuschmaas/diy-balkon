import { describe, expect, it } from 'vitest';
import { standardKonfiguration } from '../src/model/konfiguration';
import { berechneProjekt } from '../src/model/projekt';
import { biegenachweise, knicknachweis } from '../src/calc/statik';

describe('Statik-Grundformeln', () => {
  it('Biegung Einfeldträger stimmt mit Handrechnung überein', () => {
    // 80×160 C24, l = 3 m, ed = 2 kN/m → M = 2,25 kNm, W = 341333 mm³ → σ = 6,59 N/mm²; f_m,d = 0,8·24/1,3 = 14,77
    const n = biegenachweise('C24_FICHTE', 80, 160, { gk: 0.5, qk: 1, ed: 2, l: 3, krag: 0, wFaktor: 5 / 384, vFaktor: 0.5, mZusatz: 0, vZusatz: 0, nkl: 'nkl2' });
    const biegung = n.find((x) => x.name === 'Biegung')!;
    expect(biegung.eta).toBeCloseTo(6.592 / 14.769, 2);
  });
  it('Durchbiegung: 5ql⁴/384EI', () => {
    const n = biegenachweise('C24_FICHTE', 100, 200, { gk: 0, qk: 1, ed: 1, l: 4, krag: 0, wFaktor: 5 / 384, vFaktor: 0.5, mZusatz: 0, vZusatz: 0, nkl: 'nkl2' });
    // I = 66,67e6 mm⁴; w = 5·1·4000⁴/(384·11000·66,67e6) = 4,545 mm; Grenze 13,33 mm
    const w = n.find((x) => x.name === 'Durchbiegung w_inst')!;
    expect(w.eta).toBeCloseTo(4.545 / 13.333, 2);
  });
  it('Knicken: k_c sinkt mit Schlankheit', () => {
    const kurz = knicknachweis('D30_EICHE', 140, 1.0, 20)[0].eta;
    const lang = knicknachweis('D30_EICHE', 140, 3.0, 20)[0].eta;
    expect(lang).toBeGreaterThan(kurz);
  });
});

describe('Projekt Standardkonfiguration', () => {
  const p = berechneProjekt(standardKonfiguration());
  it('ist statisch nachgewiesen mit automatischen Querschnitten', () => {
    expect(p.statik.ok).toBe(true);
  });
  it('hat 4 Stützen und gültige Treppe vorne', () => {
    expect(p.grundriss.stuetzenX.length * p.grundriss.stuetzenZ.length).toBe(4);
    expect(p.treppe.gueltig).toBe(true);
    expect(p.treppe.steigung).toBeGreaterThan(0.16);
    expect(p.treppe.steigung).toBeLessThan(0.19);
  });
  it('Belag liegt 5 cm unter Schwelle', () => {
    expect(p.hoehen.belagOK(0)).toBeCloseTo(2.75, 5);
  });
  it('Materialliste hat eine positive Summe', () => {
    expect(p.material.summe).toBeGreaterThan(1000);
  });
});

describe('Treppenkanten', () => {
  it('hinten nur mit Überstand links ≥ Treppenbreite', () => {
    const k = standardKonfiguration();
    k.treppe.kante = 'hinten';
    expect(berechneProjekt(k).treppe.gueltig).toBe(false);
    k.balkon.laenge = 4.5;
    const p = berechneProjekt(k);
    expect(p.treppe.gueltig).toBe(true);
    expect(p.treppe.n).toEqual({ x: 0, z: -1 });
    // Treppe darf nicht vor die Rückwand (x > 0) ragen
    expect(p.treppe.start.x + p.treppe.breite).toBeLessThanOrEqual(1e-9);
  });
  it('rechts nur wenn Balkon tiefer als Nische', () => {
    const k = standardKonfiguration();
    k.treppe.kante = 'rechts';
    expect(berechneProjekt(k).treppe.gueltig).toBe(false);
    k.balkon.tiefe = 2.6;
    expect(berechneProjekt(k).treppe.gueltig).toBe(true);
  });
  it('Geländer spart die Treppenöffnung aus', () => {
    const p = berechneProjekt(standardKonfiguration());
    const vorne = p.gelaender.filter((x) => x.kante === 'vorne').reduce((s, x) => s + x.laenge, 0);
    expect(vorne).toBeCloseTo(3.5 - 0.9, 5);
  });
});

describe('Import', () => {
  it('ersetzt ungültige Auswahlwerte und füllt fehlende Felder auf', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    const k = normalisiere({ balkon: { laenge: 4, aufbau: 'B' }, tragwerk: { holzBelag: 'X', stuetzenAnzahl: '6' }, treppe: { kante: 'oben' } });
    expect(k.balkon.laenge).toBe(4);
    expect(k.balkon.aufbau).toBe('A');
    expect(k.tragwerk.holzBelag).toBe('D30_EICHE');
    expect(k.tragwerk.stuetzenAnzahl).toBe(6);
    expect(k.treppe.kante).toBe('vorne');
    expect(berechneProjekt(k).statik).toBeDefined();
  });

  it('6 Stützen und alle Aufbauten sind berechenbar', () => {
    for (const a of ['A', 'C', 'D'] as const) for (const n of [4, 6] as const) {
      const k = standardKonfiguration();
      k.balkon.aufbau = a; k.tragwerk.stuetzenAnzahl = n; k.balkon.laenge = 5;
      const p = berechneProjekt(k);
      expect(p.grundriss.stuetzenX.length).toBe(n / 2);
      expect(p.material.summe).toBeGreaterThan(0);
      expect(Number.isFinite(p.statik.traeger.etaMax)).toBe(true);
    }
  });
});
