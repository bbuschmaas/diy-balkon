import type { Konfiguration } from '../model/konfiguration';
import { HOLZARTEN } from '../model/holz';

export type Feld =
  | { typ: 'zahl'; pfad: string; label: string; min: number; max: number; step: number; einheit?: string; regler?: boolean; hilfe?: string; faktor?: number }
  | { typ: 'auswahl'; pfad: string; label: string; optionen: [string, string][]; hilfe?: string }
  | { typ: 'schalter'; pfad: string; label: string; hilfe?: string }
  | { typ: 'querschnitt'; pfad: string; label: string; hilfe?: string };

export interface Gruppe { titel: string; offen?: boolean; felder: Feld[] }

const holzOptionen: [string, string][] = Object.values(HOLZARTEN).map((h) => [h.id, `${h.name} ${h.klasse}`]);

export const GRUPPEN: Gruppe[] = [
  {
    titel: 'Balkon', offen: true,
    felder: [
      { typ: 'zahl', pfad: 'balkon.laenge', label: 'Länge (entlang Rückwand)', min: 1.5, max: 7, step: 0.05, einheit: 'm', regler: true, hilfe: 'Rechts bündig mit der Nischenwand; größer als die Nischenbreite ragt links über die Hausecke.' },
      { typ: 'zahl', pfad: 'balkon.tiefe', label: 'Tiefe (vom Haus weg)', min: 0.8, max: 3.5, step: 0.05, einheit: 'm', regler: true },
      { typ: 'zahl', pfad: 'balkon.gefaelleProzent', label: 'Gefälle nach vorne', min: 0, max: 10, step: 0.5, einheit: '%' },
      { typ: 'zahl', pfad: 'balkon.abstandSchwelle', label: 'Belag unter Türschwelle', min: 0, max: 0.2, step: 0.01, einheit: 'cm', faktor: 100 },
      { typ: 'schalter', pfad: 'balkon.untersichtVerkleidet', label: 'Untersicht verkleidet' },
    ],
  },
  {
    titel: 'Treppe', offen: true,
    felder: [
      { typ: 'auswahl', pfad: 'treppe.art', label: 'Treppenart', optionen: [['gerade', 'Gerade Stahltreppe, verzinkt'], ['wendel', 'Wendeltreppe (Spindel), verzinkter Bausatz']] },
      { typ: 'auswahl', pfad: 'treppe.kante', label: 'Kante', optionen: [['vorne', 'vorne (Garten)'], ['links', 'links'], ['hinten', 'hinten (am Überstand, läuft zum Haus)'], ['rechts', 'rechts (wenn tiefer als Nische)']] },
      { typ: 'zahl', pfad: 'treppe.position', label: 'Position entlang der Kante', min: 0, max: 7, step: 0.05, einheit: 'm', regler: true, hilfe: 'Abstand vom Kantenanfang: vorne/hinten von links, links/rechts vom Haus weg.' },
      { typ: 'zahl', pfad: 'treppe.breite', label: 'Laufbreite (gerade)', min: 0.6, max: 1.4, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'treppe.wendelDurchmesser', label: 'Durchmesser (Wendel)', min: 1.2, max: 2.2, step: 0.1, einheit: 'm', hilfe: 'Bausätze meist Ø 1,20–2,20 m in 10-cm-Schritten; außen ab ca. 1,40 m bequem begehbar.' },
      { typ: 'auswahl', pfad: 'treppe.wendelDrehung', label: 'Drehrichtung (Wendel)', optionen: [['rechts', 'aufwärts im Uhrzeigersinn'], ['links', 'aufwärts gegen den Uhrzeigersinn']], hilfe: 'Von oben gesehen. Bestimmt, von welcher Seite man unten antritt.' },
      { typ: 'zahl', pfad: 'treppe.wendelStufenJeUmdrehung', label: 'Stufen je Umdrehung (Wendel)', min: 10, max: 16, step: 1, hilfe: 'Mehr Stufen je Umdrehung: mehr Kopfhöhe, aber schmalerer Auftritt.' },
      { typ: 'zahl', pfad: 'treppe.gelaendeHoehe', label: 'Gelände am Treppenfuß', min: -0.5, max: 0.5, step: 0.01, einheit: 'm', hilfe: 'Höhe über Terrasse (Rasen meist etwas tiefer).' },
    ],
  },
  {
    titel: 'Aufbau / Abdichtung', offen: true,
    felder: [
      { typ: 'auswahl', pfad: 'balkon.aufbau', label: 'Variante', optionen: [['A', 'A · EPDM + Holzdielen auf Stelzlagern'], ['C', 'C · Dichtes Alu-Dielensystem'], ['D', 'D · Offene Dielen + Trapezblech'], ['E', 'E · EPDM + Gummigranulatplatten'], ['H', 'H · Gitterrost + Lichtdach (Stegplatten)']] },
      { typ: 'auswahl', pfad: 'tragwerk.holzBelag', label: 'Dielen (A, D)', optionen: holzOptionen },
      { typ: 'zahl', pfad: 'balkon.lichtdachGefaelleProzent', label: 'Lichtdach-Neigung (H)', min: 0, max: 20, step: 0.5, einheit: '%', hilfe: 'Stegplatten steiler als der Gitterrost; Ausgleich über Keil-Distanzleisten. 9 % ≈ 5°.' },
    ],
  },
  {
    titel: 'Tragwerk',
    felder: [
      { typ: 'auswahl', pfad: 'tragwerk.stuetzenAnzahl', label: 'Stützen', optionen: [['4', '4 Stützen'], ['6', '6 Stützen']] },
      { typ: 'auswahl', pfad: 'tragwerk.balkenlage', label: 'Balkenlage', optionen: [['eingehaengt', 'eingehängt (Balkenschuhe, flach)'], ['aufgelegt', 'aufgelegt (auf den Trägern)']], hilfe: 'Eingehängt spart Höhe, aufgelegt erlaubt Kragarme.' },
      { typ: 'zahl', pfad: 'tragwerk.einrueckLinks', label: 'Stützen eingerückt links', min: 0.05, max: 1.5, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'tragwerk.einrueckRechts', label: 'Stützen eingerückt rechts', min: 0.05, max: 1.5, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'tragwerk.einrueckHinten', label: 'Stützen von der Wand (aufgelegt)', min: 0.05, max: 1.0, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'tragwerk.einrueckVorne', label: 'Stützen von vorne (aufgelegt)', min: 0.05, max: 1.0, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'tragwerk.balkenAbstand', label: 'Balkenabstand max.', min: 0.3, max: 0.9, step: 0.05, einheit: 'm' },
      { typ: 'schalter', pfad: 'tragwerk.kopfbaender', label: 'Kopfbänder (Streben)' },
    ],
  },
  {
    titel: 'Holz & Querschnitte',
    felder: [
      { typ: 'auswahl', pfad: 'tragwerk.holzStuetzen', label: 'Holz Stützen', optionen: holzOptionen },
      { typ: 'querschnitt', pfad: 'tragwerk.stuetze', label: 'Stütze b × h' },
      { typ: 'auswahl', pfad: 'tragwerk.holzTraeger', label: 'Holz Hauptträger', optionen: holzOptionen },
      { typ: 'querschnitt', pfad: 'tragwerk.traeger', label: 'Hauptträger b × h' },
      { typ: 'auswahl', pfad: 'tragwerk.holzBalken', label: 'Holz Balken', optionen: holzOptionen },
      { typ: 'querschnitt', pfad: 'tragwerk.balken', label: 'Balken b × h' },
      { typ: 'auswahl', pfad: 'tragwerk.holzVerkleidung', label: 'Holz Verkleidung', optionen: holzOptionen },
    ],
  },
  {
    titel: 'Geländer',
    felder: [
      { typ: 'zahl', pfad: 'gelaender.hoehe', label: 'Höhe über Belag', min: 0.8, max: 1.2, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'gelaender.stabAbstand', label: 'Lichter Stababstand', min: 0.05, max: 0.15, step: 0.005, einheit: 'cm', faktor: 100 },
    ],
  },
  {
    titel: 'Haus (bitte nachmessen)',
    felder: [
      { typ: 'zahl', pfad: 'haus.nischeBreite', label: 'Nische: Rückwand', min: 2, max: 6, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.nischeTiefe', label: 'Nische: rechte Wand', min: 0.8, max: 3, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.hoeheOG', label: 'FFB OG über Terrasse', min: 2.2, max: 3.8, step: 0.01, einheit: 'm', hilfe: 'Gemessen: Unterkante Fenster OG 3,10 m über Terrasse.' },
      { typ: 'zahl', pfad: 'haus.schwelleUeberFFB', label: 'Türschwelle über FFB', min: -0.05, max: 0.2, step: 0.005, einheit: 'cm', faktor: 100 },
      { typ: 'zahl', pfad: 'haus.tuerRueckBreite', label: 'Breite Tür Rückwand', min: 0.6, max: 3, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.tuerRueckAbstand', label: 'Tür Rückwand ab linker Ecke', min: 0, max: 5, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.tuerRechtsBreite', label: 'Breite Haupttür rechts', min: 0.5, max: 1.5, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.tuerRechtsAbstand', label: 'Haupttür ab Rückwand', min: 0, max: 2.5, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.tuerHoehe', label: 'Türhöhe', min: 1.8, max: 2.6, step: 0.01, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.fallrohrX', label: 'Fallrohr ab linker Ecke', min: 0, max: 5, step: 0.01, einheit: 'm', hilfe: 'Bestehendes Fallrohr Ø 10 cm an der Rückwand (Mitte).' },
      { typ: 'zahl', pfad: 'haus.terrasseTiefe', label: 'Terrasse: Tiefe ab Rückwand', min: 1, max: 6, step: 0.05, einheit: 'm' },
      { typ: 'zahl', pfad: 'haus.baumAbstand', label: 'Baum: Abstand zur Terrasse', min: 0, max: 10, step: 0.05, einheit: 'm', hilfe: 'Stamm in Flucht der linken Nischenecke.' },
    ],
  },
  {
    titel: 'Lasten & Boden',
    felder: [
      { typ: 'zahl', pfad: 'lasten.nutzlast', label: 'Nutzlast', min: 2, max: 6, step: 0.5, einheit: 'kN/m²' },
      { typ: 'zahl', pfad: 'lasten.schnee', label: 'Schnee s_k', min: 0, max: 3, step: 0.05, einheit: 'kN/m²', hilfe: 'Zone 2, Wiedenbrück ≈ 0,85 kN/m².' },
      { typ: 'zahl', pfad: 'lasten.sohlwiderstand', label: 'Sohlwiderstand Boden', min: 100, max: 400, step: 25, einheit: 'kN/m²', hilfe: 'Bemessungswert; ohne Bodengutachten vorsichtig 150–200 ansetzen.' },
    ],
  },
];

export const PREIS_LABELS: Record<string, [string, string]> = {
  'holz.C24_FICHTE': ['Fichte KVH C24', '€/m³'],
  'holz.GL24H_FICHTE': ['Fichte BSH GL24h', '€/m³'],
  'holz.D30_EICHE': ['Eiche D30 (Kontaktpreis eintragen)', '€/m³'],
  'holz.C24_LAERCHE': ['Lärche', '€/m³'],
  'holz.C24_DOUGLASIE': ['Douglasie', '€/m³'],
  'faktor.dielen': ['Aufschlag Dielen/Profilbretter ggü. Kantholz', 'Faktor'],
  'stuetzenfuss.verzinkt': ['Stützenfuß verzinkt', '€/Stk'],
  'stuetzenfuss.edelstahl': ['Stützenfuß Edelstahl (bei Eiche)', '€/Stk'],
  'beton.m3': ['Beton C20/25 (Sackware/Fertigbeton)', '€/m³'],
  'schalrohr.stk': ['Schalrohr / Schalung', '€/Stk'],
  'balkenschuh.stk': ['Balkenschuh', '€/Stk'],
  'schrauben.edelstahl.pauschal': ['Schrauben/Kleinteile Edelstahl A4', '€ pauschal'],
  'schrauben.verzinkt.pauschal': ['Schrauben/Kleinteile verzinkt', '€ pauschal'],
  'schalung3s.m2': ['Dreischichtplatte 27 mm', '€/m²'],
  'epdm.m2': ['EPDM-Bahn 1,5 mm', '€/m²'],
  'epdmKleber.m2': ['EPDM-Kleber', '€/m²'],
  'klemmleiste.m': ['Klemmleiste Wandanschluss', '€/m'],
  'schutzmatte.m2': ['Schutzmatte', '€/m²'],
  'stelzlager.stk': ['Stelzlager', '€/Stk'],
  'unterkonstruktionAlu.m': ['Alu-Unterkonstruktion', '€/m'],
  'aluDielen.m2': ['Alu-Dielen dicht (System)', '€/m²'],
  'aluWandprofil.m': ['Alu-Wandanschlussprofil', '€/m'],
  'trapezblech.m2': ['Trapezblech T35', '€/m²'],
  'lattung.m': ['Latten / Konterlattung', '€/m'],
  'rinne.m': ['Hängerinne', '€/m'],
  'rinnenhalter.stk': ['Rinnenhalter', '€/Stk'],
  'fallrohr.m': ['Fallrohr', '€/m'],
  'rinnenstutzen.stk': ['Rinnenstutzen/Endstücke', '€/Stk'],
  'mauerwerksanker.stk': ['Wandanker (Injektion, durch Klinker)', '€/Stk'],
  'gelaender.m': ['Geländer verzinkt (Schlosser)', '€/m'],
  'treppe.grund': ['Stahltreppe Grundpreis', '€'],
  'treppe.steigung': ['Stahltreppe je Steigung', '€/Stg'],
  'wendel.grund': ['Wendeltreppe Grundpreis', '€'],
  'wendel.steigung': ['Wendeltreppe je Steigung (Ø 1,60 m)', '€/Stg'],
  'oel.m2': ['Holzöl', '€/m²'],
  'gummiplatten.m2': ['Gummigranulat-Terrassenplatten 40 mm', '€/m²'],
  'randprofil.m': ['Alu-Randwinkel für Platten', '€/m'],
  'stegplatten.m2': ['Polycarbonat-Stegplatten 16 mm klar', '€/m²'],
  'aluSprosse.m': ['Alu-Deck-/Dichtprofil für Stegplatten', '€/m'],
  'gitterrost.m2': ['Pressrost verzinkt nach Maß', '€/m²'],
  'gitterrostklemme.stk': ['Gitterrost-Klemme', '€/Stk'],
};

/** Alle Zahlenfelder auf die Formulargrenzen begrenzen (z. B. nach JSON-Import). */
export function begrenzeAufFormular(k: Konfiguration): Konfiguration {
  for (const g of GRUPPEN) for (const f of g.felder) {
    if (f.typ !== 'zahl') continue;
    const v = lies(k, f.pfad) as number;
    schreibe(k, f.pfad, Math.min(f.max, Math.max(f.min, v)));
  }
  return k;
}

export function lies(k: Konfiguration, pfad: string): unknown {
  return pfad.split('.').reduce<any>((o, s) => o?.[s], k);
}

export function schreibe(k: Konfiguration, pfad: string, wert: unknown) {
  const teile = pfad.split('.');
  const letzt = teile.pop()!;
  const ziel = teile.reduce<any>((o, s) => o[s], k);
  ziel[letzt] = wert;
}
