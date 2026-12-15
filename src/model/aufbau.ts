import type { AufbauId, Konfiguration } from './konfiguration';
import { HOLZARTEN, wichte } from './holz';

export type SchichtRolle =
  | 'belag'
  | 'unterkonstruktion'
  | 'stelzlager'
  | 'schutz'
  | 'abdichtung'
  | 'schalung'
  | 'konterlattung'
  | 'unterdach'
  | 'platten'
  | 'gitterrost'
  | 'lichtdach';

export interface Schicht {
  name: string;
  rolle: SchichtRolle;
  /** Dicke in m. */
  dicke: number;
  /** Flächenlast in kN/m². */
  last: number;
  farbe: string;
  beschreibung: string;
  /** Dicke wächst nach vorne, damit die Schichten darunter steiler liegen können. */
  keil?: boolean;
}

export interface Aufbau {
  id: AufbauId;
  name: string;
  kurz: string;
  /** Schichten von oben nach unten, alle oberhalb der Balkenlage. */
  schichten: Schicht[];
  /** 1 = einfach, 5 = anspruchsvoll. */
  diy: number;
  /** 1 = hohes Risiko, 5 = sehr dicht. */
  dichtheit: number;
  lebensdauer: string;
  pflege: string;
  vorteile: string[];
  nachteile: string[];
  /** Maximaler Balkenabstand, den der Belag bzw. die Platte überbrückt. */
  maxBalkenAbstand: number;
  holzbelag: boolean;
  /** Wie viel Tageslicht auf die Terrasse darunter fällt. */
  licht: string;
  /** false: Untersicht wird nicht verkleidet (sonst kein Licht). */
  untersichtMoeglich: boolean;
}

export const AUFBAU_IDS: AufbauId[] = ['A', 'C', 'D', 'E', 'H'];

export function aufbau(id: AufbauId, k: Konfiguration): Aufbau {
  const belag = HOLZARTEN[k.tragwerk.holzBelag];
  const dielenLast = 0.025 * wichte(k.tragwerk.holzBelag);
  switch (id) {
    case 'A':
      return {
        id,
        name: 'A · EPDM-Abdichtung + Holzdielen auf Stelzlagern',
        kurz: 'EPDM + Holzdielen',
        schichten: [
          { name: `Dielen ${belag.name} 25 mm`, rolle: 'belag', dicke: 0.025, last: dielenLast, farbe: belag.farbe, beschreibung: 'Terrassendielen, 5–7 mm Fuge, verdeckt oder sichtbar mit Edelstahl A4 verschraubt.' },
          { name: 'Unterkonstruktion Alu 40 mm', rolle: 'unterkonstruktion', dicke: 0.04, last: 0.05, farbe: '#b8bcc2', beschreibung: 'Alu-Systemprofile quer zu den Dielen, Abstand ≤ 40 cm.' },
          { name: 'Stelzlager 30–60 mm', rolle: 'stelzlager', dicke: 0.04, last: 0.02, farbe: '#333333', beschreibung: 'Höhenverstellbare Stelzlager mit Schutzpad, ca. 4 Stück/m². Gleichen Gefälle aus, der Belag kann waagerecht liegen.' },
          { name: 'Schutzmatte 6 mm', rolle: 'schutz', dicke: 0.006, last: 0.03, farbe: '#555555', beschreibung: 'Gummigranulat-Schutzmatte über der Abdichtung.' },
          { name: 'EPDM-Bahn 1,5 mm', rolle: 'abdichtung', dicke: 0.0015, last: 0.02, farbe: '#1a1a1a', beschreibung: 'Einteilige EPDM-Bahn, vollflächig verklebt, an Wänden ≥ 15 cm (an Türen ≥ 5 cm mit Rinne) hochgeführt, Klemmleiste.' },
          { name: 'Dreischichtplatte 27 mm im Gefälle', rolle: 'schalung', dicke: 0.027, last: 0.15, farbe: '#d9b77e', beschreibung: 'Massivholz-Dreischichtplatte (SWP/2) auf der Balkenlage, Stöße auf Balken.' },
        ],
        diy: 3,
        dichtheit: 5,
        lebensdauer: 'EPDM 30–50 Jahre, Dielen 15–25 Jahre (Eiche länger)',
        pflege: 'Dielen ölen, Stelzlager-Ebene gelegentlich von Laub befreien',
        vorteile: ['Vollflächig dicht wie ein Flachdach', 'Dielen austauschbar ohne die Abdichtung anzufassen', 'Holzoptik oben, Abdichtung unsichtbar'],
        nachteile: ['Höchster Aufbau (~14 cm)', 'Wandanschlüsse und Türschwellen erfordern Sorgfalt', 'Mehr Arbeitsschritte'],
        maxBalkenAbstand: 0.625,
        holzbelag: true,
        licht: 'keins (dicht)',
        untersichtMoeglich: true,
      };
    case 'C':
      return {
        id,
        name: 'C · Wasserdichtes Alu-Dielensystem',
        kurz: 'Alu-Dielen dicht',
        schichten: [
          { name: 'Alu-Hohlkammerdielen dicht 40 mm', rolle: 'belag', dicke: 0.04, last: 0.12, farbe: '#9aa0a6', beschreibung: 'Wasserführende Alu-Dielen mit Dichtfugen (Systemprodukt), quer zur Gefällerichtung verlegt, Entwässerung über Rinne vorne.' },
          { name: 'Montageclips / Lagerprofile 10 mm', rolle: 'unterkonstruktion', dicke: 0.01, last: 0.01, farbe: '#666666', beschreibung: 'Systemclips auf den Balken, Balken im Gefälle.' },
        ],
        diy: 2,
        dichtheit: 4,
        lebensdauer: '30+ Jahre (Alu), Dichtungen nach 15–20 Jahren prüfen',
        pflege: 'Praktisch wartungsfrei, Rinne reinigen',
        vorteile: ['Sehr niedriger, leichter Aufbau', 'Schnelle Montage, Systemlösung', 'Fast wartungsfrei'],
        nachteile: ['Keine Holzoptik oben', 'Teuer pro m²', 'Dicht nur so gut wie die Fugen und Wandanschlüsse des Systems'],
        maxBalkenAbstand: 0.6,
        holzbelag: false,
        licht: 'keins (dicht)',
        untersichtMoeglich: true,
      };
    case 'D':
      return {
        id,
        name: 'D · Offene Holzdielen + Trapezblech-Unterdach',
        kurz: 'Dielen + Trapezblech',
        schichten: [
          { name: `Dielen ${belag.name} 25 mm`, rolle: 'belag', dicke: 0.025, last: dielenLast, farbe: belag.farbe, beschreibung: 'Terrassendielen mit offenen Fugen, Wasser läuft auf das Trapezblech.' },
          { name: 'Konterlattung 40 mm in Gefällerichtung', rolle: 'konterlattung', dicke: 0.04, last: 0.03, farbe: '#c98d5a', beschreibung: 'Lärche-Latten 40×60 auf den Hochsicken, Abstand ≤ 50 cm, Wasser kann darunter frei ablaufen.' },
          { name: 'Trapezblech T35 verzinkt', rolle: 'unterdach', dicke: 0.035, last: 0.1, farbe: '#c0c4c8', beschreibung: 'Trapezblech mit Sicken in Gefällerichtung, Überdeckung 1 Welle, Tropfkante in die Rinne.' },
        ],
        diy: 2,
        dichtheit: 3,
        lebensdauer: 'Trapezblech 30+ Jahre, Dielen 15–25 Jahre',
        pflege: 'Schmutz und Laub sammeln sich auf dem Blech, 1–2× jährlich spülen; Dielen ölen',
        vorteile: ['Einfach und günstig', 'Holzoptik oben', 'Fehlertolerant: kein empfindlicher Wandanschluss am Belag'],
        nachteile: ['Schmutz fällt durch die Fugen aufs Blech', 'Wandanschluss des Blechs nur mit Kappleiste', 'Bei Starkregen und Wind Spritzwasser möglich'],
        maxBalkenAbstand: 0.8,
        holzbelag: true,
        licht: 'keins (Blech)',
        untersichtMoeglich: true,
      };
    case 'E':
      return {
        id,
        name: 'E · EPDM-Abdichtung + Gummigranulatplatten',
        kurz: 'EPDM + Gummiplatten',
        schichten: [
          { name: 'Gummigranulat-Terrassenplatten 40 mm', rolle: 'platten', dicke: 0.04, last: 0.36, farbe: '#5b4a42', beschreibung: 'Platten 50 × 50 cm lose auf der EPDM-Bahn, mit Steckdübeln verbunden, Rand mit Alu-Winkel eingefasst. Wasser läuft unter den Platten ab.' },
          { name: 'EPDM-Bahn 1,5 mm', rolle: 'abdichtung', dicke: 0.0015, last: 0.02, farbe: '#1a1a1a', beschreibung: 'Einteilige EPDM-Bahn, vollflächig verklebt, an Wänden ≥ 15 cm (an Türen ≥ 5 cm mit Rinne) hochgeführt, Klemmleiste.' },
          { name: 'Dreischichtplatte 27 mm im Gefälle', rolle: 'schalung', dicke: 0.027, last: 0.15, farbe: '#d9b77e', beschreibung: 'Massivholz-Dreischichtplatte (SWP/2) auf der Balkenlage, Stöße auf Balken.' },
        ],
        diy: 5,
        dichtheit: 5,
        lebensdauer: 'EPDM 30–50 Jahre, Gummiplatten 15–20 Jahre',
        pflege: 'Platten bei Bedarf anheben und Laub/Sand darunter ausspülen',
        vorteile: ['Am einfachsten zu bauen: keine Stelzlager, keine Unterkonstruktion', 'Vollflächig dicht wie A, aber nur ~7 cm Aufbau', 'Weich und rutschhemmend, gut fürs Kind'],
        nachteile: ['Keine Holzoptik oben', 'Dunkle Platten werden in der Sonne heiß', 'Platten liegen im Gefälle (kein waagerechter Belag)'],
        maxBalkenAbstand: 0.625,
        holzbelag: false,
        licht: 'keins (dicht)',
        untersichtMoeglich: true,
      };
    case 'H':
      return {
        id,
        name: 'H · Gitterrost + Lichtdach aus Stegplatten',
        kurz: 'Gitterrost + Lichtdach',
        schichten: [
          { name: 'Pressrost verzinkt 30 mm, Masche 30/10', rolle: 'gitterrost', dicke: 0.03, last: 0.3, farbe: '#9ea4aa', beschreibung: 'Tragstäbe quer zu den Balken, enge Masche 30/10 mm (barfuß- und kinderfreundlicher, Spielzeug fällt nicht durch), mit Klemmen befestigt.' },
          { name: 'Alu-Deckprofil + Keil-Distanzleiste ab 40 mm', rolle: 'konterlattung', dicke: 0.04, last: 0.03, farbe: '#b8bcc2', keil: true, beschreibung: `Auf jedem Balken: Alu-Deckprofil klemmt die Stegplatten dicht, darauf eine keilförmige Distanzleiste. Sie gleicht die Lichtdach-Neigung (${k.balkon.lichtdachGefaelleProzent} %) auf das flachere Gitterrost-Gefälle aus und wird nach vorne dicker.` },
          { name: 'Polycarbonat-Stegplatten 16 mm klar', rolle: 'lichtdach', dicke: 0.016, last: 0.03, farbe: '#dcecf4', beschreibung: 'Lichtdurchlässiges Unterdach auf den Balken, Stöße unter den Deckprofilen, Tropfkante in die Rinne. Liegt mit den Balken in der Lichtdach-Neigung (Hersteller verlangen meist ≥ 5° ≈ 9 %).' },
        ],
        diy: 4,
        dichtheit: 4,
        lebensdauer: 'Gitterrost 40+ Jahre, Stegplatten 15–25 Jahre',
        pflege: 'Laub und Schmutz zwischen Gitterrost und Stegplatten 1–2× jährlich ausspülen',
        vorteile: ['Terrasse und EG-Räume bleiben hell (ca. 60–70 % Licht)', 'Standard-Bauteile, kein empfindlicher Abdichtungsanschluss', 'Gitterrost praktisch unverwüstlich, kein Ölen'],
        nachteile: ['Metallische Optik, barfuß weniger angenehm als Holz', 'Lichtdach steiler als der Rost: Balkenlage vorne tiefer, weniger Durchgangshöhe', 'Schmutz auf den Stegplatten ist von unten sichtbar'],
        maxBalkenAbstand: 0.8,
        holzbelag: false,
        licht: 'ca. 60–70 % (Gitterrost offen, Stegplatten klar)',
        untersichtMoeglich: false,
      };
  }
}

/** Untersicht nur, wenn eingeschaltet und der Aufbau sie zulässt. */
export function mitUntersicht(k: Konfiguration, a: Aufbau): boolean {
  return k.balkon.untersichtVerkleidet && a.untersichtMoeglich;
}

/** Gefälle der Balkenlage (und aller Schichten unter einer Keilschicht). */
export function balkenGefaelle(k: Konfiguration, a: Aufbau): number {
  const g = k.balkon.gefaelleProzent / 100;
  return a.schichten.some((s) => s.keil) ? Math.max(g, k.balkon.lichtdachGefaelleProzent / 100) : g;
}

export function aufbauDicke(a: Aufbau): number {
  return a.schichten.reduce((s, x) => s + x.dicke, 0);
}

export function aufbauLast(a: Aufbau): number {
  return a.schichten.reduce((s, x) => s + x.last, 0);
}

/** Untersicht: Lattung 24 mm + Profilbretter 19 mm unter der Balkenlage. */
export const UNTERSICHT_DICKE = 0.043;

export function untersichtLast(k: Konfiguration): number {
  return 0.019 * wichte(k.tragwerk.holzVerkleidung) + 0.01;
}
