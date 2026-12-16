import { normalisiere, type Konfiguration } from '../model/konfiguration';

const KEY_AKTUELL = 'diy-balkon.aktuell';
const KEY_VARIANTEN = 'diy-balkon.varianten';

/**
 * Speicherstände vor dem Aufmaß (Skizze 16.12.) haben noch die geschätzten Hausmaße 3,50 × 1,50 m.
 * Die erste Version mit Aufmaß hat solche Stände mit `fallrohrX` ergänzt zurückgeschrieben, daher zählt auch die alte Nischengröße.
 */
export function vorAufmass(roh: unknown): boolean {
  const h = (roh as { haus?: Record<string, unknown> } | null)?.haus;
  if (!h || typeof h !== 'object') return false;
  return !('fallrohrX' in h) || (Number(h.nischeBreite) === 3.5 && Number(h.nischeTiefe) === 1.5);
}

/** Gespeicherte Variante auf die gemessenen Hausmaße umstellen; die Balkonwerte bleiben. */
export function aufAufmass(roh: unknown): unknown {
  if (!vorAufmass(roh)) return roh;
  const { haus: _alt, ...rest } = roh as Record<string, unknown>;
  return rest;
}

export function ladeAktuell(): Konfiguration | null {
  try {
    const s = localStorage.getItem(KEY_AKTUELL);
    if (!s) return null;
    const roh = JSON.parse(s);
    // Der automatisch gemerkte Stand vor dem Aufmaß passt nicht mehr zum Haus: mit Standardwerten neu starten.
    return vorAufmass(roh) ? null : normalisiere(roh);
  } catch { return null; }
}

export function speichereAktuell(k: Konfiguration) {
  try { localStorage.setItem(KEY_AKTUELL, JSON.stringify(k)); } catch { /* voll/gesperrt */ }
}

export function varianten(): Record<string, Konfiguration> {
  try {
    const roh = JSON.parse(localStorage.getItem(KEY_VARIANTEN) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(roh).map(([n, v]) => [n, normalisiere(aufAufmass(v))]));
  } catch { return {}; }
}

export function speichereVariante(k: Konfiguration) {
  const alle = varianten();
  alle[k.name] = k;
  localStorage.setItem(KEY_VARIANTEN, JSON.stringify(alle));
}

export function loescheVariante(name: string) {
  const alle = varianten();
  delete alle[name];
  localStorage.setItem(KEY_VARIANTEN, JSON.stringify(alle));
}

export function herunterladen(dateiname: string, inhalt: string | Blob, typ = 'text/plain') {
  const blob = typeof inhalt === 'string' ? new Blob([inhalt], { type: typ }) : inhalt;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dateiname;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

export function dateiname(s: string): string {
  return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'variante';
}
