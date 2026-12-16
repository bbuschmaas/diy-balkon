/**
 * Erzeugt die Repo-Artefakte: Pläne (SVG), Materiallisten (CSV) und Varianten (JSON).
 * Aufruf: npm run export
 * Eigene Varianten: JSON aus dem Konfigurator nach varianten/ legen, dann erneut exportieren.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalisiere, standardKonfiguration, type Konfiguration } from '../src/model/konfiguration';
import { berechneProjekt } from '../src/model/projekt';
import { materialCsv } from '../src/calc/material';
import { PLAENE, plan } from '../src/view2d/plaene';
import { aufbauDicke } from '../src/model/aufbau';

const wurzel = fileURLToPath(new URL('..', import.meta.url));
const dateiname = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();

function mit(name: string, f: (k: Konfiguration) => void): Konfiguration {
  const k = standardKonfiguration();
  k.name = name;
  f(k);
  return k;
}

const vordefiniert: Konfiguration[] = [
  mit('A – EPDM + Eichendielen, 4,0 × 2,0 m, Treppe vorne', (k) => { k.balkon.aufbau = 'A'; }),
  mit('C – Alu-Dielen dicht, 4,0 × 2,0 m, Treppe vorne', (k) => { k.balkon.aufbau = 'C'; }),
  mit('D – Dielen + Trapezblech, 4,0 × 2,0 m, Treppe vorne', (k) => { k.balkon.aufbau = 'D'; k.balkon.gefaelleProzent = 5; }),
  mit('E – EPDM + Gummigranulatplatten, 4,0 × 2,0 m, Treppe vorne', (k) => { k.balkon.aufbau = 'E'; }),
  mit('H – Gitterrost + Lichtdach, 4,0 × 2,0 m, Treppe vorne', (k) => { k.balkon.aufbau = 'H'; }),
  mit('A – 5,0 × 2,0 m, Treppe hinten am Überstand', (k) => { k.balkon.laenge = 5.0; k.treppe.kante = 'hinten'; }),
  mit('A – 4,0 × 2,0 m, Wendeltreppe Ø 1,60 m vorne rechts', (k) => { k.treppe.art = 'wendel'; k.treppe.position = 2.4; }),
];

mkdirSync(join(wurzel, 'varianten'), { recursive: true });
for (const k of vordefiniert) {
  const datei = join(wurzel, 'varianten', `${dateiname(k.name)}.json`);
  if (!existsSync(datei)) writeFileSync(datei, JSON.stringify(k, null, 2) + '\n');
}

const alle: Konfiguration[] = readdirSync(join(wurzel, 'varianten'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => normalisiere(JSON.parse(readFileSync(join(wurzel, 'varianten', f), 'utf8'))));

const zeilen: string[] = ['| Variante | Größe | Aufbau | Statik | Träger / Balken / Stütze | Treppe | Material |', '|---|---|---|---|---|---|---|'];
for (const k of alle) {
  const p = berechneProjekt(k);
  const id = dateiname(k.name);
  const ordner = join(wurzel, 'plaene', id);
  if (!existsSync(ordner)) mkdirSync(ordner, { recursive: true });
  for (const pl of PLAENE) writeFileSync(join(ordner, `${pl.id}.svg`), plan(p, pl.id));
  mkdirSync(join(wurzel, 'materiallisten'), { recursive: true });
  writeFileSync(join(wurzel, 'materiallisten', `${id}.csv`), materialCsv(p.material));
  const s = p.statik;
  zeilen.push(`| [${k.name}](plaene/${id}/) | ${p.grundriss.laenge.toFixed(2)} × ${p.grundriss.tiefe.toFixed(2)} m | ${p.aufbau.id} (${(aufbauDicke(p.aufbau) * 100).toFixed(1)} cm) | ${s.ok ? 'ok' : '**nicht ok**'} (η ${Math.round(Math.max(s.balken.etaMax, s.traeger.etaMax, s.stuetze.etaMax) * 100)} %) | ${s.traeger.b}×${s.traeger.h} / ${s.balken.b}×${s.balken.h} / ${s.stuetze.b}×${s.stuetze.h} | ${p.treppe.gueltig ? `${p.treppe.wendel ? `Wendel Ø ${(p.treppe.breite * 100).toFixed(0)}, ` : ''}${k.treppe.kante}, ${p.treppe.steigungen} × ${(p.treppe.steigung * 100).toFixed(1)} cm` : 'ungültig'} | [${Math.round(p.material.summe)} €](materiallisten/${id}.csv) |`);
  console.log(`✓ ${k.name}`);
}
writeFileSync(join(wurzel, 'VARIANTEN.md'), `# Exportierte Varianten\n\nAutomatisch erzeugt mit \`npm run export\`. Nicht von Hand bearbeiten.\n\n${zeilen.join('\n')}\n`);
