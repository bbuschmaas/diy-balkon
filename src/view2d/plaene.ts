import type { Projekt } from '../model/projekt';
import type { Aufbau } from '../model/aufbau';
import { HAUS } from '../model/haus';
import { HOLZARTEN } from '../model/holz';
import { STIRNBRETT_DICKE, STUETZENFUSS_HOEHE, WANDABSTAND, WENDEL_STUFE_DICKE, baumMitte, fallrohrMitte, treppenEcken } from '../model/geometrie';
import type { P2, TreppenGeometrie, WendelGeometrie } from '../model/geometrie';
import { MM, Zeichnung, fm } from './svg';

export type PlanId = 'grundriss' | 'vorne' | 'links' | 'schnitt' | 'explosion';

export const PLAENE: { id: PlanId; name: string; massstab: number }[] = [
  { id: 'grundriss', name: 'Grundriss', massstab: 50 },
  { id: 'vorne', name: 'Ansicht von vorne (Garten)', massstab: 50 },
  { id: 'links', name: 'Ansicht von links', massstab: 50 },
  { id: 'schnitt', name: 'Schnitt A–A', massstab: 20 },
  { id: 'explosion', name: 'Explosionsdarstellung Aufbau', massstab: 10 },
];

export function plan(p: Projekt, id: PlanId): string {
  switch (id) {
    case 'grundriss': return grundriss(p);
    case 'vorne': return ansichtVorne(p);
    case 'links': return ansichtLinks(p);
    case 'schnitt': return schnitt(p);
    case 'explosion': return explosion(p.aufbau, p);
  }
}

function untertitel(p: Projekt, extra: string[] = []): string[] {
  const s = p.statik;
  return [
    `Variante: ${p.k.name} · Aufbau ${p.aufbau.name}`,
    `Balkon ${fm(p.grundriss.laenge)} × ${fm(p.grundriss.tiefe)} m · Stützen ${s.stuetze.b}×${s.stuetze.h} · Hauptträger ${s.traeger.b}×${s.traeger.h} · Balken ${s.balken.b}×${s.balken.h} (mm)`,
    ...extra,
    `DIY-Balkon Wiedenbrück · Vorplanung, keine Ausführungsstatik · Maße in m · ${new Date().toLocaleDateString('de-DE')}`,
  ];
}

const X = (m: number) => m * MM;

export { treppenEcken };

// ---------------------------------------------------------------- Grundriss

function grundriss(p: Projekt): string {
  const { k, grundriss: g, treppe: t, statik: s } = p;
  const z = new Zeichnung();
  const nb = k.haus.nischeBreite, nt = k.haus.nischeTiefe, wd = HAUS.wandDicke;
  const bR = 1.5, tS = 1.5;

  // Haus (OG) hell, Wände geschnitten
  z.polygon([[0, 0], [X(nb), 0], [X(nb), X(nt)], [X(nb + bR), X(nt)], [X(nb + bR), X(-tS)], [0, X(-tS)]], 'hell', '#f7f7f7');
  z.rechteck(0, X(-wd), X(nb + wd), X(wd), 'wand');
  z.rechteck(0, X(-tS), X(wd), X(tS - wd), 'wand');
  z.rechteck(X(nb), X(-wd), X(wd), X(nt + wd), 'wand');
  z.rechteck(X(nb), X(nt - wd), X(bR), X(wd), 'wand');
  // Türen
  const tr = k.haus.tuerRueckBreite, tRe = k.haus.tuerRechtsBreite;
  const xT0 = k.haus.tuerRueckAbstand;
  z.rechteck(X(xT0), X(-wd) - 5, X(tr), X(wd) + 10, 'm', '#fff');
  for (const [hx, dir] of [[xT0, 1], [xT0 + tr, -1]] as const) {
    const l = tr / 2;
    z.linie(X(hx), X(-wd), X(hx), X(-wd - l), 'm');
    z.roh(`<path d="M${X(hx)} ${X(-wd - l)} A ${X(l)} ${X(l)} 0 0 ${dir > 0 ? 1 : 0} ${X(hx + dir * l)} ${X(-wd)}" class="duenn"/>`);
  }
  const zT0 = k.haus.tuerRechtsAbstand;
  z.rechteck(X(nb) - 5, X(zT0), X(wd) + 10, X(tRe), 'm', '#fff');
  z.linie(X(nb + wd), X(zT0 + tRe), X(nb + wd + tRe), X(zT0 + tRe), 'm');
  z.roh(`<path d="M${X(nb + wd + tRe)} ${X(zT0 + tRe)} A ${X(tRe)} ${X(tRe)} 0 0 0 ${X(nb + wd)} ${X(zT0)}" class="duenn"/>`);
  z.text(X(xT0 + tr / 2), X(-wd - 0.95), `Tür ${fm(tr)} (2-flg.)`, { anker: 'middle', groesse: 95 });
  z.text(X(nb + wd + 0.15), X(zT0 + tRe / 2 + 0.05), `Haupttür ${fm(tRe)}`, { groesse: 95 });
  // Bestand: Terrasse (gestrichelt), Fallrohr, Baum
  const tt = k.haus.terrasseTiefe;
  z.rechteck(0, 0, X(nb), X(tt), 'v');
  z.text(X(0.1), X(tt) - 60, 'Terrasse (Bestand)', { groesse: 85, cls: 'tg' });
  const fr = fallrohrMitte(k);
  z.text(X(-0.15), X(-0.3), `Fallrohr Ø ${(HAUS.fallrohrD * 100).toFixed(0)} cm (Bestand)`, { anker: 'end', groesse: 80 });
  const bm = baumMitte(k), br = HAUS.baumStammD / 2;
  z.polygon(Array.from({ length: 12 }, (_, i) => [X(bm.x + br * Math.cos((i * Math.PI) / 6)), X(bm.z + br * Math.sin((i * Math.PI) / 6))] as [number, number]), 'm', '#8a6a4a');
  z.text(X(bm.x + br + 0.1), X(bm.z) + 30, `Baum (${fm(k.haus.baumAbstand)} m vor Terrasse)`, { groesse: 85 });
  z.text(X(nb + bR / 2 + 0.2), X(-0.8), 'Haus OG', { anker: 'middle', cls: 'tg' });

  // Balkonfläche, Belag
  z.rechteck(X(g.x0), X(g.z0), X(g.laenge), X(g.tiefe), 'm', '#fbf6ec');
  const oben = p.aufbau.schichten[0].rolle;
  const dielenB = oben === 'platten' ? 0.5 : oben === 'gitterrost' ? 0.06 : p.aufbau.holzbelag ? 0.152 : 0.2;
  for (let zz = g.z0 + dielenB; zz < g.z1 - 0.01; zz += dielenB) z.linie(X(g.x0), X(zz), X(g.x1), X(zz), 'hell');
  if (oben === 'platten') for (let xx = g.x0 + 0.5; xx < g.x1 - 0.01; xx += 0.5) z.linie(X(xx), X(g.z0), X(xx), X(g.z1), 'hell');
  // Balken, Träger (verdeckt)
  const bB = s.balken.b / 1000, bT = s.traeger.b / 1000;
  const bz0 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[0] + bT / 2 : g.z0 + WANDABSTAND;
  const bz1 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[1] - bT / 2 : g.z1 - STIRNBRETT_DICKE;
  for (const bx of g.balkenX) z.rechteck(X(bx - bB / 2), X(bz0), X(bB), X(bz1 - bz0), 'v');
  for (const tz of g.traegerZ) z.rechteck(X(g.x0), X(tz - bT / 2), X(g.laenge), X(bT), 'v');
  // Fundamente und Stützen
  const fs = s.fundamentSeite, sb = s.stuetze.b / 1000, sh = s.stuetze.h / 1000;
  for (const sx of g.stuetzenX) for (const sz of g.stuetzenZ) {
    z.rechteck(X(sx - fs / 2), X(sz - fs / 2), X(fs), X(fs), 'v');
    z.rechteck(X(sx - sb / 2), X(sz - sh / 2), X(sb), X(sh), 'm', '#6b4a2b');
  }
  z.rechteck(X(g.x0), X(g.z0), X(g.laenge), X(g.tiefe), 'dick');
  z.roh(`<circle cx="${X(fr.x)}" cy="${X(fr.z)}" r="${X(HAUS.fallrohrD / 2)}" class="m" style="fill:#9aa0a6"/>`);
  // Rinne + Fallrohr
  z.rechteck(X(g.x0), X(g.z1), X(g.laenge), 100, 'duenn', '#dde');
  const xFr = g.stuetzenX[0] + sb / 2 + 0.06;
  z.roh(`<circle cx="${X(xFr)}" cy="${X(g.z1) + 50}" r="40" class="m" style="fill:#ccd"/>`);
  z.text(X(xFr) + 70, X(g.z1) + 200, 'Rinne + Fallrohr', { groesse: 80 });
  // Geländer
  for (const a of p.gelaender) {
    for (const off of [0.03, 0.06]) {
      z.linie(X(a.start.x + a.n.x * off), X(a.start.z + a.n.z * off), X(a.ende.x + a.n.x * off), X(a.ende.z + a.n.z * off), 'm');
    }
  }
  // Treppe
  if (t.gueltig && t.wendel) wendelGrundriss(z, t, t.wendel);
  else if (t.gueltig) {
    const e = treppenEcken(t);
    z.polygon(e.map((q) => [X(q.x), X(q.z)] as [number, number]), 'm', '#e6e8eb');
    for (let i = 1; i < t.steigungen - 1; i++) {
      const d = i * t.auftritt;
      z.linie(X(e[0].x + t.n.x * d), X(e[0].z + t.n.z * d), X(e[1].x + t.n.x * d), X(e[1].z + t.n.z * d), 'duenn');
    }
    const m0 = { x: (e[3].x + e[2].x) / 2, z: (e[3].z + e[2].z) / 2 };
    const m1 = { x: (e[0].x + e[1].x) / 2, z: (e[0].z + e[1].z) / 2 };
    z.roh(`<circle cx="${X(m0.x)}" cy="${X(m0.z)}" r="35" fill="#000"/>`);
    z.roh(`<line x1="${X(m0.x)}" y1="${X(m0.z)}" x2="${X(m1.x)}" y2="${X(m1.z)}" class="m" marker-end="url(#pfeil)"/>`);
    const lbl = `${t.steigungen} Stg. ${(t.steigung * 100).toFixed(1).replace('.', ',')}/${(t.auftritt * 100).toFixed(0)} cm`;
    const lx = (m0.x + m1.x) / 2, lz = (m0.z + m1.z) / 2;
    z.text(X(lx + (t.u.x !== 0 ? 0 : 0.08)), X(lz + (t.u.x !== 0 ? 0.1 : 0)), lbl, { groesse: 85, anker: t.u.x !== 0 ? 'middle' : 'start', drehung: t.u.x !== 0 ? 0 : 0 });
  }
  // Schnittlinie A–A
  const xs = schnittX(p);
  z.linie(X(xs), X(g.z0 - 0.6), X(xs), X(g.z1 + 0.5), 'a');
  z.text(X(xs) + 40, X(g.z0 - 0.65), 'A', { groesse: 130 });
  z.text(X(xs) + 40, X(g.z1 + 0.65), 'A', { groesse: 130 });

  // Bemaßung
  const ecken = t.gueltig ? treppenEcken(t) : [];
  const zMax = Math.max(g.z1 + 0.15, ...ecken.map((q) => q.z));
  const xMin = Math.min(g.x0, 0, ...ecken.map((q) => q.x));
  const xMax = nb + bR;
  const y1 = X(zMax + 0.45);
  z.massH([X(g.x0), ...g.stuetzenX.map(X), X(g.x1)], y1, X(g.z1));
  if (t.gueltig && t.kante === 'vorne') z.massH([X(g.x0), X(t.start.x), X(t.start.x + t.breite), X(g.x1)], y1 + 300);
  z.massH([X(g.x0), X(g.x1)], y1 + 600);
  z.massH([0, X(nb)], X(-tS - 0.3), X(-tS));
  const xl = X(xMin - 0.45);
  z.massV([X(g.z0), ...g.stuetzenZ.map(X), X(g.z1)], xl, X(g.x0));
  if (t.gueltig && (t.kante === 'links' || t.kante === 'rechts')) z.massV([X(g.z0), X(t.start.z), X(t.start.z + t.breite), X(g.z1)], xl - 300);
  z.massV([X(g.z0), X(g.z1)], xl - 600);
  if (t.gueltig && t.kante === 'hinten') z.massH([X(g.x0), X(t.start.x), X(t.start.x + t.breite), 0], X(Math.min(...ecken.map((q) => q.z)) - 0.3));
  z.massV([0, X(nt)], X(xMax + 0.3), X(xMax));
  z.text(X((g.x0 + g.x1) / 2), X(g.tiefe / 2) + 50, `Balkon ${fm(g.flaeche)} m²`, { anker: 'middle', groesse: 120 });
  z.text(X((g.x0 + g.x1) / 2), X(g.tiefe / 2) + 200, `Gefälle ${k.balkon.gefaelleProzent} % → Rinne`, { anker: 'middle', groesse: 85 });
  return z.svg('Grundriss', untertitel(p, ['Stützen ■, Fundamente gestrichelt, Balkenlage und Hauptträger verdeckt (gestrichelt).']));
}

export function schnittX(p: Projekt): number {
  const bx = p.grundriss.balkenX;
  const i = Math.max(0, Math.floor(bx.length / 2) - 1);
  return bx.length > 1 ? (bx[i] + bx[i + 1]) / 2 : bx[0];
}

// ---------------------------------------------------------------- Ansichten

interface Fassadenteil { a0: number; a1: number; cls?: string }

function tuerAnsicht(z: Zeichnung, a0: number, breite: number, y0: number, hoehe: number, fluegel: number) {
  z.rechteck(X(a0), -X(y0 + hoehe), X(breite), X(hoehe), 'm', '#fff');
  z.rechteck(X(a0 + 0.06), -X(y0 + hoehe - 0.06), X(breite - 0.12), X(hoehe - 0.12), 'duenn', '#dbe9f2');
  for (let i = 1; i < fluegel; i++) z.linie(X(a0 + (breite * i) / fluegel), -X(y0), X(a0 + (breite * i) / fluegel), -X(y0 + hoehe), 'm');
  // Sprossen
  const sp = 3;
  for (let i = 1; i < sp; i++) z.linie(X(a0 + 0.06), -X(y0 + (hoehe * i) / sp), X(a0 + breite - 0.06), -X(y0 + (hoehe * i) / sp), 'duenn');
  for (let f = 0; f < fluegel; f++) {
    const m = a0 + (breite * (f + 0.5)) / fluegel;
    z.linie(X(m), -X(y0 + 0.06), X(m), -X(y0 + hoehe - 0.06), 'duenn');
  }
}

function fassade(z: Zeichnung, teile: Fassadenteil[]) {
  for (const t of teile) z.rechteck(X(t.a0), -X(HAUS.traufe), X(t.a1 - t.a0), X(HAUS.traufe), t.cls ?? 'klinker');
}

function wendelGrundriss(z: Zeichnung, t: TreppenGeometrie, w: WendelGeometrie) {
  const { mitte: c, radius: R } = w;
  const pt = (r: number, wi: number): [number, number] => [X(c.x + r * Math.cos(wi)), X(c.z + r * Math.sin(wi))];
  z.roh(`<circle cx="${X(c.x)}" cy="${X(c.z)}" r="${X(R)}" class="m" style="fill:#e6e8eb"/>`);
  // Stufenkanten der obersten Umdrehung (darunter liegende sind verdeckt)
  const sichtbar = w.stufen.slice(0, w.teilung);
  for (const s of sichtbar) z.linie(...pt(w.spindelR, s.w0), ...pt(R, s.w0), 'duenn');
  const letzte = sichtbar[sichtbar.length - 1];
  if (letzte) z.linie(...pt(w.spindelR, letzte.w1), ...pt(R, letzte.w1), 'duenn');
  z.roh(`<circle cx="${X(c.x)}" cy="${X(c.z)}" r="${X(w.spindelR)}" class="m" style="fill:#9aa0a6"/>`);
  // Austrittsblech
  const [o0, o1] = w.oeffnung;
  const tiefe = w.spalt + R - Math.sqrt(Math.max(0, R * R - ((o1 - o0) / 2) ** 2));
  const p = (d: number, q: number): [number, number] => [X(t.start.x + t.u.x * (d - t.position) + t.n.x * q), X(t.start.z + t.u.z * (d - t.position) + t.n.z * q)];
  z.polygon([p(o0, 0), p(o1, 0), p(o1, tiefe), p(o0, tiefe)], 'duenn', '#c9cdd2');
  // Gehlinie der obersten Umdrehung vom Antritt dieser Umdrehung bis zum Austritt
  const unterste = sichtbar[sichtbar.length - 1] ?? w.stufen[0];
  const wStart = w.sinn > 0 ? unterste.w0 : unterste.w1;
  const wEnde = w.winkelAustritt;
  const n = 48;
  const pts: string[] = [];
  for (let i = 0; i <= n; i++) {
    const wi = wStart + ((wEnde - wStart) * i) / n;
    const [a, b] = pt(w.gehlinieR, wi);
    pts.push(`${a.toFixed(1)},${b.toFixed(1)}`);
  }
  const [ax, az] = pt(w.gehlinieR, wStart);
  z.roh(`<circle cx="${ax.toFixed(1)}" cy="${az.toFixed(1)}" r="35" fill="#000"/>`);
  z.roh(`<polyline points="${pts.join(' ')} ${p((o0 + o1) / 2, -0.15).map((v) => v.toFixed(1)).join(',')}" class="m" fill="none" marker-end="url(#pfeil)"/>`);
  const lbl = `Wendeltreppe Ø ${(R * 200).toFixed(0)} · ${t.steigungen} Stg. ${(t.steigung * 100).toFixed(1).replace('.', ',')}/${(t.auftritt * 100).toFixed(0)} cm · ${Math.round(w.drehungGrad)}°`;
  z.text(X(c.x), X(c.z + R + 0.25), lbl, { groesse: 85, anker: 'middle' });
}

/** Wendeltreppe in einer Ansicht; Zeichenachse ist x (von vorne) oder z (von links). */
function wendelAnsicht(z: Zeichnung, t: TreppenGeometrie, w: WendelGeometrie, achse: 'x' | 'z') {
  const { mitte: c, radius: R } = w;
  const ac = achse === 'x' ? c.x : c.z;
  const proj = (r: number, wi: number) => ac + r * (achse === 'x' ? Math.cos(wi) : Math.sin(wi));
  z.rechteck(X(ac - w.spindelR), -X(t.yOben + 1.0), X(2 * w.spindelR), X(t.yOben + 1.0 - t.yUnten), 'm', '#c9cdd2');
  for (const s of w.stufen) {
    let a0 = Infinity, a1 = -Infinity;
    for (let i = 0; i <= 12; i++) {
      const v = proj(R, s.w0 + ((s.w1 - s.w0) * i) / 12);
      a0 = Math.min(a0, v); a1 = Math.max(a1, v);
    }
    a0 = Math.min(a0, ac); a1 = Math.max(a1, ac);
    z.rechteck(X(a0), -X(s.y), X(a1 - a0), X(WENDEL_STUFE_DICKE), 'duenn', '#e6e8eb');
  }
  // Handlauf als Schraubenlinie
  const pts: [number, number][] = [];
  const oben = w.stufen[1] ?? w.stufen[0], unten = w.stufen[w.stufen.length - 1];
  if (oben && unten) {
    const wO = (oben.w0 + oben.w1) / 2, wU = (unten.w0 + unten.w1) / 2;
    const n = Math.max(24, w.stufen.length * 6);
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      pts.push([X(proj(R - 0.02, wO + (wU - wO) * f)), -X(oben.y + (unten.y - oben.y) * f + 0.9)]);
    }
    z.polylinie(pts, 'm');
  }
  z.linie(X(ac - R), -X(t.yUnten), X(ac - R), -X(t.yOben + 0.9), 'd');
  z.linie(X(ac + R), -X(t.yUnten), X(ac + R), -X(t.yOben + 0.9), 'd');
}

/** Treppe als Seitenansicht (Sägezahn) ab Kantenkoordinate a0 in Richtung dir (±1). */
function treppeSeitlich(z: Zeichnung, t: TreppenGeometrie, a0: number, dir: number, cls = 'm') {
  const pts: [number, number][] = [[X(a0), -X(t.yOben)]];
  for (let j = 1; j < t.steigungen; j++) {
    const a = a0 + dir * (j - 1) * t.auftritt;
    const y = t.yOben - j * t.steigung;
    pts.push([X(a), -X(y)], [X(a + dir * t.auftritt), -X(y)]);
  }
  const aE = a0 + dir * t.lauflaenge;
  pts.push([X(aE), -X(t.yUnten)]);
  z.polylinie(pts, cls);
  // Wange
  z.polygon([[X(a0), -X(t.yOben)], [X(a0), -X(t.yOben - 0.3)], [X(aE), -X(t.yUnten)], [X(aE - dir * 0.3), -X(t.yUnten)]], 'm', '#c9cdd2');
  // Handlauf
  z.linie(X(a0), -X(t.yOben + 0.9), X(aE), -X(t.yUnten + 0.9), 'm');
  z.linie(X(a0), -X(t.yOben), X(a0), -X(t.yOben + 0.9), 'm');
  z.linie(X(aE), -X(t.yUnten), X(aE), -X(t.yUnten + 0.9), 'm');
}

function treppeFrontal(z: Zeichnung, t: TreppenGeometrie, a0: number) {
  z.rechteck(X(a0), -X(t.yOben), X(t.breite), X(t.hoehe), 'm', '#e6e8eb');
  for (let j = 1; j < t.steigungen; j++) z.linie(X(a0), -X(t.yOben - j * t.steigung), X(a0 + t.breite), -X(t.yOben - j * t.steigung), 'duenn');
  for (const a of [a0, a0 + t.breite - 0.05]) {
    z.rechteck(X(a), -X(t.yOben), X(0.05), X(t.hoehe), 'm', '#c9cdd2');
    z.rechteck(X(a), -X(t.yOben + 0.9), X(0.04), X(t.hoehe), 'duenn', '#c9cdd2');
  }
}

/** Geländer in Ansicht: Kante läuft entlang der Zeichenachse von a0 bis a1, Oberkante über Belag. */
function gelaenderAnsicht(z: Zeichnung, a0: number, a1: number, belag: (a: number) => number, hoehe: number, abstand: number) {
  const yo = (a: number) => belag(a) + hoehe;
  z.polygon([[X(a0), -X(yo(a0))], [X(a1), -X(yo(a1))], [X(a1), -X(yo(a1) - 0.04)], [X(a0), -X(yo(a0) - 0.04)]], 'm', '#9aa0a6');
  const raster = abstand + 0.012;
  const n = Math.max(1, Math.round((a1 - a0) / raster));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    z.linie(X(a), -X(belag(a) - 0.1), X(a), -X(yo(a) - 0.04), 'duenn');
  }
  const pf = Math.max(1, Math.ceil((a1 - a0) / 1.3));
  for (let i = 0; i <= pf; i++) {
    const a = a0 + ((a1 - a0) * i) / pf;
    z.rechteck(X(a) - 20, -X(yo(a)), 40, X(hoehe + 0.2), 'm', '#9aa0a6');
  }
}

function koten(z: Zeichnung, x: number, werte: [number, string][]) {
  const sortiert = [...werte].sort((a, b) => a[0] - b[0]);
  let letzte = -Infinity;
  for (const [w, txt] of sortiert) {
    const y = Math.max(w, letzte + 0.16);
    z.kote(X(x), -X(y), w, txt);
    if (Math.abs(y - w) > 0.001) z.linie(X(x), -X(y), X(x - 0.1), -X(w), 'd');
    letzte = y;
  }
}

function ansichtVorne(p: Projekt): string {
  const { k, grundriss: g, hoehen: h, treppe: t, statik: s } = p;
  const z = new Zeichnung();
  const nb = k.haus.nischeBreite;
  const bR = HAUS.breiteRechts;
  const ecken = t.gueltig ? treppenEcken(t) : [];
  const xMin = Math.min(g.x0, ...ecken.map((q) => q.x), -1.5);
  const xMax = Math.max(nb + bR, ...ecken.map((q) => q.x));

  fassade(z, [{ a0: -HAUS.anbauBreite, a1: 0, cls: 'hell' }, { a0: 0, a1: nb }, { a0: nb, a1: nb + bR }]);
  z.text(X(-HAUS.anbauBreite / 2), -X(HAUS.traufe - 0.4), `Anbau (${fm(HAUS.tiefeHinten)} m zurückgesetzt)`, { anker: 'middle', cls: 'tg', groesse: 85 });
  z.linie(X(-0.3), -X(HAUS.traufe), X(nb + bR + 0.3), -X(HAUS.traufe), 'dick');
  z.polygon([[X(-0.3), -X(HAUS.traufe)], [X(nb + bR + 0.3), -X(HAUS.traufe)], [X(nb + bR + 0.3), -X(HAUS.traufe + 0.35)], [X(-0.3), -X(HAUS.traufe + 0.35)]], 'm', '#7a3b2e');
  z.text(X(nb + bR), -X(HAUS.traufe + 0.5), 'Traufe/Dach angenommen', { anker: 'end', cls: 'tg', groesse: 85 });
  // Öffnungen
  tuerAnsicht(z, k.haus.tuerRueckAbstand, k.haus.tuerRueckBreite, k.haus.hoeheOG + k.haus.schwelleUeberFFB, k.haus.tuerHoehe, 2);
  tuerAnsicht(z, nb / 2 - HAUS.egTuerBreite / 2, HAUS.egTuerBreite, 0, HAUS.egTuerHoehe, 2);
  z.rechteck(X(k.haus.fallrohrX - HAUS.fallrohrD / 2), -X(HAUS.traufe), X(HAUS.fallrohrD), X(HAUS.traufe), 'stahl');

  // Treppe hinten liegt hinter dem Balkon (wird zuerst gezeichnet)
  if (t.gueltig && t.kante === 'hinten') {
    if (t.wendel) wendelAnsicht(z, t, t.wendel, 'x');
    else treppeFrontal(z, t, t.start.x);
  }
  // Stützen + Kopfbänder
  const sb = s.stuetze.b / 1000;
  for (const sx of g.stuetzenX) {
    z.rechteck(X(sx - 0.06), -X(STUETZENFUSS_HOEHE), X(0.12), X(STUETZENFUSS_HOEHE), 'stahl');
    z.rechteck(X(sx - sb / 2), -X(h.stuetzeOben[1]), X(sb), X(h.stuetzeOben[1] - STUETZENFUSS_HOEHE), 'holz', HOLZARTEN[k.tragwerk.holzStuetzen].farbe);
  }
  if (k.tragwerk.kopfbaender) {
    const yT = h.traegerUK[1], kb = 0.6;
    g.stuetzenX.forEach((sx, i) => {
      for (const dir of [-1, 1]) {
        const ziel = sx + dir * (kb + sb / 2);
        if (ziel < g.x0 || ziel > g.x1) continue;
        if (i === 0 && dir < 0 && g.kragTraegerLinks < kb) continue;
        z.polygon([[X(sx + dir * sb / 2), -X(yT - kb)], [X(sx + dir * sb / 2), -X(yT - kb + 0.12)], [X(ziel - dir * 0.12), -X(yT)], [X(ziel), -X(yT)]], 'holz');
      }
    });
  }
  // Balkon-Stirnseite
  const belagV = h.belagOK(g.z1);
  z.rechteck(X(g.x0), -X(belagV), X(g.laenge), X(belagV - h.unterkanteVorne), 'holz', HOLZARTEN[k.tragwerk.holzVerkleidung].farbe);
  z.rechteck(X(g.x0), -X(belagV - 0.03), X(g.laenge), X(0.1), 'stahl');
  const xFr = g.stuetzenX[0] + sb / 2 + 0.06;
  z.rechteck(X(xFr - 0.04), -X(belagV - 0.13), X(0.08), X(belagV - 0.13 - 0.1), 'stahl');
  // Geländer
  const belagAnsicht = () => belagV;
  for (const a of p.gelaender) {
    if (a.kante === 'vorne') gelaenderAnsicht(z, a.start.x, a.ende.x, belagAnsicht, k.gelaender.hoehe, k.gelaender.stabAbstand);
    else {
      const ax = a.kante === 'rechts' ? g.x1 : a.kante === 'links' ? g.x0 : Math.min(a.start.x, a.ende.x);
      if (a.kante === 'hinten') gelaenderAnsicht(z, a.start.x, a.ende.x, () => h.belagOK(0), k.gelaender.hoehe, k.gelaender.stabAbstand);
      else z.rechteck(X(ax) - 20, -X(h.belagOK(0) + k.gelaender.hoehe), 40, X(k.gelaender.hoehe + 0.2), 'm', '#9aa0a6');
    }
  }
  // Treppe
  if (t.gueltig && t.wendel) {
    if (t.kante !== 'hinten') wendelAnsicht(z, t, t.wendel, 'x');
  } else if (t.gueltig) {
    if (t.kante === 'vorne') treppeFrontal(z, t, t.start.x);
    if (t.kante === 'links') treppeSeitlich(z, t, g.x0, -1);
    if (t.kante === 'rechts') treppeSeitlich(z, t, g.x1, 1);
  }
  // Gelände
  z.linie(X(xMin - 0.5), 0, X(xMax + 0.5), 0, 'dick');
  // Bemaßung
  z.massH([X(g.x0), ...g.stuetzenX.map(X), X(g.x1)], 400, 0);
  z.massH([X(g.x0), X(g.x1)], 700);
  koten(z, xMax + 0.5, [
    [0, 'Terrasse'],
    [h.unterkanteVorne, 'UK Balkon vorne'],
    [belagV, 'OK Belag vorne'],
    [k.haus.hoeheOG, 'FFB OG'],
    [belagV + k.gelaender.hoehe, 'OK Geländer'],
  ]);
  return z.svg('Ansicht von vorne (Garten)', untertitel(p));
}

function ansichtLinks(p: Projekt): string {
  const { k, grundriss: g, hoehen: h, treppe: t, statik: s } = p;
  const z = new Zeichnung();
  const nt = k.haus.nischeTiefe;
  const tHaus = HAUS.tiefeHinten;
  const ecken = t.gueltig ? treppenEcken(t) : [];
  const aMax = Math.max(g.z1, nt, ...ecken.map((q) => q.z)) + 0.3;

  // Hintergrund: rechte Nischenwand mit Haupttür, Seitenwand Haus
  fassade(z, [{ a0: 0, a1: nt }]);
  tuerAnsicht(z, k.haus.tuerRechtsAbstand, k.haus.tuerRechtsBreite, k.haus.hoeheOG + k.haus.schwelleUeberFFB, k.haus.tuerHoehe, 1);
  tuerAnsicht(z, k.haus.tuerRechtsAbstand, k.haus.tuerRechtsBreite, 0, HAUS.egTuerHoehe, 1);
  if (g.x0 < 0 || true) fassade(z, [{ a0: -tHaus, a1: 0 }]);
  const aLF = -(HAUS.linksFensterAbstand + HAUS.linksFensterBreite);
  tuerAnsicht(z, aLF, HAUS.linksFensterBreite, HAUS.egFensterBruestung, HAUS.egFensterHoehe, 1);
  tuerAnsicht(z, aLF, HAUS.linksFensterBreite, k.haus.hoeheOG + HAUS.ogFensterBruestung, HAUS.ogFensterHoehe, 1);
  fassade(z, [{ a0: -tHaus - HAUS.anbauTiefe, a1: -tHaus }]);
  z.text(X(-tHaus - HAUS.anbauTiefe / 2), -X(HAUS.traufe - 0.4), 'Anbau (ragt nach links)', { anker: 'middle', cls: 'tg', groesse: 85 });
  z.text(X(-tHaus / 2), -X(HAUS.traufe - 0.4), 'linke Hauswand', { anker: 'middle', cls: 'tg', groesse: 85 });
  z.linie(X(-tHaus - HAUS.anbauTiefe - 0.3), -X(HAUS.traufe), X(nt + 0.3), -X(HAUS.traufe), 'dick');
  z.linie(X(nt), 0, X(nt), -X(HAUS.traufe), 'dick');

  if (t.gueltig && t.kante === 'rechts') {
    if (t.wendel) wendelAnsicht(z, t, t.wendel, 'z');
    else treppeFrontal(z, t, t.start.z);
  }
  const sb = s.stuetze.h / 1000;
  g.stuetzenZ.forEach((sz, i) => {
    z.rechteck(X(sz - 0.06), -X(STUETZENFUSS_HOEHE), X(0.12), X(STUETZENFUSS_HOEHE), 'stahl');
    z.rechteck(X(sz - sb / 2), -X(h.stuetzeOben[i]), X(sb), X(h.stuetzeOben[i] - STUETZENFUSS_HOEHE), 'holz', HOLZARTEN[k.tragwerk.holzStuetzen].farbe);
  });
  // Stirnseite links
  const unten = (zz: number) => h.balkenOK(zz) - s.balken.h / 1000 - h.untersichtDicke;
  z.polygon([[X(g.z0), -X(h.belagOK(g.z0))], [X(g.z1), -X(h.belagOK(g.z1))], [X(g.z1), -X(Math.min(unten(g.z1), h.unterkanteVorne))], [X(g.z0), -X(unten(g.z0))]], 'holz', HOLZARTEN[k.tragwerk.holzVerkleidung].farbe);
  z.rechteck(X(g.z1), -X(h.belagOK(g.z1) - 0.03), X(0.12), X(0.1), 'stahl');
  for (const a of p.gelaender) {
    if (a.kante === 'links') gelaenderAnsicht(z, a.start.z, a.ende.z, () => h.belagOK(0), k.gelaender.hoehe, k.gelaender.stabAbstand);
    else if (a.kante === 'vorne') z.rechteck(X(g.z1) - 20, -X(h.belagOK(0) + k.gelaender.hoehe), 40, X(k.gelaender.hoehe + 0.2), 'm', '#9aa0a6');
    else if (a.kante === 'hinten') z.rechteck(X(g.z0) - 20, -X(h.belagOK(0) + k.gelaender.hoehe), 40, X(k.gelaender.hoehe + 0.2), 'm', '#9aa0a6');
  }
  if (t.gueltig && t.wendel) {
    if (t.kante !== 'rechts') wendelAnsicht(z, t, t.wendel, 'z');
  } else if (t.gueltig) {
    if (t.kante === 'vorne') treppeSeitlich(z, t, g.z1, 1);
    if (t.kante === 'hinten') treppeSeitlich(z, t, g.z0, -1);
    if (t.kante === 'links') treppeFrontal(z, t, t.start.z);
  }
  const aMin = Math.min(-tHaus, ...ecken.map((q) => q.z));
  z.linie(X(aMin - 0.5), 0, X(aMax + 0.5), 0, 'dick');
  z.massH([X(g.z0), ...g.stuetzenZ.map(X), X(g.z1)], 400, 0);
  z.massH([X(g.z0), X(g.z1)], 700);
  koten(z, aMax + 0.4, [
    [0, 'Terrasse'],
    [h.unterkanteVorne, 'UK Balkon vorne'],
    [h.belagOK(g.z0), 'OK Belag hinten'],
    [k.haus.hoeheOG + k.haus.schwelleUeberFFB, 'Türschwelle'],
    [h.belagOK(0) + k.gelaender.hoehe, 'OK Geländer'],
  ]);
  return z.svg('Ansicht von links', untertitel(p));
}

// ---------------------------------------------------------------- Schnitt

function schnitt(p: Projekt): string {
  const { k, grundriss: g, hoehen: h, statik: s, aufbau: a } = p;
  const z = new Zeichnung(0.4);
  const wd = HAUS.wandDicke;
  const xs = schnittX(p);
  const hOG = k.haus.hoeheOG;
  const schwelle = hOG + k.haus.schwelleUeberFFB;
  const imTuerbereich = Math.abs(xs - (k.haus.tuerRueckAbstand + k.haus.tuerRueckBreite / 2)) < k.haus.tuerRueckBreite / 2;
  const oben = schwelle + k.haus.tuerHoehe + 0.4;

  // Wand im Schnitt
  if (imTuerbereich) {
    z.rechteck(X(-wd), -X(hOG - 0.0), X(wd), X(hOG - HAUS.egTuerHoehe), 'wand');
    z.rechteck(X(-wd), -X(oben), X(wd), X(oben - schwelle - k.haus.tuerHoehe), 'wand');
    z.rechteck(X(-wd * 0.6), -X(schwelle + k.haus.tuerHoehe), X(0.08), X(k.haus.tuerHoehe), 'glas');
    z.rechteck(X(-wd * 0.7), -X(schwelle), X(wd * 0.7 + 0.02), X(0.03), 'stahl');
    z.text(X(-wd - 0.1), -X(schwelle + 1.2), 'Balkontür', { anker: 'end', groesse: 200 });
  } else {
    z.rechteck(X(-wd), -X(oben), X(wd), X(oben - HAUS.egTuerHoehe), 'wand');
  }
  z.rechteck(X(-1.2), -X(hOG), X(1.2 - wd), X(0.25), 'beton');
  z.text(X(-0.55), -X(hOG - 0.4), 'Decke (Annahme)', { anker: 'middle', cls: 'tg', groesse: 150 });
  z.linie(X(-1.2), -X(hOG), X(-wd), -X(hOG), 'dick');
  

  const zA = WANDABSTAND, zE = g.z1 - STIRNBRETT_DICKE;
  // Schichten von oben nach unten
  const labels: { y: number; zP: number; text: string }[] = [];
  a.schichten.forEach((sch, si) => {
    const y0 = (zz: number) => h.schichtOK(si, zz);
    const y1 = (zz: number) => h.schichtOK(si, zz) - h.schichtDicke(si, zz);
    const dicke = Math.max(sch.dicke, 0.003);
    const unten = (zz: number) => Math.min(y1(zz), y0(zz) - dicke);
    if (sch.rolle === 'belag' && a.holzbelag) {
      const bw = 0.145, fuge = 0.007;
      for (let zz = zA; zz < zE - 0.02; zz += bw + fuge) {
        const ze = Math.min(zz + bw, zE);
        z.polygon([[X(zz), -X(y0(zz))], [X(ze), -X(y0(ze))], [X(ze), -X(y0(ze) - dicke)], [X(zz), -X(y0(zz) - dicke)]], 'holzS', sch.farbe);
      }
    } else if (sch.rolle === 'stelzlager') {
      for (let zz = zA + 0.15; zz < zE - 0.05; zz += 0.45) {
        z.polygon([[X(zz - 0.04), -X(y1(zz))], [X(zz + 0.04), -X(y1(zz))], [X(zz + 0.015), -X(y0(zz))], [X(zz - 0.015), -X(y0(zz))]], 'm', '#555');
      }
    } else {
      z.polygon([[X(zA), -X(y0(zA))], [X(zE), -X(y0(zE))], [X(zE), -X(unten(zE))], [X(zA), -X(unten(zA))]], 'm', sch.farbe);
    }
    if (sch.rolle === 'abdichtung') {
      // Aufkantung an der Wand / Tür
      z.rechteck(X(0), -X(y1(0) + 0.15), X(0.004), X(0.15), 'm', '#1a1a1a');
    }
    const zP = zA + (zE - zA) * (0.55 + 0.08 * labels.length);
    labels.push({ y: (y0(zP) + y1(zP)) / 2, zP, text: `${sch.name}` });
  });
  // Rinne vor der Tür
  z.rechteck(X(0.02), -X(h.belagOK(0)), X(0.12), X(0.06), 'stahl');
  // Balkenlage
  const hB = s.balken.h / 1000, hT = s.traeger.h / 1000, bT = s.traeger.b / 1000;
  const bz0 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[0] + bT / 2 : zA;
  const bz1 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[1] - bT / 2 : zE;
  z.polygon([[X(bz0), -X(h.balkenOK(bz0))], [X(bz1), -X(h.balkenOK(bz1))], [X(bz1), -X(h.balkenOK(bz1) - hB)], [X(bz0), -X(h.balkenOK(bz0) - hB)]], 'holz', HOLZARTEN[k.tragwerk.holzBalken].farbe);
  labels.push({ y: h.balkenOK(g.z1 * 0.4) - hB / 2, zP: g.z1 * 0.4, text: `Balken ${s.balken.b}×${s.balken.h} ${HOLZARTEN[k.tragwerk.holzBalken].name} ${HOLZARTEN[k.tragwerk.holzBalken].klasse}, e ≤ ${fm(k.tragwerk.balkenAbstand)} m` });
  g.traegerZ.forEach((tz, i) => {
    z.rechteck(X(tz - bT / 2), -X(h.traegerOK[i]), X(bT), X(hT), 'holzS');
    z.linie(X(tz - bT / 2), -X(h.traegerOK[i]), X(tz + bT / 2), -X(h.traegerUK[i]), 'duenn');
  });
  labels.push({ y: h.traegerUK[1] + hT / 2, zP: g.traegerZ[1], text: `Hauptträger ${s.traeger.b}×${s.traeger.h} ${HOLZARTEN[k.tragwerk.holzTraeger].name} ${HOLZARTEN[k.tragwerk.holzTraeger].klasse}` });
  // Untersicht
  if (h.untersichtDicke > 0) {
    const yU = (zz: number) => h.balkenOK(zz) - hB;
    const u0 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[0] + bT / 2 : zA;
    const u1 = k.tragwerk.balkenlage === 'eingehaengt' ? g.traegerZ[1] - bT / 2 : zE;
    z.polygon([[X(u0), -X(yU(u0))], [X(u1), -X(yU(u1))], [X(u1), -X(yU(u1) - h.untersichtDicke)], [X(u0), -X(yU(u0) - h.untersichtDicke)]], 'm', HOLZARTEN[k.tragwerk.holzVerkleidung].farbe);
    labels.push({ y: yU(g.z1 * 0.3) - h.untersichtDicke / 2, zP: g.z1 * 0.3, text: `Untersicht Lattung + Profilbretter ${HOLZARTEN[k.tragwerk.holzVerkleidung].name}` });
  }
  // Stirnbrett, Rinne
  const belagV = h.belagOK(g.z1);
  const wasserV = h.wasserVorne;
  const sbFarbe = HOLZARTEN[k.tragwerk.holzVerkleidung].farbe;
  if (wasserV < belagV - 0.005) {
    const spalt = wasserV + 0.02, roofUK = h.balkenOK(g.z1);
    if (belagV + 0.01 > spalt) z.rechteck(X(g.z1 - STIRNBRETT_DICKE), -X(belagV + 0.01), X(STIRNBRETT_DICKE), X(belagV + 0.01 - spalt), 'holzS', sbFarbe);
    z.rechteck(X(g.z1 - STIRNBRETT_DICKE), -X(roofUK), X(STIRNBRETT_DICKE), X(roofUK - h.unterkanteVorne), 'holzS', sbFarbe);
  } else {
    z.rechteck(X(g.z1 - STIRNBRETT_DICKE), -X(belagV + 0.01), X(STIRNBRETT_DICKE), X(belagV + 0.01 - h.unterkanteVorne), 'holzS', sbFarbe);
  }
  labels.push({ y: wasserV - 0.12, zP: g.z1, text: `Stirnbrett ${HOLZARTEN[k.tragwerk.holzVerkleidung].name} + Tropfblech` });
  const rr = 0.05, rz = g.z1 + 0.01 + rr, ry = wasserV - 0.06;
  z.roh(`<path d="M${X(rz - rr)} ${-X(ry)} A ${X(rr)} ${X(rr)} 0 0 0 ${X(rz + rr)} ${-X(ry)}" class="dick" style="stroke:#666"/>`);
  z.polylinie([[X(g.z1 - 0.06), -X(wasserV + 0.002)], [X(g.z1 + 0.005), -X(wasserV + 0.002)], [X(g.z1 + 0.005), -X(ry - 0.01)]], 'm');
  labels.push({ y: ry - 0.02, zP: rz, text: 'Hängerinne, Gefälle zum Fallrohr' });
  // Geländer seitlich an der Stirnseite
  const gz = g.z1 + 0.13;
  z.rechteck(X(gz), -X(belagV + k.gelaender.hoehe), X(0.04), X(k.gelaender.hoehe + 0.2), 'stahl');
  z.rechteck(X(g.z1), -X(belagV - h.konsoleVorne + 0.015), X(gz - g.z1), X(0.03), 'stahl');
  z.rechteck(X(g.z1 - 0.06), -X(belagV + k.gelaender.hoehe + 0.02), X(gz - g.z1 + 0.1), X(0.04), 'stahl');
  labels.push({ y: belagV + k.gelaender.hoehe * 0.6, zP: gz + 0.04, text: `Geländer verzinkt, H = ${fm(k.gelaender.hoehe)} m, Stäbe lichter Abstand ≤ ${Math.round(k.gelaender.stabAbstand * 100)} cm, seitlich befestigt` });
  // Stützen (dahinter, Ansicht)
  const sb = s.stuetze.h / 1000;
  g.stuetzenZ.forEach((sz, i) => {
    z.rechteck(X(sz - sb / 2), -X(h.stuetzeOben[i]), X(sb), X(h.stuetzeOben[i] - STUETZENFUSS_HOEHE), 'holz', HOLZARTEN[k.tragwerk.holzStuetzen].farbe);
    z.rechteck(X(sz - 0.05), -X(STUETZENFUSS_HOEHE), X(0.1), X(STUETZENFUSS_HOEHE), 'stahl');
    const fs = s.fundamentSeite;
    z.rechteck(X(sz - fs / 2), 0, X(fs), X(s.fundamentTiefe), 'v');
  });
  labels.push({ y: 1.2, zP: g.stuetzenZ[1] + sb / 2, text: `Stütze ${s.stuetze.b}×${s.stuetze.h} ${HOLZARTEN[k.tragwerk.holzStuetzen].name} auf Stützenfuß (≥ 15 cm Abstand)` });
  labels.push({ y: -0.5, zP: g.stuetzenZ[1] + s.fundamentSeite / 2, text: `Punktfundament ${fm(s.fundamentSeite)} × ${fm(s.fundamentSeite)} × ${fm(s.fundamentTiefe)} m (frostfrei)` });
  // Terrasse
  z.rechteck(X(-wd), 0, X(g.z1 + 1.2 + wd), X(0.12), 'beton');
  z.linie(X(-wd), 0, X(g.z1 + 1.2), 0, 'dick');
  z.text(X(g.z1 + 1.1), -X(0.05), 'Terrasse (Bestand)', { anker: 'end', groesse: 150 });
  // Gefällepfeil
  const yP = h.belagOK(g.z1 / 2) + 0.12;
  z.roh(`<line x1="${X(g.z1 * 0.3)}" y1="${-X(yP + 0.003)}" x2="${X(g.z1 * 0.7)}" y2="${-X(yP - 0.005)}" class="m" marker-end="url(#pfeil)"/>`);
  z.text(X(g.z1 * 0.5), -X(yP + 0.04), `${k.balkon.gefaelleProzent} % Gefälle`, { anker: 'middle', groesse: 180 });

  // Beschriftung mit Führungslinien
  const zText = g.z1 + 0.65;
  const sortiert = labels.sort((a2, b2) => b2.y - a2.y);
  let yLetzt = Infinity;
  for (const l of sortiert) {
    const yT = Math.min(l.y, yLetzt - 0.065);
    z.polylinie([[X(l.zP), -X(l.y)], [X(zText - 0.05), -X(yT)], [X(zText), -X(yT)]], 'd');
    z.roh(`<circle cx="${X(l.zP)}" cy="${-X(l.y)}" r="6" fill="#000"/>`);
    z.text(X(zText + 0.02), -X(yT) + 12, l.text, { groesse: 95 });
    yLetzt = yT;
  }
  // Maße
  z.massH([X(0), ...g.traegerZ.map(X), X(g.z1)], 250 + X(s.fundamentTiefe));
  z.massV([-X(belagV), -X(h.balkenOK(g.z1)), -X(h.balkenOK(g.z1) - hB), -X(h.unterkanteVorne)], X(g.z1 + 0.42));
  koten(z, -1.5, [
    [hOG, 'FFB OG'],
    [h.belagOK(0), 'OK Belag Wand'],
    [h.unterkanteVorne, 'UK vorne'],
    [0, 'Terrasse'],
  ]);
  return z.svg('Schnitt A–A', untertitel(p, [`Aufbauhöhe über Balkenlage ${fm(h.aufbauDicke * 100 / 100)} m · Schnitt zwischen zwei Balken, Blick von links`]), 20);
}

// ---------------------------------------------------------------- Explosion

type V3 = [number, number, number];
const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const iso = ([x, y, zz]: V3): [number, number] => [X((x - zz) * C30), X((x + zz) * S30 - y)];

function abdunkeln(farbe: string, f: number): string {
  const n = parseInt(farbe.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

function quader(z: Zeichnung, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, farbe: string) {
  const P = (x: number, y: number, zz: number) => iso([x, y, zz]);
  z.polygon([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], 'duenn', farbe);
  z.polygon([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], 'duenn', abdunkeln(farbe, 0.75));
  z.polygon([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 'duenn', abdunkeln(farbe, 0.88));
}

export function explosion(a: Aufbau, p: Projekt): string {
  const z = new Zeichnung(0.2);
  const { k, statik: s } = p;
  const LX = 1.2, LZ = 0.9, gap = 0.16;
  const bT = s.traeger.b / 1000, hT = s.traeger.h / 1000, bB = s.balken.b / 1000, hB = s.balken.h / 1000;
  const sb = s.stuetze.b / 1000;
  const labels: { p: [number, number]; text: string }[] = [];
  let y = 0;
  // Stütze + Hauptträger
  const tz0 = LZ - bT - 0.05;
  quader(z, 0.2, 0.2 + sb, y, y + 0.5, tz0 + (bT - sb) / 2, tz0 + (bT + sb) / 2, HOLZARTEN[k.tragwerk.holzStuetzen].farbe);
  labels.push({ p: iso([0.2 + sb, y + 0.25, tz0 + (bT + sb) / 2]), text: `Stütze ${s.stuetze.b}×${s.stuetze.h} ${HOLZARTEN[k.tragwerk.holzStuetzen].name}` });
  y += 0.5 + gap * 0.6;
  quader(z, 0, LX, y, y + hT, tz0, tz0 + bT, HOLZARTEN[k.tragwerk.holzTraeger].farbe);
  labels.push({ p: iso([LX, y + hT / 2, tz0 + bT]), text: `Hauptträger ${s.traeger.b}×${s.traeger.h} ${HOLZARTEN[k.tragwerk.holzTraeger].name}` });
  y += hT + gap;
  const e = Math.min(k.tragwerk.balkenAbstand, 0.6);
  const bxs = [0.12, 0.12 + e].filter((x) => x + bB < LX);
  for (const bx of bxs) quader(z, bx, bx + bB, y, y + hB, 0, LZ, HOLZARTEN[k.tragwerk.holzBalken].farbe);
  labels.push({ p: iso([bxs[bxs.length - 1] + bB, y + hB / 2, LZ]), text: `Balken ${s.balken.b}×${s.balken.h} ${HOLZARTEN[k.tragwerk.holzBalken].name}, Abstand ≤ ${fm(k.tragwerk.balkenAbstand)} m` });
  y += hB + gap;
  for (const sch of [...a.schichten].reverse()) {
    const d = Math.max(sch.dicke, 0.004);
    switch (sch.rolle) {
      case 'stelzlager':
        for (const sx of [0.15, 0.6, 1.05]) for (const sz of [0.15, 0.6]) quader(z, sx - 0.04, sx + 0.04, y, y + d, sz - 0.04, sz + 0.04, sch.farbe);
        break;
      case 'unterkonstruktion':
        if (a.id === 'C') for (const bx of bxs) for (const sz of [0.15, 0.45, 0.75]) quader(z, bx, bx + bB, y, y + d, sz - 0.03, sz + 0.03, sch.farbe);
        else for (const sx of [0.15, 0.55, 0.95]) quader(z, sx - 0.02, sx + 0.02, y, y + d, 0, LZ, sch.farbe);
        break;
      case 'konterlattung':
        for (const bx of bxs) quader(z, bx, bx + 0.06, y, y + d, 0, LZ, sch.farbe);
        break;
      case 'unterdach':
        quader(z, 0, LX, y, y + 0.003, 0, LZ, sch.farbe);
        for (let sx = 0.06; sx < LX - 0.04; sx += 0.207) quader(z, sx, sx + 0.04, y, y + d, 0, LZ, sch.farbe);
        break;
      case 'platten':
        for (const sx of [0, 0.5, 1.0]) for (const sz of [0, 0.5]) quader(z, sx, Math.min(sx + 0.495, LX), y, y + d, sz, Math.min(sz + 0.495, LZ), sch.farbe);
        break;
      case 'gitterrost':
        for (let sz = 0; sz < LZ; sz += 0.06) quader(z, 0, LX, y, y + d, sz, sz + 0.006, sch.farbe);
        break;
      case 'belag': {
        const bw = a.holzbelag ? 0.145 : 0.2, fuge = a.holzbelag ? 0.007 : 0.002;
        for (let sz = 0; sz < LZ - 0.01; sz += bw + fuge) quader(z, 0, LX, y, y + d, sz, Math.min(sz + bw, LZ), sch.farbe);
        break;
      }
      case 'abdichtung':
        quader(z, 0, LX, y, y + d, 0, LZ, sch.farbe);
        quader(z, 0, LX, y, y + 0.15, -0.006, 0, sch.farbe);
        break;
      default:
        quader(z, 0, LX, y, y + d, 0, LZ, sch.farbe);
    }
    labels.push({ p: iso([LX, y + d / 2, LZ * 0.5]), text: `${sch.name}` });
    y += d + gap;
  }
  // Beschriftung rechts
  const xText = z.maxX + 120;
  let yLetzt = Infinity;
  for (const l of [...labels].sort((a2, b2) => b2.p[1] - a2.p[1])) {
    const yT = Math.min(l.p[1], yLetzt - 60);
    z.polylinie([[l.p[0], l.p[1]], [xText - 30, yT], [xText, yT]], 'd');
    z.roh(`<circle cx="${l.p[0]}" cy="${l.p[1]}" r="6" fill="#000"/>`);
    z.text(xText + 10, yT + 12, l.text, { groesse: 220 });
    yLetzt = yT;
  }
  return z.svg(`Explosionsdarstellung Aufbau ${a.id}`, [a.name, `Ausschnitt ca. 1,2 × 0,9 m, Schichten auseinandergezogen; Aufbauhöhe über Balken ${fm(a.schichten.reduce((q, x) => q + x.dicke, 0))} m`], 10);
}
