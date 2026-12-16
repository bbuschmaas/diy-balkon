import { describe, expect, it } from 'vitest';
import { normalisiere, standardKonfiguration } from '../src/model/konfiguration';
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
    expect(p.hoehen.belagOK(0)).toBeCloseTo(3.05, 5);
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
    k.balkon.laenge = 5.0;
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
    k.balkon.tiefe = 3.0;
    expect(berechneProjekt(k).treppe.gueltig).toBe(true);
  });
  it('Geländer spart die Treppenöffnung aus', () => {
    const p = berechneProjekt(standardKonfiguration());
    const vorne = p.gelaender.filter((x) => x.kante === 'vorne').reduce((s, x) => s + x.laenge, 0);
    expect(vorne).toBeCloseTo(4.0 - 0.9, 5);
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
    for (const a of ['A', 'C', 'D', 'E', 'H'] as const) for (const n of [4, 6] as const) {
      const k = standardKonfiguration();
      k.balkon.aufbau = a; k.tragwerk.stuetzenAnzahl = n; k.balkon.laenge = 5;
      const p = berechneProjekt(k);
      expect(p.grundriss.stuetzenX.length).toBe(n / 2);
      expect(p.material.summe).toBeGreaterThan(0);
      expect(Number.isFinite(p.statik.traeger.etaMax)).toBe(true);
    }
  });
});

describe('Aufbauten E und H', () => {
  it('E: dicht, niedrig, ohne Stelzlager', () => {
    const k = standardKonfiguration();
    k.balkon.aufbau = 'E';
    const p = berechneProjekt(k);
    expect(p.hoehen.aufbauDicke).toBeCloseTo(0.0685, 4);
    expect(p.material.positionen.some((x) => x.bezeichnung.startsWith('Gummigranulat'))).toBe(true);
    expect(p.material.positionen.some((x) => x.bezeichnung.startsWith('Stelzlager'))).toBe(false);
  });

  it('H: Lichtdach ohne Untersicht, Warnung bei zu wenig Gefälle', () => {
    const k = standardKonfiguration();
    k.balkon.aufbau = 'H';
    k.balkon.untersichtVerkleidet = true;
    const p = berechneProjekt(k);
    expect(p.hoehen.untersichtDicke).toBe(0);
    expect(p.statik.lasten.gUntersicht).toBe(0);
    expect(p.material.positionen.some((x) => x.gruppe.startsWith('4 Untersicht'))).toBe(false);
    expect(p.material.positionen.some((x) => x.bezeichnung.startsWith('Polycarbonat'))).toBe(true);
    expect(p.hinweise.some((h) => h.stufe === 'warnung' && h.text.includes('Stegplatten'))).toBe(false);
    k.balkon.lichtdachGefaelleProzent = 5;
    expect(berechneProjekt(k).hinweise.some((h) => h.stufe === 'warnung' && h.text.includes('Stegplatten'))).toBe(true);
  });

  it('H: Lichtdach steiler als Gitterrost über Keil-Distanzleisten', () => {
    const k = standardKonfiguration();
    k.balkon.aufbau = 'H'; k.balkon.gefaelleProzent = 2; k.balkon.lichtdachGefaelleProzent = 9; k.balkon.tiefe = 1.5;
    const h = berechneProjekt(k).hoehen;
    expect(h.balkenGefaelle).toBeCloseTo(0.09, 9);
    expect(h.keil(1.5)).toBeCloseTo(0.105, 9);
    expect(h.belagOK(0) - h.belagOK(1.5)).toBeCloseTo(0.03, 9);
    expect(h.balkenOK(0) - h.balkenOK(1.5)).toBeCloseTo(0.135, 9);
    expect(h.schichtOK(2, 1.5) - h.schichtDicke(2, 1.5)).toBeCloseTo(h.balkenOK(1.5), 9);
    expect(h.wasserVorne).toBeCloseTo(h.balkenOK(1.5) + 0.016, 9);
    for (const tiefe of [0.95, 1.2, 1.5]) {
      const hh = berechneProjekt({ ...k, balkon: { ...k.balkon, tiefe } }).hoehen;
      const z1 = berechneProjekt({ ...k, balkon: { ...k.balkon, tiefe } }).grundriss.z1;
      expect(hh.belagOK(z1) - hh.konsoleVorne - 0.015).toBeGreaterThan(hh.wasserVorne + 0.02);
    }
    const ohneKeil = berechneProjekt({ ...k, balkon: { ...k.balkon, aufbau: 'E' } }).hoehen;
    expect(ohneKeil.balkenGefaelle).toBeCloseTo(0.02, 9);
    expect(ohneKeil.keil(1.5)).toBe(0);
    expect(ohneKeil.konsoleVorne).toBeCloseTo(0.135, 9);
  });

  it('Import akzeptiert E und H', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    expect(normalisiere({ balkon: { aufbau: 'H' } }).balkon.aufbau).toBe('H');
    expect(normalisiere({ balkon: { aufbau: 'E' } }).balkon.aufbau).toBe('E');
  });
});

describe('Review-Fixes', () => {
  it('automatische Querschnitte sind auf der gezeichneten Geometrie nachgewiesen', async () => {
    const { berechneStatik } = await import('../src/calc/statik');
    for (const tiefe of [2.5, 2.7, 2.9, 3.1, 3.3]) {
      const k = standardKonfiguration();
      k.balkon.tiefe = tiefe;
      const p = berechneProjekt(k);
      const fix = structuredClone(k);
      fix.tragwerk.balken = { auto: false, b: p.statik.balken.b, h: p.statik.balken.h };
      fix.tragwerk.traeger = { auto: false, b: p.statik.traeger.b, h: p.statik.traeger.h };
      const s = berechneStatik(fix, p.grundriss, p.treppe, () => 2.2);
      expect(s.balken.etaMax).toBeCloseTo(p.statik.balken.etaMax, 6);
      expect(s.traeger.etaMax).toBeCloseTo(p.statik.traeger.etaMax, 6);
    }
  });

  it('zu große Einrückungen werden gekappt und gemeldet', () => {
    const k = standardKonfiguration();
    k.tragwerk.einrueckLinks = 1.5; k.tragwerk.einrueckRechts = 1.5; k.balkon.laenge = 2.0;
    const p = berechneProjekt(k);
    expect(p.grundriss.spannweiteTraeger).toBeGreaterThan(0.49);
    expect(p.hinweise.some((h) => h.text.includes('Einrückungen'))).toBe(true);
  });

  it('gekappte Einrückung rechts meldet Kollision mit der Nischenwand', () => {
    const k = standardKonfiguration();
    k.tragwerk.einrueckLinks = 30; k.tragwerk.einrueckRechts = 0.5;
    const p = berechneProjekt(k);
    expect(p.hinweise.some((h) => h.stufe === 'fehler' && h.text.includes('Nischenwand'))).toBe(true);
  });

  it('Einzellast: Hebel und Auflageranteil', async () => {
    const { einzellastWirkung } = await import('../src/calc/statik');
    expect(einzellastWirkung(1, [0, 4])).toEqual({ hebel: 0.75, anteil: 0.75, amKragarm: false, abstand: 1 });
    const krag = einzellastWirkung(-0.5, [0, 2]);
    expect(krag.hebel).toBeCloseTo(0.5);
    expect(krag.anteil).toBeCloseTo(1.25);
    expect(krag.amKragarm).toBe(true);
  });

  it('Treppe hinten zwischen den Stützen nutzt ihren tatsächlichen Hebel', () => {
    const k = standardKonfiguration();
    k.balkon.laenge = 5.5; k.treppe.kante = 'hinten'; k.treppe.position = 0.9; k.tragwerk.einrueckLinks = 0.3;
    const p = berechneProjekt(k);
    expect(p.treppe.gueltig).toBe(true);
    const z = p.statik.traeger.system.join(' ');
    expect(z).toContain('Treppenauflager hinten');
    expect(z).not.toContain('Kragarm, ');
  });

  it('Treppenlast fließt in die Durchbiegung ein', async () => {
    const { biegenachweise } = await import('../src/calc/statik');
    const basis = { gk: 0.5, qk: 1, ed: 2, l: 3, krag: 0, wFaktor: 5 / 384, vFaktor: 0.5, mZusatz: 0, vZusatz: 0, nkl: 'nkl2' as const };
    const ohne = biegenachweise('C24_FICHTE', 80, 160, basis).find((x) => x.name === 'Durchbiegung w_inst')!.eta;
    const mit = biegenachweise('C24_FICHTE', 80, 160, { ...basis, pQk: 2 }).find((x) => x.name === 'Durchbiegung w_inst')!.eta;
    expect(mit).toBeGreaterThan(ohne);
    const amRand = biegenachweise('C24_FICHTE', 80, 160, { ...basis, pQk: 2, pAbstand: 0.2 }).find((x) => x.name === 'Durchbiegung w_inst')!.eta;
    expect(amRand).toBeGreaterThan(ohne);
    expect(amRand).toBeLessThan(mit);
  });

  it('manueller Träger flacher als eingehängte Balken fällt durch', () => {
    const k = standardKonfiguration();
    k.tragwerk.balken = { auto: false, b: 80, h: 200 };
    k.tragwerk.traeger = { auto: false, b: 200, h: 160 };
    const p = berechneProjekt(k);
    expect(p.statik.traeger.nachweise.find((n) => n.name === 'Balken eingehängt')!.eta).toBeGreaterThan(1);
    expect(p.statik.ok).toBe(false);
  });

  it('Import ersetzt nicht-numerische Werte', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    const { begrenzeAufFormular } = await import('../src/ui/felder');
    const k = begrenzeAufFormular(normalisiere({ balkon: { laenge: 'abc', tiefe: '2', untersichtVerkleidet: 'ja' }, haus: { hoeheOG: null }, treppe: { position: 99 } }));
    expect(k.balkon.laenge).toBe(4.0);
    expect(k.balkon.tiefe).toBe(2);
    expect(k.balkon.untersichtVerkleidet).toBe(true);
    expect(k.haus.hoeheOG).toBe(3.1);
    expect(k.treppe.position).toBe(7);
    const p = berechneProjekt(k);
    expect(Number.isFinite(p.grundriss.flaeche) && Number.isFinite(p.material.summe) && Number.isFinite(p.statik.traeger.etaMax)).toBe(true);
  });

  it('Import begrenzt Querschnitte und Preise', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    const k = normalisiere({ tragwerk: { balken: { auto: false, b: 60, h: -100 } }, preise: { 'beton.m3': '"><img src=x onerror=alert(1)>', fremd: 5 } });
    expect(k.tragwerk.balken.h).toBe(40);
    expect(typeof k.preise['beton.m3']).toBe('number');
    expect('fremd' in k.preise).toBe(false);
    expect(berechneProjekt(k).material.positionen.every((x) => x.menge >= 0)).toBe(true);
  });
});

describe('Review-Fixes E/H', () => {
  it('Gefälle bis 10 % importierbar (H braucht ≥ 9 %)', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    expect(normalisiere({ balkon: { gefaelleProzent: 9 } }).balkon.gefaelleProzent).toBe(9);
  });

  it('H: Balken in Lichtdach-Neigung länger, Keilbohle mit Schnittzugabe', () => {
    const k = standardKonfiguration();
    k.balkon.aufbau = 'H'; k.balkon.tiefe = 2.5; k.balkon.lichtdachGefaelleProzent = 20;
    const laenge = (kk: typeof k) => Number(berechneProjekt(kk).material.positionen.find((x) => x.bezeichnung.startsWith('Balken '))!.bezeichnung.match(/L = ([\d.]+)/)![1]);
    const lH = laenge(k);
    k.balkon.lichtdachGefaelleProzent = 0;
    expect(lH).toBeGreaterThan(laenge(k));
    k.balkon.tiefe = 1.5; k.balkon.lichtdachGefaelleProzent = 9;
    const keil = berechneProjekt(k).material.positionen.find((x) => x.bezeichnung.startsWith('Bohle für Keil'))!;
    expect(keil.bezeichnung).toContain('60×195 mm');
  });

  it('E: Plattenmenge deckt Raster auch bei Teilplatten', () => {
    const k = standardKonfiguration();
    k.balkon.aufbau = 'E'; k.balkon.laenge = 3.5; k.balkon.tiefe = 1.35;
    const pos = berechneProjekt(k).material.positionen.find((x) => x.bezeichnung.startsWith('Gummigranulat'))!;
    expect(pos.menge).toBeCloseTo(21 * 0.25, 6);
  });
});

describe('Bestand aus Hausskizze', () => {
  it('ältere Exporte ohne Türabstände behalten mittige Türen', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    const k = normalisiere({ haus: { nischeBreite: 3.5, nischeTiefe: 1.5, tuerRueckBreite: 1.51, tuerRechtsBreite: 0.76 } });
    expect(k.haus.tuerRueckAbstand).toBeCloseTo((3.5 - 1.51) / 2, 5);
    expect(k.haus.tuerRechtsAbstand).toBeCloseTo((1.5 - 0.76) / 2, 5);
  });
  it('ältere Exporte mit Zahlen als Text behalten mittige Türen', async () => {
    const { normalisiere } = await import('../src/model/konfiguration');
    const k = normalisiere({ haus: { nischeBreite: '3.5', tuerRueckBreite: '1.51' } });
    expect(k.haus.tuerRueckAbstand).toBeCloseTo((3.5 - 1.51) / 2, 5);
  });
  it('Standard: Nische 4,00 × 2,00 m, Tür mittig, OG 3,10 m', () => {
    const k = standardKonfiguration();
    expect(k.haus.nischeBreite).toBe(4.0);
    expect(k.haus.nischeTiefe).toBe(2.0);
    expect(k.haus.hoeheOG).toBe(3.1);
    expect(k.haus.tuerRueckAbstand + k.haus.tuerRueckBreite / 2).toBeCloseTo(k.haus.nischeBreite / 2, 5);
  });
  it('Standard: Treppe trifft weder Baum noch Fallrohr-Stütze', () => {
    const p = berechneProjekt(standardKonfiguration());
    expect(p.hinweise.some((h) => /Baum|neben dem Fallrohr/.test(h.text))).toBe(false);
    expect(p.hinweise.some((h) => /Fallrohr .* läuft durch die Balkonebene/.test(h.text))).toBe(true);
  });
  it('Treppe vorne links trifft den Baum', () => {
    const k = standardKonfiguration();
    k.treppe.position = 0;
    expect(berechneProjekt(k).hinweise.some((h) => h.stufe === 'fehler' && /Baum/.test(h.text))).toBe(true);
  });
  it('Stütze direkt am Fallrohr wird gemeldet', () => {
    const k = standardKonfiguration();
    k.tragwerk.einrueckLinks = 0.25;
    expect(berechneProjekt(k).hinweise.some((h) => /neben dem Fallrohr/.test(h.text))).toBe(true);
  });
  it('Treppe hinten läuft am Fenster der linken Hauswand vorbei', () => {
    const k = standardKonfiguration();
    k.balkon.laenge = 5.0;
    k.treppe.kante = 'hinten';
    expect(berechneProjekt(k).hinweise.some((h) => /EG-Fenster/.test(h.text))).toBe(true);
  });
});

describe('Speicherstände vor dem Aufmaß', () => {
  it('erkennt alte Stände und ersetzt nur die Hausmaße', async () => {
    const { vorAufmass, aufAufmass } = await import('../src/ui/speicher');
    const { normalisiere } = await import('../src/model/konfiguration');
    const alt = { haus: { nischeBreite: 3.5, nischeTiefe: 1.5, hoeheOG: 2.8 }, balkon: { laenge: 3.5, tiefe: 1.5 } };
    expect(vorAufmass(alt)).toBe(true);
    expect(vorAufmass(standardKonfiguration())).toBe(false);
    const k = normalisiere(aufAufmass(alt));
    expect(k.haus.nischeBreite).toBe(4.0);
    expect(k.haus.nischeTiefe).toBe(2.0);
    expect(k.balkon.laenge).toBe(3.5);
  });
  it('erkennt alte Stände, die schon mit fallrohrX zurückgeschrieben wurden', async () => {
    const { vorAufmass } = await import('../src/ui/speicher');
    expect(vorAufmass({ haus: { nischeBreite: 3.5, nischeTiefe: 1.5, fallrohrX: 0.25 } })).toBe(true);
    expect(vorAufmass({ haus: { nischeBreite: 3.8, nischeTiefe: 1.5, fallrohrX: 0.25 } })).toBe(false);
  });
});

describe('Wendeltreppe (verzinkter Bausatz)', () => {
  const wendel = (f?: (k: ReturnType<typeof standardKonfiguration>) => void) => {
    const k = standardKonfiguration();
    k.treppe.art = 'wendel';
    f?.(k);
    return berechneProjekt(k);
  };
  it('gerade Treppe bleibt Standard', () => {
    const p = berechneProjekt(standardKonfiguration());
    expect(p.treppe.art).toBe('gerade');
    expect(p.treppe.wendel).toBeUndefined();
  });
  it('Standard Ø 1,60 m: realistische Steigung, Auftritt und Kopfhöhe', () => {
    const p = wendel();
    const t = p.treppe, w = t.wendel!;
    expect(t.gueltig).toBe(true);
    expect(t.breite).toBeCloseTo(1.6);
    expect(t.steigung).toBeGreaterThan(0.17);
    expect(t.steigung).toBeLessThanOrEqual(0.21);
    expect(t.auftritt).toBeGreaterThan(0.2);
    expect(w.durchgangshoehe).toBeGreaterThanOrEqual(2.0);
    expect(w.stufen).toHaveLength(t.steigungen - 1);
    expect(w.stufen[0].y).toBeCloseTo(t.yOben - t.steigung);
    expect(Object.values(w).flat().filter((v) => typeof v === 'number').every(Number.isFinite)).toBe(true);
  });
  it('Kreis liegt vor der Balkonkante und tangiert sie mit kleinem Spalt', () => {
    const p = wendel();
    const w = p.treppe.wendel!;
    expect(w.mitte.z - w.radius).toBeGreaterThan(p.grundriss.z1);
    expect(w.mitte.z - w.radius - p.grundriss.z1).toBeLessThan(0.05);
    expect(w.mitte.x + w.radius).toBeLessThanOrEqual(p.grundriss.x1 + 1e-9);
  });
  it('Geländeröffnung entspricht der Austrittsbreite, nicht dem Durchmesser', () => {
    const p = wendel();
    const vorne = p.gelaender.filter((a) => a.kante === 'vorne');
    const offen = p.grundriss.laenge - vorne.reduce((s, a) => s + a.laenge, 0);
    expect(offen).toBeGreaterThanOrEqual(0.6);
    expect(offen).toBeLessThan(0.95);
  });
  it('lastet nicht auf dem Balkon (Spindel mit eigenem Fundament)', () => {
    expect(wendel().statik.treppenlastD).toBe(0);
  });
  it('Materialliste enthält den Bausatz mit Durchmesser', () => {
    const p = wendel((k) => { k.treppe.wendelDurchmesser = 1.8; });
    const pos = p.material.positionen.find((m) => m.bezeichnung.startsWith('Spindeltreppe'));
    expect(pos?.bezeichnung).toContain('Ø 180 cm');
    expect(pos!.einzelpreis).toBeGreaterThan(2000);
    expect(p.material.positionen.some((m) => m.bezeichnung.startsWith('Stahltreppe'))).toBe(false);
  });
  it('kleiner Durchmesser und viele Stufen je Umdrehung warnen', () => {
    const p = wendel((k) => { k.treppe.wendelDurchmesser = 1.2; k.treppe.wendelStufenJeUmdrehung = 16; });
    expect(p.hinweise.some((h) => h.stufe === 'warnung' && h.text.includes('Auftritt'))).toBe(true);
    expect(p.hinweise.some((h) => h.stufe === 'warnung' && h.text.includes('Laufbreite'))).toBe(true);
  });
  it('wenige Stufen je Umdrehung unterschreiten die Kopfhöhe', () => {
    const p = wendel((k) => { k.treppe.wendelStufenJeUmdrehung = 10; });
    expect(p.treppe.wendel!.durchgangshoehe).toBeLessThan(2.0);
    expect(p.hinweise.some((h) => h.text.includes('Kopfhöhe'))).toBe(true);
  });
  it('ohne Überdeckung (≤ 1 Umdrehung) keine Kopfhöhen-Warnung', () => {
    const p = wendel((k) => { k.treppe.wendelStufenJeUmdrehung = 16; });
    expect(p.treppe.wendel!.ueberdeckt).toBe(false);
    expect(p.hinweise.some((h) => h.text.includes('Kopfhöhe'))).toBe(false);
  });
  it('genau eine Umdrehung Stufen: Austrittsblech außerhalb des Kreises überdeckt nicht', () => {
    const p = wendel((k) => { k.treppe.wendelStufenJeUmdrehung = 15; });
    expect(p.treppe.wendel!.stufen.length).toBe(15);
    expect(p.treppe.wendel!.ueberdeckt).toBe(false);
    expect(p.hinweise.some((h) => h.text.includes('Kopfhöhe'))).toBe(false);
  });
  it('Drehrichtung spiegelt die Stufenfolge', () => {
    const r = wendel().treppe.wendel!, l = wendel((k) => { k.treppe.wendelDrehung = 'links'; }).treppe.wendel!;
    expect(r.stufen[1].w0).toBeLessThan(r.stufen[0].w0);
    expect(l.stufen[1].w0).toBeGreaterThan(l.stufen[0].w0);
  });
  it('Wendeltreppe links vorne am Baum wird gemeldet', () => {
    const p = wendel((k) => { k.treppe.position = 0; k.balkon.tiefe = 3.0; k.treppe.kante = 'vorne'; k.haus.baumAbstand = 0.3; });
    expect(p.hinweise.some((h) => h.text.includes('Baum'))).toBe(true);
  });
  it('alte Speicherstände ohne Treppenart bleiben gerade, Durchmesser wird begrenzt', () => {
    const roh = JSON.parse(JSON.stringify(standardKonfiguration()));
    delete roh.treppe.art;
    roh.treppe.wendelDurchmesser = 5;
    const k = normalisiere(roh);
    expect(k.treppe.art).toBe('gerade');
    expect(k.treppe.wendelDurchmesser).toBe(2.2);
  });
});
