import type { HolzartId, Konfiguration } from '../model/konfiguration';
import { HOLZARTEN } from '../model/holz';
import { mitUntersicht, type Aufbau } from '../model/aufbau';
import type { Gelaenderabschnitt, Grundriss, Hoehen, TreppenGeometrie } from '../model/geometrie';
import { STIRNBRETT_DICKE, WANDABSTAND } from '../model/geometrie';
import type { Statikergebnis } from './statik';

export const VERSCHNITT = 1.1;

export interface Position {
  gruppe: string;
  bezeichnung: string;
  menge: number;
  einheit: string;
  einzelpreis: number;
  summe: number;
  /** Holzvolumen in m³ (nur Holzpositionen, inkl. Verschnitt). */
  volumen?: number;
  hinweis?: string;
}

export interface Materialliste {
  positionen: Position[];
  summe: number;
  holzVolumen: Partial<Record<HolzartId, number>>;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function berechneMaterial(
  k: Konfiguration,
  a: Aufbau,
  g: Grundriss,
  h: Hoehen,
  s: Statikergebnis,
  treppe: TreppenGeometrie,
  gelaender: Gelaenderabschnitt[],
): Materialliste {
  const P = k.preise;
  const t = k.tragwerk;
  const pos: Position[] = [];
  const holzVolumen: Partial<Record<HolzartId, number>> = {};
  const preis = (key: string) => P[key] ?? 0;

  const add = (gruppe: string, bezeichnung: string, menge: number, einheit: string, einzelpreis: number, hinweis?: string) => {
    pos.push({ gruppe, bezeichnung, menge: r2(menge), einheit, einzelpreis: r2(einzelpreis), summe: r2(menge * einzelpreis), hinweis });
  };
  const holz = (gruppe: string, bezeichnung: string, art: HolzartId, stk: number, b: number, hh: number, l: number, faktor = 1, hinweis?: string) => {
    const vol = (b / 1000) * (hh / 1000) * l * VERSCHNITT;
    const ep = vol * preis(`holz.${art}`) * faktor;
    pos.push({
      gruppe,
      bezeichnung: `${bezeichnung} ${HOLZARTEN[art].name} ${HOLZARTEN[art].klasse} ${b}×${hh} mm, L = ${l.toFixed(2)} m`,
      menge: stk, einheit: 'Stk', einzelpreis: r2(ep), summe: r2(ep * stk), volumen: r2(vol * stk * 1000) / 1000, hinweis,
    });
    holzVolumen[art] = (holzVolumen[art] ?? 0) + vol * stk;
  };
  const flaechenholz = (gruppe: string, bezeichnung: string, art: HolzartId, flaeche: number, dicke: number, hinweis?: string) => {
    const vol = flaeche * dicke * VERSCHNITT;
    const ep = (dicke * VERSCHNITT * preis(`holz.${art}`) * preis('faktor.dielen'));
    pos.push({ gruppe, bezeichnung: `${bezeichnung} ${HOLZARTEN[art].name} ${Math.round(dicke * 1000)} mm`, menge: r2(flaeche), einheit: 'm²', einzelpreis: r2(ep), summe: r2(ep * flaeche), volumen: r2(vol * 1000) / 1000, hinweis });
    holzVolumen[art] = (holzVolumen[art] ?? 0) + vol;
  };

  const nSt = g.stuetzenX.length * g.stuetzenZ.length;
  const eicheStuetze = HOLZARTEN[t.holzStuetzen].gerbsaeure;
  const irgendEiche = [t.holzStuetzen, t.holzTraeger, t.holzBalken, t.holzVerkleidung, ...(a.holzbelag ? [t.holzBelag] : [])].some((x) => HOLZARTEN[x].gerbsaeure);

  // Fundamente & Stützen
  const G1 = '1 Fundamente & Stützen';
  const vFund = s.fundamentSeite ** 2 * s.fundamentTiefe * nSt;
  const vTreppe = !treppe.gueltig ? 0 : treppe.wendel ? 0.6 * 0.6 * 0.8 : 0.4 * (treppe.breite + 0.2) * 0.8;
  add(G1, `Beton C20/25 für ${nSt} Punktfundamente ${Math.round(s.fundamentSeite * 100)}×${Math.round(s.fundamentSeite * 100)}×${Math.round(s.fundamentTiefe * 100)} cm${treppe.gueltig ? ' + Treppenfundament' : ''}`, vFund + vTreppe, 'm³', preis('beton.m3'), 'Sackware oder Fahrmischer; Terrassenbelag an den Fundamentstellen öffnen');
  add(G1, 'Schalrohr / Kunststoffschalung für Fundamentkopf', nSt, 'Stk', preis('schalrohr.stk'));
  add(G1, eicheStuetze ? 'Stützenfuß Edelstahl, höhenverstellbar, mit Trennlage' : 'Stützenfuß verzinkt, höhenverstellbar', nSt, 'Stk', preis(eicheStuetze ? 'stuetzenfuss.edelstahl' : 'stuetzenfuss.verzinkt'), 'Ca. 15 cm Abstand Hirnholz–Boden (konstruktiver Holzschutz)');
  const lStuetze = Math.max(...h.stuetzeOben) - h.stuetzeUnten;
  holz(G1, 'Stütze', t.holzStuetzen, nSt, s.stuetze.b, s.stuetze.h, lStuetze, 1, 'Länge der hinteren Stützen; vordere werden um das Gefälle kürzer');
  if (t.kopfbaender) {
    const nKopf = g.stuetzenZ.length * (g.stuetzenX.length === 3 ? 4 : 2);
    holz(G1, 'Kopfband 45°', t.holzStuetzen, nKopf, 100, 100, 0.85);
  }

  // Tragwerk
  const G2 = '2 Tragwerk';
  holz(G2, 'Hauptträger', t.holzTraeger, 2, s.traeger.b, s.traeger.h, g.laenge - WANDABSTAND);
  const lBalken = (t.balkenlage === 'eingehaengt' ? g.spannweiteBalken - s.traeger.b / 1000 : g.tiefe - WANDABSTAND - STIRNBRETT_DICKE) * Math.hypot(1, h.balkenGefaelle);
  holz(G2, 'Balken', t.holzBalken, g.balkenX.length, s.balken.b, s.balken.h, lBalken);
  add(G2, t.balkenlage === 'eingehaengt' ? 'Balkenschuh verzinkt / Edelstahl' : 'Winkelverbinder Balken–Träger', g.balkenX.length * 2, 'Stk', preis('balkenschuh.stk'));
  const freieLaenge = g.freieKanten.reduce((x, f) => x + f.laenge, 0);
  const stirnHoehe = h.belagOK(g.z1) - h.unterkanteVorne;
  flaechenholz(G2, 'Stirnbrett / Blende', t.holzVerkleidung, freieLaenge * stirnHoehe, STIRNBRETT_DICKE);
  add(G2, 'Mauerwerksanker Edelstahl (Injektionsanker M12 durch Klinker ins Hintermauerwerk) + Winkel', s.ankerAnzahl, 'Stk', preis('mauerwerksanker.stk'), 'Nur horizontale Halterung, keine Vertikallasten ins Haus');
  add(G2, irgendEiche ? 'Schrauben & Kleinteile Edelstahl A4 (pauschal)' : 'Schrauben & Kleinteile verzinkt (pauschal)', 1, 'psch', preis(irgendEiche ? 'schrauben.edelstahl.pauschal' : 'schrauben.verzinkt.pauschal'));

  // Belagaufbau
  const G3 = `3 Belagaufbau ${a.id} (${a.kurz})`;
  const A = g.flaeche;
  const wandRueck = g.x1 - Math.max(g.x0, 0);
  const wandRechts = Math.min(g.z1, k.haus.nischeTiefe);
  const wandLaenge = wandRueck + wandRechts;
  if (a.id === 'A') {
    add(G3, 'Massivholz-Dreischichtplatte 27 mm', A * VERSCHNITT, 'm²', preis('schalung3s.m2'));
    add(G3, 'EPDM-Bahn 1,5 mm (inkl. 20 cm Wandaufkantung und Überstand)', (A + wandLaenge * 0.2 + freieLaenge * 0.1) * VERSCHNITT, 'm²', preis('epdm.m2'));
    add(G3, 'EPDM-Kleber', A, 'm²', preis('epdmKleber.m2'));
    add(G3, 'Klemmleiste Wandanschluss', wandLaenge, 'm', preis('klemmleiste.m'));
    add(G3, 'Schutzmatte 6 mm', A, 'm²', preis('schutzmatte.m2'));
    add(G3, 'Stelzlager verstellbar', Math.ceil(A * 4), 'Stk', preis('stelzlager.stk'));
    add(G3, 'Alu-Unterkonstruktion 40 mm', A * 2.5, 'm', preis('unterkonstruktionAlu.m'));
    flaechenholz(G3, 'Terrassendielen', t.holzBelag, A, 0.025);
    add(G3, 'Holzöl für Dielen', A, 'm²', preis('oel.m2'));
  } else if (a.id === 'C') {
    add(G3, 'Alu-Dielensystem wasserdicht inkl. Clips', A * 1.05, 'm²', preis('aluDielen.m2'));
    add(G3, 'Alu-Wandanschlussprofil mit Dichtband', wandLaenge, 'm', preis('aluWandprofil.m'));
  } else if (a.id === 'E') {
    add(G3, 'Massivholz-Dreischichtplatte 27 mm', A * VERSCHNITT, 'm²', preis('schalung3s.m2'));
    add(G3, 'EPDM-Bahn 1,5 mm (inkl. 20 cm Wandaufkantung und Überstand)', (A + wandLaenge * 0.2 + freieLaenge * 0.1) * VERSCHNITT, 'm²', preis('epdm.m2'));
    add(G3, 'EPDM-Kleber', A, 'm²', preis('epdmKleber.m2'));
    add(G3, 'Klemmleiste Wandanschluss', wandLaenge, 'm', preis('klemmleiste.m'));
    const platten = Math.ceil(g.laenge / 0.5 - 1e-6) * Math.ceil(g.tiefe / 0.5 - 1e-6);
    add(G3, `Gummigranulat-Terrassenplatten 50×50×4 cm inkl. Steckdübel (${platten} Stk)`, platten * 0.25, 'm²', preis('gummiplatten.m2'), 'Lose verlegt, Zuschnitt mit Cuttermesser');
    add(G3, 'Alu-Randwinkel als Platteneinfassung', freieLaenge, 'm', preis('randprofil.m'));
  } else if (a.id === 'H') {
    const lProfile = g.balkenX.length * g.tiefe * VERSCHNITT;
    add(G3, 'Polycarbonat-Stegplatten 16 mm klar, UV-geschützt', A * 1.1, 'm²', preis('stegplatten.m2'), 'Stoßstellen auf Balken, Kanten mit Antidust-Band schließen');
    add(G3, 'Alu-Deck-/Dichtprofil auf jedem Balken', lProfile, 'm', preis('aluSprosse.m'));
    const keilMax = Math.round(h.keil(g.tiefe) * 1000);
    if (keilMax > 5) {
      holz(G3, 'Bohle für Keil-Distanzleisten (diagonal sägen → 2 Keile)', t.holzVerkleidung, Math.ceil(g.balkenX.length / 2), 60, 80 + keilMax + 10, g.tiefe, 1, `Keil ${40}→${40 + keilMax} mm, Gitterrost-Auflager`);
    } else {
      add(G3, 'Distanzleiste Lärche 40×60 als Gitterrost-Auflager', lProfile, 'm', preis('lattung.m'));
    }
    add(G3, 'Wandanschlussprofil Stegplatten mit Dichtband', wandLaenge, 'm', preis('aluWandprofil.m'));
    add(G3, 'Pressrost verzinkt 30 mm, Masche 30/10, nach Maß', A * 1.02, 'm²', preis('gitterrost.m2'), 'Beim Hersteller in Feldern passend zu Balkonmaß und Treppenöffnung bestellen');
    add(G3, 'Gitterrost-Klemmen', Math.ceil(A * 4), 'Stk', preis('gitterrostklemme.stk'));
  } else {
    add(G3, 'Trapezblech T35 verzinkt', A * 1.15, 'm²', preis('trapezblech.m2'));
    const nLatten = Math.ceil(g.laenge / 0.5) + 1;
    add(G3, 'Konterlattung Lärche 40×60', nLatten * g.tiefe * VERSCHNITT, 'm', preis('lattung.m'));
    add(G3, 'Kappleiste / Wandanschlussblech', wandLaenge, 'm', preis('klemmleiste.m'));
    flaechenholz(G3, 'Terrassendielen', t.holzBelag, A, 0.025);
    add(G3, 'Holzöl für Dielen', A, 'm²', preis('oel.m2'));
  }

  // Untersicht
  if (mitUntersicht(k, a)) {
    const G4 = '4 Untersicht';
    flaechenholz(G4, 'Profilbretter Untersicht', t.holzVerkleidung, A, 0.019);
    add(G4, 'Lattung 24×48', A * 2.5 * VERSCHNITT, 'm', preis('lattung.m') / 2);
  }

  // Entwässerung
  const G5 = '5 Entwässerung';
  add(G5, 'Dachrinne verzinkt (vorne)', g.laenge, 'm', preis('rinne.m'));
  add(G5, 'Rinnenhalter', Math.ceil(g.laenge / 0.5) + 1, 'Stk', preis('rinnenhalter.stk'));
  add(G5, 'Fallrohr DN 80 verzinkt', h.belagOK(g.z1), 'm', preis('fallrohr.m'));
  add(G5, 'Rinnenstutzen, Bögen, Endstücke', 1, 'Satz', preis('rinnenstutzen.stk'));

  // Geländer & Treppe
  const G6 = '6 Geländer & Treppe';
  const lG = gelaender.reduce((x, y) => x + y.laenge, 0);
  add(G6, `Geländer verzinkt, H = ${k.gelaender.hoehe.toFixed(2)} m, senkrechte Stäbe ≤ ${Math.round(k.gelaender.stabAbstand * 100)} cm lichter Abstand, seitlich montiert`, lG, 'm', preis('gelaender.m'), 'Nach Maß vom Schlosser oder als System; keine waagerechten Füllungen (kindersicher)');
  if (treppe.gueltig && treppe.wendel) {
    const w = treppe.wendel;
    const dreh = k.treppe.wendelDrehung === 'rechts' ? 'im Uhrzeigersinn' : 'gegen den Uhrzeigersinn';
    add(G6, `Spindeltreppe verzinkt (Komplettbausatz), Ø ${(w.radius * 200).toFixed(0)} cm, ${treppe.steigungen} Steigungen à ${(treppe.steigung * 100).toFixed(1)} cm, ${w.teilung} Stufen/Umdrehung, aufwärts ${dreh}, inkl. Spindel, Gitterroststufen, Geländer und Austrittsgeländer`, 1, 'Stk', preis('wendel.grund') + preis('wendel.steigung') * treppe.steigungen * (2 * w.radius / 1.6), 'Fertigtreppe mit Typenstatik; Geschosshöhe, Drehrichtung und Austrittslage beim Hersteller angeben');
    add(G6, 'Austrittsblech/Anschlusskonsole verzinkt zwischen Treppe und Balkonkante', 1, 'Stk', preis('wendel.grund') * 0.15, 'Oft im Bausatz enthalten; oberste Stufe nur horizontal am Balkon halten');
  } else if (treppe.gueltig) {
    add(G6, `Stahltreppe verzinkt, gerade, ${treppe.steigungen} Steigungen à ${(treppe.steigung * 100).toFixed(1)} cm, Auftritt ${(treppe.auftritt * 100).toFixed(0)} cm, Breite ${(treppe.breite * 100).toFixed(0)} cm, inkl. Geländer beidseitig`, 1, 'Stk', preis('treppe.grund') + preis('treppe.steigung') * treppe.steigungen, 'Gitterroststufen R11, Wangen verzinkt; Geländer mit senkrechten Stäben anfragen');
  }

  const summe = r2(pos.reduce((x, p) => x + p.summe, 0));
  return { positionen: pos, summe, holzVolumen };
}

export function materialCsv(m: Materialliste): string {
  const esc = (x: string) => `"${x.replace(/"/g, '""')}"`;
  const zahl = (x: number) => x.toFixed(2).replace('.', ',');
  const zeilen = ['Gruppe;Position;Menge;Einheit;Einzelpreis €;Summe €;Holz m³;Hinweis'];
  for (const p of m.positionen) {
    zeilen.push([esc(p.gruppe), esc(p.bezeichnung), zahl(p.menge), p.einheit, zahl(p.einzelpreis), zahl(p.summe), p.volumen != null ? zahl(p.volumen) : '', esc(p.hinweis ?? '')].join(';'));
  }
  zeilen.push(['', esc('Summe'), '', '', '', zahl(m.summe), '', ''].join(';'));
  return '\uFEFF' + zeilen.join('\r\n') + '\r\n';
}
