import './style.css';
import { QS_MAX_B, QS_MAX_H, QS_MIN, begrenze, normalisiere, standardKonfiguration, type Konfiguration } from './model/konfiguration';
import { berechneProjekt, type Projekt } from './model/projekt';
import { AUFBAU_IDS, aufbau, aufbauDicke, aufbauLast } from './model/aufbau';
import { HOLZARTEN } from './model/holz';
import { kantenSegment, treppenFussbreite } from './model/geometrie';
import { materialCsv } from './calc/material';
import { Szene3D } from './view3d/szene';
import { PLAENE, plan, explosion, type PlanId } from './view2d/plaene';
import { GRUPPEN, PREIS_LABELS, begrenzeAufFormular, lies, schreibe, type Feld } from './ui/felder';
import { dateiname, herunterladen, ladeAktuell, loescheVariante, speichereAktuell, speichereVariante, varianten } from './ui/speicher';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const eur = (x: number) => x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const eur2 = (x: number) => x.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const zahl = (x: number, d = 2) => x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let k: Konfiguration = begrenzeAufFormular(ladeAktuell() ?? standardKonfiguration());
let p: Projekt = berechneProjekt(k);
let aktiverTab = 't3d';
let aktiverPlan: PlanId = 'grundriss';
let szene: Szene3D | null = null;
let explosionWert = 0;
let planOriginal = false;
let fotoUrl: string | null = null;

// ------------------------------------------------------------ Parameter-Formular

const eingaben = new Map<string, () => void>();

function feldHtml(f: Feld, idx: string): string {
  const id = `f_${idx}`;
  const pf = `data-pfad="${f.pfad}"`;
  const hilfe = 'hilfe' in f && f.hilfe ? `<div class="hilfe">${esc(f.hilfe)}</div>` : '';
  switch (f.typ) {
    case 'zahl':
      return `<div class="feld"><label for="${id}">${esc(f.label)}</label><span class="wert"><input type="number" ${pf} id="${id}" min="${f.min * (f.faktor ?? 1)}" max="${f.max * (f.faktor ?? 1)}" step="${f.step * (f.faktor ?? 1)}"><span class="einheit">${f.einheit ?? ''}</span></span>${f.regler ? `<input type="range" id="${id}_r" min="${f.min}" max="${f.max}" step="${f.step}">` : ''}${hilfe}</div>`;
    case 'auswahl':
      return `<div class="feld"><label for="${id}">${esc(f.label)}</label><span></span><select ${pf} id="${id}">${f.optionen.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>${hilfe}</div>`;
    case 'schalter':
      return `<div class="feld"><label for="${id}">${esc(f.label)}</label><input type="checkbox" ${pf} id="${id}">${hilfe}</div>`;
    case 'querschnitt':
      return `<div class="feld qs"><label>${esc(f.label)}</label><span class="wert"><input type="number" data-pfad="${f.pfad}.b" id="${id}_b" min="${QS_MIN}" max="${QS_MAX_B}" step="10"> × <input type="number" data-pfad="${f.pfad}.h" id="${id}_h" min="${QS_MIN}" max="${QS_MAX_H}" step="10"><span class="einheit">mm</span></span><label class="auto"><input type="checkbox" data-pfad="${f.pfad}.auto" id="${id}_a"> automatisch (kleinster ausreichender Standardquerschnitt)</label>${hilfe}</div>`;
  }
}

function baueFormular() {
  const el = $('parameter');
  el.innerHTML = GRUPPEN.map((g, gi) => `<details ${g.offen ? 'open' : ''}><summary>${esc(g.titel)}</summary>${g.felder.map((f, fi) => feldHtml(f, `${gi}_${fi}`)).join('')}</details>`).join('')
    + `<p class="klein">Vorplanungs-Werkzeug. Ergebnisse ersetzen keine geprüfte Statik und keine Baugenehmigung.</p>`;
  GRUPPEN.forEach((g, gi) => g.felder.forEach((f, fi) => {
    const id = `f_${gi}_${fi}`;
    if (f.typ === 'zahl') {
      const inp = $<HTMLInputElement>(id);
      const reg = f.regler ? $<HTMLInputElement>(`${id}_r`) : null;
      const fak = f.faktor ?? 1;
      eingaben.set(f.pfad, () => {
        const v = lies(k, f.pfad) as number;
        if (document.activeElement !== inp) inp.value = String(Math.round(v * fak * 1000) / 1000);
        if (reg) reg.value = String(v);
      });
      inp.addEventListener('change', () => {
        const v = parseFloat(inp.value.replace(',', '.'));
        if (!Number.isFinite(v)) return;
        aendere(f.pfad, Math.min(f.max, Math.max(f.min, v / fak)));
      });
      reg?.addEventListener('input', () => aendere(f.pfad, parseFloat(reg.value)));
    } else if (f.typ === 'auswahl') {
      const sel = $<HTMLSelectElement>(id);
      eingaben.set(f.pfad, () => { sel.value = String(lies(k, f.pfad)); });
      sel.addEventListener('change', () => aendere(f.pfad, f.pfad === 'tragwerk.stuetzenAnzahl' ? Number(sel.value) : sel.value));
    } else if (f.typ === 'schalter') {
      const cb = $<HTMLInputElement>(id);
      eingaben.set(f.pfad, () => { cb.checked = !!lies(k, f.pfad); });
      cb.addEventListener('change', () => aendere(f.pfad, cb.checked));
    } else {
      const b = $<HTMLInputElement>(`${id}_b`), h = $<HTMLInputElement>(`${id}_h`), a = $<HTMLInputElement>(`${id}_a`);
      const teil = f.pfad.split('.')[1] as 'stuetze' | 'traeger' | 'balken';
      eingaben.set(f.pfad, () => {
        const q = k.tragwerk[teil];
        const erg = p.statik[teil];
        a.checked = q.auto;
        b.disabled = h.disabled = q.auto;
        b.value = String(q.auto ? erg.b : q.b);
        h.value = String(q.auto ? erg.h : q.h);
      });
      const setze = () => {
        const q = k.tragwerk[teil];
        q.auto = a.checked;
        if (!a.checked) { q.b = begrenze(parseInt(b.value), QS_MIN, QS_MAX_B, q.b); q.h = begrenze(parseInt(h.value), QS_MIN, QS_MAX_H, q.h); }
        if (teil === 'stuetze') q.h = q.b;
        neuBerechnen();
      };
      a.addEventListener('change', () => {
        if (!a.checked) { k.tragwerk[teil].b = p.statik[teil].b; k.tragwerk[teil].h = p.statik[teil].h; }
        setze();
      });
      b.addEventListener('change', setze);
      h.addEventListener('change', setze);
    }
  }));
}

function aendere(pfad: string, wert: unknown) {
  schreibe(k, pfad, wert);
  neuBerechnen();
}

function aktualisiereFormular() {
  // Treppenposition auf Kantenlänge begrenzen
  const seg = kantenSegment(p.grundriss, k.treppe.kante);
  const maxPos = seg ? Math.max(0, seg.laenge - treppenFussbreite(k)) : 0;
  GRUPPEN.forEach((g, gi) => g.felder.forEach((f, fi) => {
    if (f.pfad === 'treppe.position') {
      const r = document.getElementById(`f_${gi}_${fi}_r`) as HTMLInputElement | null;
      if (r) r.max = String(Math.round(maxPos * 100) / 100);
    }
  }));
  eingaben.forEach((fn) => fn());
  $<HTMLInputElement>('name').value = k.name;
}

// ------------------------------------------------------------ Neuberechnung

let renderGeplant = false;
function neuBerechnen() {
  const seg = kantenSegment(berechneProjekt(k).grundriss, k.treppe.kante);
  if (seg) k.treppe.position = Math.min(k.treppe.position, Math.max(0, seg.laenge - treppenFussbreite(k)));
  p = berechneProjekt(k);
  speichereAktuell(k);
  if (renderGeplant) return;
  renderGeplant = true;
  requestAnimationFrame(() => {
    renderGeplant = false;
    aktualisiereFormular();
    zeichneKennzahlen();
    zeichneTab();
  });
}

function zeichneKennzahlen() {
  const s = p.statik, t = p.treppe;
  const fehler = p.hinweise.filter((h) => h.stufe === 'fehler').length;
  const warn = p.hinweise.filter((h) => h.stufe === 'warnung').length;
  const z = $('hinweisZahl');
  z.textContent = fehler ? String(fehler) : warn ? String(warn) : '';
  z.className = 'badge' + (fehler ? '' : ' warn');
  $('kennzahlen').innerHTML = [
    `<span class="kz"><b>${zahl(p.grundriss.laenge)} × ${zahl(p.grundriss.tiefe)} m</b> = ${zahl(p.grundriss.flaeche)} m²</span>`,
    `<span class="kz">Aufbau <b>${p.aufbau.id}</b> · ${dickeText(p)}</span>`,
    `<span class="kz ${s.ok ? 'ok' : 'nok'}">Statik ${s.ok ? '✓' : '✗'} · max. η ${Math.round(Math.max(s.balken.etaMax, s.traeger.etaMax, s.stuetze.etaMax) * 100)} %</span>`,
    `<span class="kz">Stütze ${s.stuetze.b}×${s.stuetze.h} · Träger ${s.traeger.b}×${s.traeger.h} · Balken ${s.balken.b}×${s.balken.h}</span>`,
    t.gueltig && t.wendel ? `<span class="kz ${t.steigung > 0.21 || t.auftritt < 0.2 || (t.wendel.ueberdeckt && t.wendel.durchgangshoehe < 2) ? 'warn' : 'ok'}">Wendeltreppe Ø ${zahl(t.breite)} m, ${t.steigungen} × ${(t.steigung * 100).toFixed(1).replace('.', ',')} cm${t.wendel.ueberdeckt ? `, Kopfhöhe ${zahl(t.wendel.durchgangshoehe)} m` : ''}</span>`
    : t.gueltig ? `<span class="kz ${t.steigung > 0.19 || t.steigung < 0.16 ? 'warn' : 'ok'}">Treppe ${t.steigungen} × ${(t.steigung * 100).toFixed(1).replace('.', ',')} cm, Lauf ${zahl(t.lauflaenge)} m</span>` : `<span class="kz nok">Treppe ungültig</span>`,
    `<span class="kz ${p.hoehen.unterkanteVorne < 2.1 ? 'warn' : ''}">UK vorne ${zahl(p.hoehen.unterkanteVorne)} m</span>`,
    `<span class="kz"><b>${eur(p.material.summe)}</b> Material</span>`,
  ].join('');
}

// ------------------------------------------------------------ Tabs

function zeichneTab() {
  switch (aktiverTab) {
    case 't3d': zeichne3D(); break;
    case 'tplaene': zeichnePlan(); break;
    case 'tvergleich': zeichneVergleich(); break;
    case 'tstatik': zeichneStatik(); break;
    case 'tmaterial': zeichneMaterial(); break;
    case 'thinweise': zeichneHinweise(); break;
  }
}

function zeichne3D() {
  if (!szene) {
    try { szene = new Szene3D($('szene')); } catch (e) {
      $('szene').innerHTML = `<div class="inhalt"><div class="hinweis fehler">3D-Ansicht nicht verfügbar (WebGL): ${esc(String(e))}</div></div>`;
      return;
    }
  }
  szene.aktualisiere(p, { explosion: explosionWert, hausZeigen: $<HTMLInputElement>('hausZeigen').checked, baumZeigen: $<HTMLInputElement>('baumZeigen').checked });
}

function zeichnePlan() {
  $('planAuswahl').innerHTML = PLAENE.map((pl) => `<button data-plan="${pl.id}" class="${pl.id === aktiverPlan ? 'aktiv' : ''}">${esc(pl.name)}</button>`).join('')
    + `<span class="trenner"></span><label><input type="checkbox" id="planOriginal" ${planOriginal ? 'checked' : ''}> Originalgröße am Bildschirm</label><span class="klein">Maßstäblich (1:${PLAENE.find((x) => x.id === aktiverPlan)!.massstab}) nur über SVG; der PDF-Druck passt auf die Seitenbreite an.</span>`
    + `<button id="planSvg">SVG ↓</button><button id="planDruck">Alle Pläne drucken / PDF</button>`;
  $('plan').className = 'planflaeche' + (planOriginal ? ' original' : '');
  $('plan').innerHTML = plan(p, aktiverPlan);
}

function dickeText(pp: Projekt) {
  const f = (x: number) => (x * 100).toFixed(1).replace('.', ',');
  const d = aufbauDicke(pp.aufbau), keil = pp.hoehen.keil(pp.grundriss.z1);
  return keil > 0.005 ? `${f(d)}–${f(d + keil)} cm` : `${f(d)} cm`;
}

function sterne(n: number) { return `<span class="sterne">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`; }

function zeichneVergleich() {
  const zeilen = AUFBAU_IDS.map((id) => {
    const kk: Konfiguration = { ...structuredClone(k), balkon: { ...k.balkon, aufbau: id } };
    const pp = berechneProjekt(kk);
    return { id, a: aufbau(id, kk), pp };
  });
  const tab = `<table><tr><th></th>${zeilen.map((z) => `<th>${esc(z.a.name)}</th>`).join('')}</tr>
    <tr><td>Aufbauhöhe über Balken</td>${zeilen.map((z) => `<td class="zahl">${dickeText(z.pp)}</td>`).join('')}</tr>
    <tr><td>Gewicht Aufbau</td>${zeilen.map((z) => `<td class="zahl">${zahl(aufbauLast(z.a) * 1000 / 9.81, 0)} kg/m²</td>`).join('')}</tr>
    <tr><td>Unterkante vorne</td>${zeilen.map((z) => `<td class="zahl">${zahl(z.pp.hoehen.unterkanteVorne)} m</td>`).join('')}</tr>
    <tr><td>Querschnitte Träger / Balken</td>${zeilen.map((z) => `<td class="zahl">${z.pp.statik.traeger.b}×${z.pp.statik.traeger.h} / ${z.pp.statik.balken.b}×${z.pp.statik.balken.h}</td>`).join('')}</tr>
    <tr><td>Materialkosten gesamt</td>${zeilen.map((z) => `<td class="zahl"><b>${eur(z.pp.material.summe)}</b></td>`).join('')}</tr>
    <tr><td>Selbstbau (einfach = 5)</td>${zeilen.map((z) => `<td>${sterne(z.a.diy)}</td>`).join('')}</tr>
    <tr><td>Dichtheit / Schutz Terrasse</td>${zeilen.map((z) => `<td>${sterne(z.a.dichtheit)}</td>`).join('')}</tr>
    <tr><td>Licht für die Terrasse</td>${zeilen.map((z) => `<td>${esc(z.a.licht)}</td>`).join('')}</tr>
    <tr><td>Lebensdauer</td>${zeilen.map((z) => `<td>${esc(z.a.lebensdauer)}</td>`).join('')}</tr>
    <tr><td>Pflege</td>${zeilen.map((z) => `<td>${esc(z.a.pflege)}</td>`).join('')}</tr>
    <tr><td>Warnungen</td>${zeilen.map((z) => `<td>${z.pp.hinweise.filter((h) => h.stufe !== 'info').map((h) => `<div class="klein">• ${esc(h.text)}</div>`).join('') || '–'}</td>`).join('')}</tr>
  </table>`;
  const karten = zeilen.map((z) => `<div class="karte ${z.id === k.balkon.aufbau ? 'gewaehlt' : ''}">
      <h3>${esc(z.a.name)}</h3>
      ${explosion(z.a, z.pp)}
      <b>Vorteile</b><ul>${z.a.vorteile.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
      <b>Nachteile</b><ul>${z.a.nachteile.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>
      <b>Schichten (oben → unten)</b><ul>${z.a.schichten.map((s) => `<li><b>${esc(s.name)}</b>: ${esc(s.beschreibung)}</li>`).join('')}</ul>
      ${z.id === k.balkon.aufbau ? '<b>✓ gewählt</b>' : `<button class="primaer" data-aufbau="${z.id}">Aufbau ${z.id} wählen</button>`}
    </div>`).join('');
  $('vergleich').innerHTML = `<div class="inhalt"><h2>Aufbau-Varianten im Vergleich</h2><p class="klein">Alle Werte für die aktuelle Balkongeometrie. Kosten mit den eingetragenen Preisen.</p>${tab}<div class="vergleich">${karten}</div></div>`;
}

function etaHtml(eta: number) {
  const f = eta > 1 ? 'var(--fehler)' : eta > 0.9 ? 'var(--warn)' : 'var(--gut)';
  return `<div class="eta"><span class="balken"><i style="width:${Math.min(100, eta * 100)}%;background:${f}"></i></span><b>${Math.round(eta * 100)} %</b></div>`;
}

function zeichneStatik() {
  const s = p.statik, l = s.lasten;
  const bauteil = (b: typeof s.balken) => `<div class="karte ${b.ok ? 'ok' : 'nok'}">
    <h3>${esc(b.name)}: ${b.b} × ${b.h} mm ${HOLZARTEN[b.holz].name} ${HOLZARTEN[b.holz].klasse} ${b.auto ? '<span class="klein">(automatisch gewählt)</span>' : '<span class="klein">(manuell)</span>'}</h3>
    <ul>${b.system.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <table><tr><th>Nachweis</th><th>Rechnung</th><th>Ausnutzung η</th></tr>
    ${b.nachweise.map((n) => `<tr><td>${esc(n.name)}</td><td>${esc(n.detail)}</td><td>${etaHtml(n.eta)}</td></tr>`).join('')}</table></div>`;
  $('statik').innerHTML = `<div class="inhalt">
    <div class="hinweis warnung"><b>Vordimensionierung</b> nach EC5-Grundsätzen, vereinfacht (Nutzungsklasse, k<sub>mod</sub>, γ<sub>M</sub> = 1,3). Verbindungen, Aussteifung im Detail, Fundament-Grundbruch und Wind sind nicht vollständig nachgewiesen. Für Bauantrag und Ausführung muss ein Tragwerksplaner rechnen.</div>
    <h2>Lastannahmen</h2>
    <table>
      <tr><td>Eigengewicht Aufbau ${esc(p.aufbau.id)}</td><td class="zahl">${zahl(l.gAufbau)} kN/m²</td></tr>
      <tr><td>Eigengewicht Untersicht</td><td class="zahl">${zahl(l.gUntersicht)} kN/m²</td></tr>
      <tr><td>Nutzlast Balkon q<sub>k</sub></td><td class="zahl">${zahl(l.q)} kN/m²</td></tr>
      <tr><td>Schnee auf dem Balkon (μ·s<sub>k</sub>)</td><td class="zahl">${zahl(l.s)} kN/m²</td></tr>
      <tr><td>Bemessungswert Fläche (ohne Holzeigengewicht)</td><td class="zahl"><b>${zahl(l.edFlaeche)} kN/m²</b></td></tr>
      <tr><td colspan="2" class="klein">${esc(l.kombination)}</td></tr>
    </table>
    <h2>Bauteile</h2>
    ${bauteil(s.balken)}${bauteil(s.traeger)}${bauteil(s.stuetze)}
    <h2>Fundamente, Treppe, Verankerung</h2>
    <table>
      <tr><td>Stützenlast (Bemessung / charakteristisch)</td><td class="zahl">${zahl(s.stuetzenlastD, 1)} kN / ${zahl(s.stuetzenlastK, 1)} kN</td></tr>
      <tr><td>Punktfundament je Stütze (Sohlwiderstand ${k.lasten.sohlwiderstand} kN/m²)</td><td class="zahl"><b>${zahl(s.fundamentSeite)} × ${zahl(s.fundamentSeite)} × ${zahl(s.fundamentTiefe)} m</b></td></tr>
      <tr><td>Auflagerlast Treppe am Balkon (Bemessung)</td><td class="zahl">${zahl(s.treppenlastD, 1)} kN</td></tr>
      <tr><td>Horizontale Wandanker (Holmlast + Imperfektion)</td><td class="zahl">${s.ankerAnzahl} Stk à ${zahl(s.ankerKraftD, 1)} kN</td></tr>
    </table>
    <p class="klein">Anker werden nur horizontal belastet und gehen durch die Klinker-Vorsatzschale in die tragende Wand (Injektionsanker mit Distanzhülse). Die Klinkerschale selbst ist nicht tragfähig.</p>
  </div>`;
}

function zeichneMaterial() {
  const m = p.material;
  let gruppe = '';
  const zeilen = m.positionen.map((x) => {
    const kopf = x.gruppe !== gruppe ? `<tr class="gruppe"><td colspan="6">${esc((gruppe = x.gruppe))}</td></tr>` : '';
    return `${kopf}<tr><td>${esc(x.bezeichnung)}${x.hinweis ? `<div class="klein">${esc(x.hinweis)}</div>` : ''}</td><td class="zahl">${zahl(x.menge, x.einheit === 'Stk' ? 0 : 2)}</td><td>${esc(x.einheit)}</td><td class="zahl">${eur2(x.einzelpreis)}</td><td class="zahl">${eur2(x.summe)}</td><td class="zahl">${x.volumen ? zahl(x.volumen, 3) + ' m³' : ''}</td></tr>`;
  }).join('');
  const holz = Object.entries(m.holzVolumen).map(([id, v]) => `<tr><td>${HOLZARTEN[id as keyof typeof HOLZARTEN].name} ${HOLZARTEN[id as keyof typeof HOLZARTEN].klasse}</td><td class="zahl">${zahl(v!, 3)} m³</td></tr>`).join('');
  const preise = Object.keys(k.preise).map((key) => {
    const [label, einheit] = PREIS_LABELS[key] ?? [key, ''];
    const id = esc(key);
    return `<label for="p_${id}">${esc(label)}</label><input type="number" step="any" min="0" id="p_${id}" data-preis="${id}" value="${Number(k.preise[key]) || 0}"><span class="klein">${esc(einheit)}</span>`;
  }).join('');
  $('material').innerHTML = `<div class="inhalt">
    <div class="werkzeug" style="padding:0 0 8px;border:none"><button id="csv">CSV ↓</button><button id="materialDruck">Drucken</button><span class="klein">Mengen inkl. ca. 10 % Verschnitt bei Holz. Preise sind grobe Startwerte (2026), bitte anpassen.</span></div>
    <table><tr><th>Position</th><th class="zahl">Menge</th><th>Einheit</th><th class="zahl">Einzelpreis</th><th class="zahl">Summe</th><th class="zahl">Holz</th></tr>${zeilen}
    <tr class="summe"><td colspan="4">Summe Material (brutto, ohne Werkzeug, Genehmigung, Statiker)</td><td class="zahl">${eur2(m.summe)}</td><td></td></tr></table>
    <h2>Holz-Bestellmengen</h2><table style="max-width:420px">${holz}</table>
    <h2>Preise bearbeiten</h2><div class="preise">${preise}</div>
    <p><button id="preiseStandard">Preise auf Standard zurücksetzen</button></p>
  </div>`;
}

function zeichneHinweise() {
  const reihen: Record<string, number> = { fehler: 0, warnung: 1, info: 2 };
  const liste = [...p.hinweise].sort((a, b) => reihen[a.stufe] - reihen[b.stufe]);
  $('hinweise').innerHTML = `<div class="inhalt"><h2>Hinweise & Prüfungen</h2>${liste.map((h) => `<div class="hinweis ${h.stufe}"><b>${h.stufe === 'fehler' ? 'Fehler' : h.stufe === 'warnung' ? 'Warnung' : 'Info'}:</b> ${esc(h.text)}</div>`).join('')}</div>`;
}

// ------------------------------------------------------------ Druck

function druckeAlles() {
  const seiten = PLAENE.map((pl) => `<div class="seite">${plan(p, pl.id)}</div>`).join('');
  zeichneMaterial();
  const tabelle = $('material').querySelector('table')!.outerHTML;
  $('druck').innerHTML = seiten + `<div class="seite"><h2>Materialliste – ${esc(k.name)}</h2>${tabelle}</div>`;
  window.print();
}

function ladeBild(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fehler) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehler; i.src = src; });
}

/** 3D-Bild auf das Foto legen, wie in der Ansicht (Foto „cover“, Modell mit eingestellter Deckkraft). */
async function mitFoto(modell: string, foto: string, deckkraft: number): Promise<string> {
  const [m, f] = await Promise.all([ladeBild(modell), ladeBild(foto)]);
  const c = document.createElement('canvas');
  c.width = m.width; c.height = m.height;
  const g = c.getContext('2d')!;
  const s = Math.max(c.width / f.width, c.height / f.height);
  g.drawImage(f, (c.width - f.width * s) / 2, (c.height - f.height * s) / 2, f.width * s, f.height * s);
  g.globalAlpha = deckkraft;
  g.drawImage(m, 0, 0);
  return c.toDataURL('image/png');
}

// ------------------------------------------------------------ Ereignisse

function wechsleTab(tab: string) {
  aktiverTab = tab;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('aktiv', (b as HTMLElement).dataset.tab === tab));
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('aktiv', t.id === tab));
  zeichneTab();
}

function fuelleVariantenListe() {
  const sel = $<HTMLSelectElement>('laden');
  const namen = Object.keys(varianten()).sort();
  sel.innerHTML = `<option value="">Variante laden… (${namen.length})</option>` + namen.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
}

function setzeKonfiguration(neu: Konfiguration) {
  k = begrenzeAufFormular(neu);
  neuBerechnen();
}

function init() {
  baueFormular();
  fuelleVariantenListe();
  $('tabs').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.tab) wechsleTab(b.dataset.tab);
  });
  $<HTMLInputElement>('name').addEventListener('change', (e) => { k.name = (e.target as HTMLInputElement).value.trim() || 'Variante'; neuBerechnen(); });
  $('speichern').addEventListener('click', () => {
    speichereVariante(structuredClone(k));
    fuelleVariantenListe();
    $<HTMLSelectElement>('laden').value = k.name;
  });
  $('laden').addEventListener('change', (e) => {
    const n = (e.target as HTMLSelectElement).value;
    const v = varianten()[n];
    if (v) setzeKonfiguration(v);
  });
  $('loeschen').addEventListener('click', () => {
    const n = $<HTMLSelectElement>('laden').value;
    if (n && confirm(`Variante „${n}“ löschen?`)) { loescheVariante(n); fuelleVariantenListe(); }
  });
  $('exportJson').addEventListener('click', () => herunterladen(`${dateiname(k.name)}.json`, JSON.stringify(k, null, 2), 'application/json'));
  $<HTMLInputElement>('importJson').addEventListener('change', async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try { setzeKonfiguration(normalisiere(JSON.parse(await f.text()))); } catch (err) { alert(`Import fehlgeschlagen: ${err}`); }
    (e.target as HTMLInputElement).value = '';
  });
  $('zuruecksetzen').addEventListener('click', () => { if (confirm('Alle Werte auf Standard zurücksetzen? (Gespeicherte Varianten bleiben erhalten.)')) setzeKonfiguration(standardKonfiguration()); });

  // 3D
  document.querySelectorAll<HTMLButtonElement>('[data-kamera]').forEach((b) => b.addEventListener('click', () => szene?.setzeKamera(b.dataset.kamera as any)));
  $('hausZeigen').addEventListener('change', () => zeichne3D());
  $('baumZeigen').addEventListener('change', () => zeichne3D());
  $<HTMLInputElement>('explosion').addEventListener('input', (e) => { explosionWert = parseFloat((e.target as HTMLInputElement).value); zeichne3D(); });
  $<HTMLInputElement>('foto').addEventListener('change', (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f || !szene) return;
    const r = new FileReader();
    r.onload = () => {
      fotoUrl = r.result as string;
      szene!.setzeFoto(fotoUrl, parseFloat($<HTMLInputElement>('fotoDeckkraft').value));
      $('fotoRegler').hidden = false;
    };
    r.readAsDataURL(f);
    (e.target as HTMLInputElement).value = '';
  });
  $<HTMLInputElement>('fotoDeckkraft').addEventListener('input', (e) => szene?.setzeFoto(fotoUrl, parseFloat((e.target as HTMLInputElement).value)));
  $<HTMLInputElement>('fov').addEventListener('input', (e) => szene?.setzeBrennweite(parseFloat((e.target as HTMLInputElement).value)));
  $('fotoWeg').addEventListener('click', () => { fotoUrl = null; szene?.setzeFoto(null); $('fotoRegler').hidden = true; });
  $('bild3d').addEventListener('click', async () => {
    if (!szene) return;
    let url = szene.screenshot();
    if (fotoUrl) {
      try { url = await mitFoto(url, fotoUrl, parseFloat($<HTMLInputElement>('fotoDeckkraft').value)); }
      catch { alert('Das Foto konnte nicht in das PNG übernommen werden; es wird nur das 3D-Modell gespeichert.'); }
    }
    const blob = await (await fetch(url)).blob();
    herunterladen(`${dateiname(k.name)}-3d.png`, blob);
  });

  // Pläne
  $('planAuswahl').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.dataset.plan) { aktiverPlan = b.dataset.plan as PlanId; zeichnePlan(); }
    if (b.id === 'planSvg') herunterladen(`${dateiname(k.name)}-${aktiverPlan}.svg`, plan(p, aktiverPlan), 'image/svg+xml');
    if (b.id === 'planDruck') druckeAlles();
  });
  $('planAuswahl').addEventListener('change', (e) => {
    if ((e.target as HTMLElement).id === 'planOriginal') { planOriginal = (e.target as HTMLInputElement).checked; zeichnePlan(); }
  });

  // Vergleich
  $('vergleich').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b?.dataset.aufbau) aendere('balkon.aufbau', b.dataset.aufbau);
  });

  // Material
  $('material').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    if (b.id === 'csv') herunterladen(`${dateiname(k.name)}-material.csv`, materialCsv(p.material), 'text/csv');
    if (b.id === 'materialDruck') {
      $('druck').innerHTML = `<div class="seite"><h2>Materialliste – ${esc(k.name)}</h2>${$('material').querySelector('table')!.outerHTML}</div>`;
      window.print();
    }
    if (b.id === 'preiseStandard') { k.preise = { ...standardKonfiguration().preise }; neuBerechnen(); }
  });
  $('material').addEventListener('change', (e) => {
    const inp = e.target as HTMLInputElement;
    if (inp.dataset.preis) {
      const v = parseFloat(inp.value.replace(',', '.'));
      if (Number.isFinite(v) && v >= 0) { k.preise[inp.dataset.preis] = v; neuBerechnen(); }
    }
  });

  neuBerechnen();
}

init();
