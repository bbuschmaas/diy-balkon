/** Kleine SVG-Helfer für Pläne. Zeichnungseinheit: Millimeter (1 m = 1000). */

export const MM = 1000;
export const MASSSTAB = 50;

export const fm = (m: number) => m.toFixed(2).replace('.', ',');
export const fcm = (m: number) => (m * 100).toFixed(1).replace('.', ',').replace(/,0$/, '');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class Zeichnung {
  private teile: string[] = [];
  /** Skalierung von Schrift und Maßsymbolen (1 = Maßstab 1:50). */
  constructor(public s = 1) {}
  minX = Infinity; minY = Infinity; maxX = -Infinity; maxY = -Infinity;

  private box(x: number, y: number) {
    this.minX = Math.min(this.minX, x); this.maxX = Math.max(this.maxX, x);
    this.minY = Math.min(this.minY, y); this.maxY = Math.max(this.maxY, y);
  }

  roh(s: string) { this.teile.push(s); }

  linie(x1: number, y1: number, x2: number, y2: number, cls = 'm') {
    this.box(x1, y1); this.box(x2, y2);
    this.teile.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${cls}"/>`);
  }

  rechteck(x: number, y: number, w: number, h: number, cls = 'm', fill?: string) {
    const x0 = Math.min(x, x + w), y0 = Math.min(y, y + h);
    this.box(x0, y0); this.box(x0 + Math.abs(w), y0 + Math.abs(h));
    this.teile.push(`<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${Math.abs(w).toFixed(1)}" height="${Math.abs(h).toFixed(1)}" class="${cls}"${fill ? ` style="fill:${fill}"` : ''}/>`);
  }

  polygon(p: [number, number][], cls = 'm', fill?: string) {
    p.forEach(([x, y]) => this.box(x, y));
    this.teile.push(`<polygon points="${p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" class="${cls}"${fill ? ` style="fill:${fill}"` : ''}/>`);
  }

  polylinie(p: [number, number][], cls = 'm') {
    p.forEach(([x, y]) => this.box(x, y));
    this.teile.push(`<polyline points="${p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}" class="${cls}" style="fill:none"/>`);
  }

  text(x: number, y: number, s: string, opt: { groesse?: number; anker?: 'start' | 'middle' | 'end'; drehung?: number; cls?: string } = {}) {
    const g = (opt.groesse ?? 110) * this.s;
    const w = s.length * g * 0.55;
    const a = opt.anker ?? 'start';
    if (!opt.drehung) {
      const xl = a === 'start' ? x : a === 'middle' ? x - w / 2 : x - w;
      this.box(xl, y - g); this.box(xl + w, y + g * 0.3);
    } else {
      this.box(x - g, y - w / 2); this.box(x + g, y + w / 2);
    }
    const rot = opt.drehung ? ` transform="rotate(${opt.drehung} ${x.toFixed(1)} ${y.toFixed(1)})"` : '';
    this.teile.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${g}" text-anchor="${a}" class="${opt.cls ?? 't'}"${rot}>${esc(s)}</text>`);
  }

  /** Horizontale Maßkette: Punkte xs auf Höhe y, Hilfslinien ab yRef. */
  massH(xs: number[], y: number, yRef?: number) {
    const s = [...xs].sort((a, b) => a - b);
    for (const x of s) {
      if (yRef !== undefined) this.linie(x, yRef, x, y + (y > yRef ? 60 : -60) * this.s, 'd');
      this.linie(x - 40 * this.s, y + 40 * this.s, x + 40 * this.s, y - 40 * this.s, 'mt');
    }
    this.linie(s[0] - 80 * this.s, y, s[s.length - 1] + 80 * this.s, y, 'd');
    for (let i = 0; i < s.length - 1; i++) {
      const l = s[i + 1] - s[i];
      if (l < 1) continue;
      this.text((s[i] + s[i + 1]) / 2, y - 30 * this.s, fm(l / MM), { anker: 'middle', groesse: l < 400 * this.s ? 80 : 100 });
    }
  }

  massV(ys: number[], x: number, xRef?: number) {
    const s = [...ys].sort((a, b) => a - b);
    for (const y of s) {
      if (xRef !== undefined) this.linie(xRef, y, x + (x > xRef ? 60 : -60) * this.s, y, 'd');
      this.linie(x - 40 * this.s, y + 40 * this.s, x + 40 * this.s, y - 40 * this.s, 'mt');
    }
    this.linie(x, s[0] - 80 * this.s, x, s[s.length - 1] + 80 * this.s, 'd');
    for (let i = 0; i < s.length - 1; i++) {
      const l = s[i + 1] - s[i];
      if (l < 1) continue;
      this.text(x - 30 * this.s, (s[i] + s[i + 1]) / 2, fm(l / MM), { anker: 'middle', drehung: -90, groesse: l < 400 * this.s ? 80 : 100 });
    }
  }

  /** Höhenkote (Dreieck + Text) an Position x/y, Wert in m über Terrasse. */
  kote(x: number, y: number, wert: number, text?: string, rechts = true) {
    const k = this.s;
    this.polygon([[x, y], [x - 50 * k, y - 80 * k], [x + 50 * k, y - 80 * k]], 'm', '#000');
    const v = (wert >= 0 ? '+' : '±') + fm(wert);
    this.linie(x - 120 * k, y, x + 120 * k, y, 'm');
    this.text(rechts ? x + 80 * k : x - 80 * k, y - 100 * k, wert === 0 ? '±0,00' + (text ? `  ${text}` : '') : v + (text ? `  ${text}` : ''), { groesse: 95, anker: rechts ? 'start' : 'end' });
  }

  /** Erzeugt das SVG inkl. Schriftfeld. */
  svg(titel: string, untertitel: string[], massstab = MASSSTAB): string {
    const k = this.s;
    const rand = 300 * k;
    const sfH = (120 + untertitel.length * 120 + 80) * k;
    const x0 = this.minX - rand, y0 = this.minY - rand;
    let w = this.maxX - this.minX + 2 * rand;
    const h = this.maxY - this.minY + 2 * rand + sfH;
    w = Math.max(w, 5200 * k);
    const yS = this.maxY + rand;
    const sf = [
      `<rect x="${x0 + 50 * k}" y="${yS}" width="${w - 100 * k}" height="${sfH - 50 * k}" class="m" style="fill:#fff"/>`,
      `<text x="${x0 + 150 * k}" y="${yS + 150 * k}" font-size="${130 * k}" class="t" font-weight="bold">${esc(titel)}</text>`,
      ...untertitel.map((u, i) => `<text x="${x0 + 150 * k}" y="${yS + (290 + i * 120) * k}" font-size="${95 * k}" class="t">${esc(u)}</text>`),
      `<text x="${x0 + w - 150 * k}" y="${yS + 150 * k}" font-size="${110 * k}" class="t" text-anchor="end">M 1:${massstab}</text>`,
    ].join('');
    const wMm = w / massstab, hMm = h / massstab;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" width="${wMm.toFixed(1)}mm" height="${hMm.toFixed(1)}mm" class="plan">
<defs>
<style>
.plan{background:#fff}
.t{font-family:Arial,Helvetica,sans-serif;fill:#000}
.tg{font-family:Arial,Helvetica,sans-serif;fill:#666}
.m{stroke:#000;stroke-width:12;fill:none}
.dick{stroke:#000;stroke-width:30;fill:none}
.duenn{stroke:#000;stroke-width:6;fill:none}
.mt{stroke:#000;stroke-width:14}
.d{stroke:#000;stroke-width:5;fill:none}
.v{stroke:#000;stroke-width:8;stroke-dasharray:60 40;fill:none}
.a{stroke:#555;stroke-width:6;stroke-dasharray:200 40 20 40;fill:none}
.hell{stroke:#888;stroke-width:6;fill:none}
.wand{stroke:#000;stroke-width:25;fill:url(#schraffur)}
.klinker{stroke:#000;stroke-width:12;fill:url(#klinker)}
.holz{stroke:#000;stroke-width:10;fill:#e9d3a6}
.holzS{stroke:#000;stroke-width:10;fill:url(#holzschnitt)}
.stahl{stroke:#000;stroke-width:8;fill:#c9cdd2}
.beton{stroke:#000;stroke-width:10;fill:url(#beton)}
.glas{stroke:#000;stroke-width:8;fill:#dbe9f2}
</style>
<pattern id="schraffur" width="80" height="80" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="80" height="80" fill="#f2f2f2"/><line x1="0" y1="0" x2="0" y2="80" stroke="#000" stroke-width="6"/></pattern>
<pattern id="klinker" width="250" height="81" patternUnits="userSpaceOnUse"><rect width="250" height="81" fill="#f6e4dc"/><path d="M0 0H250M0 40.5H250M0 0V40.5M125 40.5V81" stroke="#b07060" stroke-width="4" fill="none"/></pattern>
<pattern id="holzschnitt" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="60" height="60" fill="#e9d3a6"/><line x1="0" y1="0" x2="0" y2="60" stroke="#8a6a3a" stroke-width="5"/></pattern>
<pattern id="beton" width="120" height="120" patternUnits="userSpaceOnUse"><rect width="120" height="120" fill="#eee"/><circle cx="30" cy="30" r="8" fill="#888"/><circle cx="90" cy="70" r="6" fill="#888"/><circle cx="50" cy="100" r="5" fill="#888"/></pattern>
<marker id="pfeil" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#000"/></marker>
</defs>
<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="#fff"/>
${this.teile.join('\n')}
${sf}
</svg>`;
  }
}
