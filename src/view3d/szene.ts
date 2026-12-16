import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Projekt } from '../model/projekt';
import { HAUS } from '../model/haus';
import { HOLZARTEN } from '../model/holz';
import { STIRNBRETT_DICKE, STUETZENFUSS_HOEHE, WANDABSTAND, WENDEL_STUFE_DICKE, baumMitte, fallrohrMitte } from '../model/geometrie';

export interface Ansichtsoptionen {
  hausZeigen: boolean;
  baumZeigen: boolean;
  explosion: number;
  untersichtZeigen: boolean;
}

type Kamera = 'perspektive' | 'vorne' | 'links' | 'oben' | 'garten';

/** Prozedurale Klinkertextur, 1 Kachel = 1,00 × 0,975 m (4 Steine × 12 Schichten). */
function klinkerTextur(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 500;
  const g = c.getContext('2d')!;
  g.fillStyle = '#cfc7bd';
  g.fillRect(0, 0, c.width, c.height);
  const rows = 12, cols = 4;
  const bw = c.width / cols, bh = c.height / rows;
  const fuge = 5;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let i = -1; i <= cols; i++) {
      const hue = 8 + rnd() * 14, sat = 45 + rnd() * 20, lig = 30 + rnd() * 14;
      g.fillStyle = `hsl(${hue},${sat}%,${lig}%)`;
      g.fillRect(i * bw + off + fuge / 2, r * bh + fuge / 2, bw - fuge, bh - fuge);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 1.0, 1 / 0.975);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function gitterTextur(farbe: string, linien: string, n = 8): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = farbe; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = linien; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo((i * 128) / n, 0); g.lineTo((i * 128) / n, 128); g.stroke();
    g.beginPath(); g.moveTo(0, (i * 128) / n); g.lineTo(128, (i * 128) / n); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** UVs einer BoxGeometry auf Weltmeter umrechnen (für gekachelte Texturen). */
function weltUV(geo: THREE.BoxGeometry, w: number, h: number, d: number) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const masse: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * masse[f][0], uv.getY(i) * masse[f][1]);
    }
  }
  uv.needsUpdate = true;
}

export class Szene3D {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private haus = new THREE.Group();
  private baum = new THREE.Group();
  private balkon = new THREE.Group();
  private mats = new Map<string, THREE.Material>();
  private klinker = klinkerTextur();
  private dirty = true;
  private projekt?: Projekt;
  private optionen: Ansichtsoptionen = { hausZeigen: true, baumZeigen: true, explosion: 0, untersichtZeigen: true };
  private beobachter: ResizeObserver;
  fotoModus = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.scene.background = new THREE.Color('#dfe9f3');
    this.scene.fog = new THREE.Fog('#dfe9f3', 40, 120);

    const hemi = new THREE.HemisphereLight('#ffffff', '#7a8a6a', 1.1);
    this.scene.add(hemi);
    const sonne = new THREE.DirectionalLight('#fff4e0', 2.2);
    sonne.position.set(-8, 14, 10);
    sonne.castShadow = true;
    sonne.shadow.mapSize.set(2048, 2048);
    const sc = sonne.shadow.camera as THREE.OrthographicCamera;
    sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50;
    sonne.shadow.bias = -0.0005;
    sonne.target.position.set(1.5, 0, 1);
    this.scene.add(sonne, sonne.target);

    const rasen = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: '#7d9b5b' }));
    rasen.rotation.x = -Math.PI / 2;
    rasen.position.y = -0.005;
    rasen.receiveShadow = true;
    this.scene.add(rasen);
    this.scene.add(this.haus, this.baum, this.balkon);

    this.beobachter = new ResizeObserver(() => this.groesse());
    this.beobachter.observe(container);
    this.groesse();
    this.setzeKamera('perspektive');
    const loop = () => {
      requestAnimationFrame(loop);
      const bewegt = this.controls.update();
      if (this.dirty || bewegt) {
        this.renderer.render(this.scene, this.camera);
        this.dirty = false;
      }
    };
    loop();
  }

  private groesse() {
    const w = this.container.clientWidth || 800, h = this.container.clientHeight || 600;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private mat(farbe: string, opt: { metall?: boolean; transparent?: number; textur?: THREE.Texture; rau?: number } = {}): THREE.Material {
    const key = `${farbe}|${opt.metall}|${opt.transparent}|${opt.textur?.uuid}|${opt.rau}`;
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: farbe,
        metalness: opt.metall ? 0.6 : 0,
        roughness: opt.rau ?? (opt.metall ? 0.45 : 0.85),
        map: opt.textur ?? null,
        transparent: opt.transparent !== undefined,
        opacity: opt.transparent ?? 1,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  private box(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, schatten = true): THREE.Mesh {
    const geo = new THREE.BoxGeometry(Math.max(w, 0.002), Math.max(h, 0.002), Math.max(d, 0.002));
    if ((mat as THREE.MeshStandardMaterial).map) weltUV(geo, w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = schatten;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  setzeKamera(k: Kamera) {
    const p = this.projekt;
    const cx = p ? (p.grundriss.x0 + p.grundriss.x1) / 2 : 1.75;
    const cz = p ? p.grundriss.z1 / 2 : 0.75;
    const ziel = new THREE.Vector3(cx, 2.0, cz);
    const pos: Record<Kamera, THREE.Vector3> = {
      perspektive: new THREE.Vector3(cx - 6, 4.5, cz + 8),
      garten: new THREE.Vector3(cx - 2, 1.7, cz + 10),
      vorne: new THREE.Vector3(cx, 2.2, cz + 14),
      links: new THREE.Vector3(cx - 14, 2.2, cz),
      oben: new THREE.Vector3(cx, 16, cz + 0.01),
    };
    this.camera.position.copy(pos[k]);
    this.controls.target.copy(ziel);
    this.controls.update();
    this.dirty = true;
  }

  setzeFoto(url: string | null, deckkraft = 1) {
    this.fotoModus = !!url;
    this.container.style.backgroundImage = url ? `url(${url})` : '';
    this.container.style.backgroundSize = 'cover';
    this.container.style.backgroundPosition = 'center';
    this.scene.background = url ? null : new THREE.Color('#dfe9f3');
    (this.scene.fog as THREE.Fog).far = url ? 1e6 : 120;
    this.renderer.domElement.style.opacity = String(deckkraft);
    this.scene.children.forEach((c) => { if ((c as THREE.Mesh).geometry instanceof THREE.PlaneGeometry) c.visible = !url; });
    this.dirty = true;
  }

  setzeBrennweite(fov: number) {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  screenshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  aktualisiere(p: Projekt, opt: Partial<Ansichtsoptionen> = {}) {
    const erstes = !this.projekt;
    this.projekt = p;
    this.optionen = { ...this.optionen, ...opt };
    this.baueHaus(p);
    this.baueBalkon(p);
    this.haus.visible = this.optionen.hausZeigen;
    this.baum.visible = this.optionen.baumZeigen;
    if (erstes) this.setzeKamera('perspektive');
    this.dirty = true;
  }

  private leeren(g: THREE.Group) {
    g.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
    g.clear();
  }

  // ------------------------------------------------------------- Haus

  private fenster(parent: THREE.Object3D, breite: number, hoehe: number, fluegel: number, pos: THREE.Vector3, drehY: number) {
    const g = new THREE.Group();
    const weiss = this.mat('#f4f4f2', { rau: 0.5 });
    const glas = this.mat('#9fb8c8', { transparent: 0.55, rau: 0.1, metall: true });
    // Bündig in der Fassade: alles liegt in einer 1–1,5 cm dünnen Schicht vor der Wandfläche (pos = Wandebene).
    const r = 0.07, t = 0.01, zR = t / 2;
    this.box(g, breite, r, t, weiss, 0, r / 2, zR);
    this.box(g, breite, r, t, weiss, 0, hoehe - r / 2, zR);
    this.box(g, r, hoehe, t, weiss, -breite / 2 + r / 2, hoehe / 2, zR);
    this.box(g, r, hoehe, t, weiss, breite / 2 - r / 2, hoehe / 2, zR);
    for (let i = 1; i < fluegel; i++) this.box(g, r * 1.2, hoehe, t, weiss, -breite / 2 + (breite * i) / fluegel, hoehe / 2, zR);
    this.box(g, breite - 2 * r, hoehe - 2 * r, 0.002, glas, 0, hoehe / 2, 0.004, false);
    // Sprossen (3 Felder hoch, je Flügel geteilt)
    const sp = 0.025;
    for (let i = 1; i < 3; i++) this.box(g, breite - 2 * r, sp, 0.01, weiss, 0, r + ((hoehe - 2 * r) * i) / 3, 0.008, false);
    for (let f = 0; f < fluegel; f++) this.box(g, sp, hoehe - 2 * r, 0.01, weiss, -breite / 2 + (breite * (f + 0.5)) / fluegel, hoehe / 2, 0.008, false);
    // Laibung (dunkle Öffnung)
    this.box(g, breite + 0.02, hoehe + 0.02, 0.002, this.mat('#2a2a2a'), 0, hoehe / 2, 0.002, false);
    g.position.copy(pos);
    g.rotation.y = drehY;
    parent.add(g);
  }

  private baueHaus(p: Projekt) {
    this.leeren(this.haus);
    this.leeren(this.baum);
    const k = p.k;
    const nb = k.haus.nischeBreite, nt = k.haus.nischeTiefe;
    const bR = HAUS.breiteRechts, tH = HAUS.tiefeHinten, tr = HAUS.traufe;
    const kl = this.mat('#ffffff', { textur: this.klinker });
    const B = nb + bR;
    this.box(this.haus, B, tr, tH, kl, B / 2, tr / 2, -tH / 2);
    this.box(this.haus, bR, tr, nt + 0.001, kl, nb + bR / 2, tr / 2, nt / 2);
    // Satteldach, First entlang x
    const dachMat = this.mat('#5b2a22', { rau: 0.7 });
    const ue = 0.4;
    const tiefe = tH + nt + 2 * ue;
    const zM = (nt - tH) / 2;
    const firstH = HAUS.firstUeberTraufe;
    const halb = tiefe / 2;
    const neigung = Math.atan2(firstH, halb);
    const flL = Math.hypot(halb, firstH);
    for (const s of [-1, 1]) {
      const m = this.box(this.haus, B + 2 * ue, 0.12, flL, dachMat, B / 2, tr + firstH / 2, zM + (s * halb) / 2);
      m.rotation.x = s * neigung;
    }
    // Giebeldreiecke
    const giebel = new THREE.Shape();
    giebel.moveTo(-halb + ue, 0); giebel.lineTo(halb - ue, 0); giebel.lineTo(0, firstH - 0.05); giebel.closePath();
    const gGeo = new THREE.ShapeGeometry(giebel);
    for (const x of [0, B]) {
      const m = new THREE.Mesh(gGeo, this.mat('#a0523d'));
      m.position.set(x + (x === 0 ? -0.005 : 0.005), tr, zM);
      m.rotation.y = -Math.PI / 2;
      (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      this.haus.add(m);
    }
    // Öffnungen
    const og = k.haus.hoeheOG + k.haus.schwelleUeberFFB;
    const xTM = k.haus.tuerRueckAbstand + k.haus.tuerRueckBreite / 2;
    this.fenster(this.haus, k.haus.tuerRueckBreite, k.haus.tuerHoehe, 2, new THREE.Vector3(xTM, og, 0), 0);
    this.fenster(this.haus, HAUS.egTuerBreite, HAUS.egTuerHoehe, 2, new THREE.Vector3(nb / 2, 0, 0), 0);
    this.fenster(this.haus, k.haus.tuerRechtsBreite, k.haus.tuerHoehe, 1, new THREE.Vector3(nb, og, k.haus.tuerRechtsAbstand + k.haus.tuerRechtsBreite / 2), -Math.PI / 2);
    this.fenster(this.haus, k.haus.tuerRechtsBreite, HAUS.egTuerHoehe, 1, new THREE.Vector3(nb, 0, k.haus.tuerRechtsAbstand + k.haus.tuerRechtsBreite / 2), -Math.PI / 2);
    // Terrasse
    const ter = gitterTextur('#b9b4ab', '#8f8a82', 4);
    // Linke Hauswand: Fenster EG + OG
    const zLF = -(HAUS.linksFensterAbstand + HAUS.linksFensterBreite / 2);
    this.fenster(this.haus, HAUS.linksFensterBreite, HAUS.egFensterHoehe, 1, new THREE.Vector3(0, HAUS.egFensterBruestung, zLF), -Math.PI / 2);
    this.fenster(this.haus, HAUS.linksFensterBreite, HAUS.ogFensterHoehe, 1, new THREE.Vector3(0, k.haus.hoeheOG + HAUS.ogFensterBruestung, zLF), -Math.PI / 2);
    // Anbau hinten links (Klinker, gleiche Höhe)
    const aB = HAUS.anbauBreite, aT = HAUS.anbauTiefe, aZ = -tH - aT / 2;
    this.box(this.haus, aB, tr, aT, kl, -aB / 2, tr / 2, aZ);
    const aHalb = aT / 2 + ue, aFl = Math.hypot(aHalb, firstH);
    for (const s of [-1, 1]) {
      const m = this.box(this.haus, aB + ue, 0.12, aFl, dachMat, -aB / 2 - ue / 2, tr + firstH / 2, aZ + (s * aHalb) / 2);
      m.rotation.x = s * Math.atan2(firstH, aHalb);
    }
    const aGiebel = new THREE.Shape();
    aGiebel.moveTo(-aT / 2, 0); aGiebel.lineTo(aT / 2, 0); aGiebel.lineTo(0, firstH - 0.05); aGiebel.closePath();
    const aGm = new THREE.Mesh(new THREE.ShapeGeometry(aGiebel), this.mat('#a0523d'));
    aGm.position.set(-aB - 0.005, tr, aZ);
    aGm.rotation.y = -Math.PI / 2;
    (aGm.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    this.haus.add(aGm);
    const tt = k.haus.terrasseTiefe;
    this.box(this.haus, nb, 0.04, tt, this.mat('#ffffff', { textur: ter }), nb / 2, 0.0, tt / 2, false).receiveShadow = true;
    // Fallrohr (Bestand)
    const fr = fallrohrMitte(k);
    const rohr = new THREE.Mesh(new THREE.CylinderGeometry(HAUS.fallrohrD / 2, HAUS.fallrohrD / 2, tr, 16), this.mat('#9aa0a6', { metall: true }));
    rohr.position.set(fr.x, tr / 2, fr.z);
    rohr.castShadow = true;
    this.haus.add(rohr);
    // Baum
    const bm = baumMitte(k);
    const stammH = 3.5;
    const stamm = new THREE.Mesh(new THREE.CylinderGeometry(HAUS.baumStammD / 2 * 0.8, HAUS.baumStammD / 2, stammH, 16), this.mat('#6b4f36', { rau: 0.9, transparent: 0.5 }));
    stamm.position.set(bm.x, stammH / 2, bm.z);
    this.baum.add(stamm);
    const krone = new THREE.Mesh(new THREE.SphereGeometry(HAUS.baumKroneD / 2, 20, 14), this.mat('#4f7a3a', { transparent: 0.3, rau: 0.9 }));
    krone.position.set(bm.x, stammH + HAUS.baumKroneD / 2 - 0.5, bm.z);
    this.baum.add(krone);
  }

  // ------------------------------------------------------------- Balkon

  private baueBalkon(p: Projekt) {
    this.leeren(this.balkon);
    const { k, grundriss: g, hoehen: h, statik: s, aufbau: a, treppe: t } = p;
    const ex = this.optionen.explosion;
    const ebene = (n: number) => n * ex * 0.35;
    const tw = k.tragwerk;
    const holz = (id: keyof typeof HOLZARTEN) => this.mat(HOLZARTEN[id].farbe, { rau: 0.8 });
    const zink = this.mat('#b9bec4', { metall: true });
    const gef = k.balkon.gefaelleProzent / 100;
    const winkel = Math.atan(gef);
    const sb = s.stuetze.b / 1000, sh = s.stuetze.h / 1000;
    const bT = s.traeger.b / 1000, hT = s.traeger.h / 1000;
    const bB = s.balken.b / 1000, hB = s.balken.h / 1000;

    // Fundamente (Oberfläche) + Stützen
    for (const sx of g.stuetzenX) g.stuetzenZ.forEach((sz, i) => {
      this.box(this.balkon, s.fundamentSeite, 0.02, s.fundamentSeite, this.mat('#9a9a96'), sx, 0.02, sz, false);
      this.box(this.balkon, 0.12, STUETZENFUSS_HOEHE, 0.12, zink, sx, STUETZENFUSS_HOEHE / 2, sz);
      const l = h.stuetzeOben[i] - STUETZENFUSS_HOEHE;
      this.box(this.balkon, sb, l, sh, holz(tw.holzStuetzen), sx, STUETZENFUSS_HOEHE + l / 2 + ebene(0), sz);
    });
    // Kopfbänder in Trägerrichtung
    if (tw.kopfbaender) {
      const kb = 0.6;
      g.stuetzenX.forEach((sx, i) => g.stuetzenZ.forEach((sz, j) => {
        for (const dir of [-1, 1]) {
          const ziel = sx + dir * (kb + sb / 2);
          if (ziel < g.x0 || ziel > g.x1) continue;
          if (i === 0 && dir < 0 && g.kragTraegerLinks < kb) continue;
          const yT = h.traegerUK[j];
          const m = this.box(this.balkon, kb * Math.SQRT2, 0.1, 0.1, holz(tw.holzStuetzen), sx + dir * (sb / 2 + kb / 2), yT - kb / 2 + ebene(0.5), sz);
          m.rotation.z = dir * Math.PI / 4;
        }
      }));
    }
    // Hauptträger
    g.traegerZ.forEach((tz, i) => {
      this.box(this.balkon, g.laenge, hT, bT, holz(tw.holzTraeger), (g.x0 + g.x1) / 2, h.traegerUK[i] + hT / 2 + ebene(1), tz);
    });
    // Balken (im Gefälle)
    const bz0 = tw.balkenlage === 'eingehaengt' ? g.traegerZ[0] + bT / 2 : g.z0 + WANDABSTAND;
    const bz1 = tw.balkenlage === 'eingehaengt' ? g.traegerZ[1] - bT / 2 : g.z1 - STIRNBRETT_DICKE;
    const zm = (bz0 + bz1) / 2;
    const winkelB = Math.atan(h.balkenGefaelle);
    for (const bx of g.balkenX) {
      const m = this.box(this.balkon, bB, hB, (bz1 - bz0) / Math.cos(winkelB), holz(tw.holzBalken), bx, h.balkenOK(zm) - hB / 2 + ebene(2), zm);
      m.rotation.x = winkelB;
    }
    // Untersicht
    if (h.untersichtDicke > 0 && this.optionen.untersichtZeigen) {
      const m = this.box(this.balkon, g.laenge - 0.04, h.untersichtDicke, (bz1 - bz0) / Math.cos(winkel), holz(tw.holzVerkleidung), (g.x0 + g.x1) / 2, h.balkenOK(zm) - hB - h.untersichtDicke / 2 + ebene(-1), zm);
      m.rotation.x = winkel;
    }
    // Aufbau-Schichten
    const zA = g.z0 + WANDABSTAND, zE = g.z1 - STIRNBRETT_DICKE, zMitte = (zA + zE) / 2;
    const lz = (zE - zA) / Math.cos(winkel);
    const xA = g.x0 + STIRNBRETT_DICKE, xE = g.x1 - WANDABSTAND, xM = (xA + xE) / 2, lx = xE - xA;
    let tiefe = 0;
    let lvl = 3;
    const schichten = a.schichten;
    for (let si = schichten.length - 1; si >= 0; si--) {
      const sch = schichten[si];
      const d = Math.max(sch.dicke, 0.003);
      const yMitte = (zz: number) => h.schichtOK(si, zz) - h.schichtDicke(si, zz) / 2;
      const dy = ebene(lvl);
      const wS = Math.atan((h.schichtOK(si, zA) - h.schichtOK(si, zE) - (h.schichtDicke(si, zA) - h.schichtDicke(si, zE)) / 2) / (zE - zA));
      const metall = sch.rolle === 'unterdach' || sch.rolle === 'gitterrost' || (sch.rolle === 'belag' && !a.holzbelag) || sch.rolle === 'unterkonstruktion';
      const m = sch.rolle === 'lichtdach' ? this.mat(sch.farbe, { transparent: 0.35, rau: 0.2 }) : this.mat(sch.farbe, { metall });
      const grp = new THREE.Group();
      grp.position.set(0, yMitte(zMitte) + dy, zMitte);
      grp.rotation.x = wS;
      this.balkon.add(grp);
      if (sch.keil) {
        const n = 8, dz = (zE - zA) / n;
        for (const bx of g.balkenX) for (let i = 0; i < n; i++) {
          const zc = zA + (i + 0.5) * dz, hh = h.schichtDicke(si, zc);
          this.box(this.balkon, 0.06, hh, dz, m, bx, h.schichtOK(si, zc) - hh / 2 + dy, zc);
        }
      } else if (sch.rolle === 'belag') {
        const bw = a.holzbelag ? 0.145 : 0.2, fuge = a.holzbelag ? 0.007 : 0.002;
        for (let zz = -lz / 2; zz < lz / 2 - 0.01; zz += bw + fuge) {
          const ze = Math.min(zz + bw, lz / 2);
          this.box(grp, lx, d, ze - zz, m, xM, 0, (zz + ze) / 2);
        }
      } else if (sch.rolle === 'platten') {
        const pw = 0.5, fuge = 0.004;
        for (let xx = xA; xx < xE - 0.01; xx += pw) for (let zz = -lz / 2; zz < lz / 2 - 0.01; zz += pw) {
          const xe = Math.min(xx + pw - fuge, xE), ze = Math.min(zz + pw - fuge, lz / 2);
          this.box(grp, xe - xx, d, ze - zz, m, (xx + xe) / 2, 0, (zz + ze) / 2);
        }
      } else if (sch.rolle === 'gitterrost') {
        for (let zz = -lz / 2 + 0.015; zz < lz / 2; zz += 0.03) this.box(grp, lx, d, 0.003, m, xM, 0, zz, false);
        for (let xx = xA + 0.05; xx < xE; xx += 0.1) this.box(grp, 0.004, d * 0.3, lz, m, xx, d * 0.35, 0, false);
      } else if (sch.rolle === 'stelzlager') {
        for (let xx = xA + 0.2; xx < xE - 0.1; xx += 0.5) for (let zz = -lz / 2 + 0.15; zz < lz / 2 - 0.05; zz += 0.45) this.box(grp, 0.08, d, 0.08, m, xx, 0, zz);
      } else if (sch.rolle === 'unterkonstruktion' && a.id === 'A') {
        for (let xx = xA + 0.2; xx < xE - 0.1; xx += 0.4) this.box(grp, 0.04, d, lz, m, xx, 0, 0);
      } else if (sch.rolle === 'unterkonstruktion' || sch.rolle === 'konterlattung') {
        for (const bx of g.balkenX) this.box(grp, sch.rolle === 'konterlattung' ? 0.06 : bB, d, lz, m, bx, 0, 0);
      } else if (sch.rolle === 'unterdach') {
        this.box(grp, lx, 0.002, lz, m, xM, -d / 2, 0);
        for (let xx = xA + 0.05; xx < xE - 0.03; xx += 0.207) this.box(grp, 0.05, d, lz, m, xx, 0, 0);
      } else {
        this.box(grp, lx, d, lz, m, xM, 0, 0);
        if (sch.rolle === 'abdichtung') {
          this.box(this.balkon, lx, 0.15, 0.003, m, xM, h.schichtOK(si, 0) + 0.05 + dy, WANDABSTAND);
        }
      }
      tiefe += sch.dicke;
      lvl++;
    }
    const top = lvl;
    // Stirnbretter
    const sMat = holz(tw.holzVerkleidung);
    const belagV = h.belagOK(g.z1);
    const wasserV = h.wasserVorne;
    const stirn = (oben: number, unten: number) => {
      if (oben - unten > 0.002) this.box(this.balkon, g.laenge, oben - unten, STIRNBRETT_DICKE, sMat, (g.x0 + g.x1) / 2, (oben + unten) / 2 + ebene(1), g.z1 - STIRNBRETT_DICKE / 2);
    };
    if (wasserV < belagV - 0.005) {
      stirn(belagV + 0.01, wasserV + 0.02);
      stirn(h.balkenOK(g.z1), h.unterkanteVorne);
    } else {
      stirn(belagV + 0.01, h.unterkanteVorne);
    }
    const seiteH = h.belagOK(g.z1 / 2) - (h.balkenOK(g.z1 / 2) - hB - h.untersichtDicke);
    const ms = this.box(this.balkon, STIRNBRETT_DICKE, seiteH, g.tiefe / Math.cos(winkel), sMat, g.x0 + STIRNBRETT_DICKE / 2, h.belagOK(g.z1 / 2) - seiteH / 2 + ebene(1), g.z1 / 2);
    ms.rotation.x = winkel;
    // Rinne + Fallrohr
    const rinne = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, g.laenge, 16, 1, true, 0, Math.PI), this.mat('#a8adb3', { metall: true }));
    (rinne.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    rinne.rotation.z = Math.PI / 2;
    rinne.rotation.y = 0;
    rinne.position.set((g.x0 + g.x1) / 2, wasserV - 0.06 + ebene(1), g.z1 + 0.06);
    rinne.rotation.x = Math.PI;
    rinne.castShadow = true;
    this.balkon.add(rinne);
    const xFr = g.stuetzenX[0] + sb / 2 + 0.06;
    this.box(this.balkon, 0.08, wasserV - 0.12, 0.08, this.mat('#a8adb3', { metall: true }), xFr, (wasserV - 0.12) / 2, g.z1 + 0.06);
    // Geländer
    const gMat = this.mat('#8d939a', { metall: true });
    for (const ab of p.gelaender) {
            const off = 0.08;
      const mx = (ab.start.x + ab.ende.x) / 2 + ab.n.x * off, mz = (ab.start.z + ab.ende.z) / 2 + ab.n.z * off;
      const yB = h.belagOK(Math.min(Math.max(mz, 0), g.z1));
      const yO = yB + k.gelaender.hoehe;
      const dy = ebene(top);
      const drehY = Math.atan2(ab.n.x, ab.n.z);
      const lauf = new THREE.Group();
      lauf.position.set(mx, dy, mz);
      lauf.rotation.y = drehY;
      this.balkon.add(lauf);
      this.box(lauf, ab.laenge, 0.04, 0.05, gMat, 0, yO - 0.02, 0);
      this.box(lauf, ab.laenge, 0.03, 0.01, gMat, 0, yB - 0.1, 0);
      const raster = k.gelaender.stabAbstand + 0.012;
      const n = Math.max(1, Math.round(ab.laenge / raster));
      const stabH = yO - 0.04 - (yB - 0.11);
      const stab = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, stabH, 0.012), gMat, n + 1);
      const mtx = new THREE.Matrix4();
      for (let i = 0; i <= n; i++) {
        mtx.makeTranslation(-ab.laenge / 2 + (ab.laenge * i) / n, yB - 0.11 + stabH / 2, 0);
        stab.setMatrixAt(i, mtx);
      }
      stab.castShadow = true;
      lauf.add(stab);
      const pf = Math.max(1, Math.ceil(ab.laenge / 1.3));
      for (let i = 0; i <= pf; i++) {
        const xx = -ab.laenge / 2 + (ab.laenge * i) / pf;
        this.box(lauf, 0.04, k.gelaender.hoehe + 0.25, 0.04, gMat, xx, yO - (k.gelaender.hoehe + 0.25) / 2, 0.02);
        this.box(lauf, 0.04, 0.03, off + 0.02, gMat, xx, yB - (ab.n.z > 0.5 ? h.konsoleVorne : 0.15), -off / 2);
      }
    }
    // Treppe
    if (t.gueltig) this.baueTreppe(p);
  }

  private baueWendel(p: Projekt) {
    const t = p.treppe, w = t.wendel!;
    const zink = this.mat('#b9bec4', { metall: true });
    const rost = this.mat('#9ea4ab', { metall: true, textur: gitterTextur('#9ea4ab', '#5d6268', 10) });
    const grp = this.balkon;
    const { mitte: c, radius: R } = w;
    const punkt = (r: number, wi: number, y: number) => new THREE.Vector3(c.x + r * Math.cos(wi), y, c.z + r * Math.sin(wi));
    const yTop = t.yOben + 1.0;
    const spindel = new THREE.Mesh(new THREE.CylinderGeometry(w.spindelR, w.spindelR, yTop - t.yUnten, 20), zink);
    spindel.position.set(c.x, (yTop + t.yUnten) / 2, c.z);
    spindel.castShadow = true;
    grp.add(spindel);
    // Stufen als Kreissektoren; three.js-Zylinderwinkel θc entspricht der Richtung (sin θc, cos θc)
    for (const s of w.stufen) {
      const geo = new THREE.CylinderGeometry(R, R, WENDEL_STUFE_DICKE, 16, 1, false, Math.PI / 2 - s.w1, s.w1 - s.w0);
      const m = new THREE.Mesh(geo, rost);
      m.position.set(c.x, s.y - WENDEL_STUFE_DICKE / 2, c.z);
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    }
    // Geländer außen: Stäbe ≤ 11 cm, Handlauf als Schraubenlinie; über der obersten Stufe offen (Austritt zum Balkon)
    const rG = R - 0.02;
    const nStab = Math.max(2, Math.ceil((rG * w.alpha) / 0.11));
    const handlauf: THREE.Vector3[] = [];
    w.stufen.forEach((s, i) => {
      if (i === 0) return;
      for (let q = 0; q < nStab; q++) {
        const wi = s.w0 + ((s.w1 - s.w0) * (q + 0.5)) / nStab;
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.9, 6), zink);
        st.position.copy(punkt(rG, wi, s.y + 0.45));
        grp.add(st);
      }
      const wm = (s.w0 + s.w1) / 2;
      handlauf.push(punkt(rG, wm, s.y + 0.9));
      if (i === 1) handlauf.unshift(punkt(rG, s.w0 + (w.sinn > 0 ? w.alpha : 0), s.y + 0.9 + t.steigung / 2));
    });
    if (handlauf.length > 1) {
      const kurve = new THREE.CatmullRomCurve3(handlauf.reverse());
      const hl = new THREE.Mesh(new THREE.TubeGeometry(kurve, handlauf.length * 6, 0.021, 8, false), zink);
      hl.castShadow = true;
      grp.add(hl);
    }
    // Austrittsblech zwischen Kreis und Balkonkante
    const [o0, o1] = w.oeffnung;
    const tiefe = w.spalt + R - Math.sqrt(Math.max(0, R * R - ((o1 - o0) / 2) ** 2));
    const om = (o0 + o1) / 2 - t.position;
    const bp = new THREE.Mesh(new THREE.BoxGeometry(o1 - o0, 0.02, tiefe), rost);
    bp.position.set(t.start.x + t.u.x * om + t.n.x * tiefe / 2, t.yOben - 0.01, t.start.z + t.u.z * om + t.n.z * tiefe / 2);
    bp.rotation.y = Math.atan2(t.n.x, t.n.z);
    grp.add(bp);
    // Fußplatte und Fundament der Spindel
    const fp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.3), zink);
    fp.position.set(c.x, t.yUnten + 0.01, c.z);
    grp.add(fp);
  }

  private baueTreppe(p: Projekt) {
    if (p.treppe.wendel) return this.baueWendel(p);
    const t = p.treppe;
    const zink = this.mat('#b9bec4', { metall: true });
    const rost = this.mat('#9ea4ab', { metall: true, textur: gitterTextur('#9ea4ab', '#5d6268', 10) });
    const phi = Math.atan2(t.n.x, t.n.z);
    const pos = (w: number, d: number, y: number) => new THREE.Vector3(t.start.x + t.u.x * w + t.n.x * d, y, t.start.z + t.u.z * w + t.n.z * d);
    const grp = this.balkon;
    const steil = Math.atan2(t.hoehe, t.lauflaenge + t.auftritt);
    const wangeL = Math.hypot(t.hoehe, t.lauflaenge + t.auftritt);
    for (const w of [0.01, t.breite - 0.01]) {
      const c = pos(w, (t.lauflaenge) / 2, (t.yOben + t.yUnten) / 2 - 0.12);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.25, wangeL), zink);
      m.position.copy(c);
      m.rotation.order = 'YXZ';
      m.rotation.y = phi;
      m.rotation.x = steil;
      m.castShadow = true;
      grp.add(m);
      // Handlauf
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, wangeL, 12), zink);
      const ch = pos(w, t.lauflaenge / 2, (t.yOben + t.yUnten) / 2 + 0.9);
      hl.position.copy(ch);
      hl.rotation.order = 'YXZ';
      hl.rotation.y = phi;
      hl.rotation.x = Math.PI / 2 + steil;
      hl.castShadow = true;
      grp.add(hl);
      for (const d of [0, t.lauflaenge / 2, t.lauflaenge]) {
        const yy = t.yOben - (t.hoehe * d) / Math.max(t.lauflaenge, 0.01);
        const pp = pos(w, d, yy + 0.45);
        const pf = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.03), zink);
        pf.position.copy(pp);
        grp.add(pf);
      }
      // Stäbe Treppengeländer
      const n = Math.max(2, Math.round(t.lauflaenge / 0.112));
      for (let i = 0; i <= n; i++) {
        const d = (t.lauflaenge * i) / n;
        const yy = t.yOben - (t.hoehe * d) / Math.max(t.lauflaenge, 0.01);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.8, 0.012), zink);
        st.position.copy(pos(w, d, yy + 0.45));
        grp.add(st);
      }
    }
    for (let j = 1; j < t.steigungen; j++) {
      const y = t.yOben - j * t.steigung;
      const c = pos(t.breite / 2, (j - 0.5) * t.auftritt, y - 0.015);
      const m = new THREE.Mesh(new THREE.BoxGeometry(t.breite - 0.03, 0.03, t.auftritt + 0.03), rost);
      m.position.copy(c);
      m.rotation.y = phi;
      m.castShadow = true;
      m.receiveShadow = true;
      grp.add(m);
    }
    // Fußplatte / Fundamentstreifen
    const cf = pos(t.breite / 2, t.lauflaenge + 0.1, t.yUnten + 0.03);
    const fp = new THREE.Mesh(new THREE.BoxGeometry(t.breite + 0.1, 0.06, 0.4), this.mat('#9a9a96'));
    fp.position.copy(cf);
    fp.rotation.y = phi;
    grp.add(fp);
  }
}
