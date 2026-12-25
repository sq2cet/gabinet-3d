// IKEA MARKUS — krzesło biurowe, Vissle ciemnoszary. Wymiary z rysunku producenta:
// podstawa Ø69, szer. po podłokietnikach 60, oparcie 50 u dołu / 42 u góry, siedzisko 46–57 cm, gł. siedziska 46,
// podłokietniki 68–79, wys. całkowita 129–140, oparcie 94 cm od dolnej krawędzi, zagłówek 18 cm.
// Model w środkowym położeniu podnośnika: siedzisko 51,5 cm, wys. całkowita 134,5 cm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CM, shadows } from './common.js';
import { rng } from '../textures.js';

function fabricTexture(color, mesh) {
  const px = 256, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d'), R = rng(mesh ? 5 : 3);
  x.fillStyle = color; x.fillRect(0, 0, px, px);
  if (mesh) {
    x.strokeStyle = 'rgba(255,255,255,0.11)'; x.lineWidth = 2;
    for (let i = -px; i < px * 2; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + px, px); x.stroke(); x.beginPath(); x.moveTo(i, px); x.lineTo(i + px, 0); x.stroke(); }
  } else {
    for (let y = 0; y < px; y += 2) for (let i = 0; i < px; i += 2) {
      const v = (R() - 0.5) * 26 + (((i + y) >> 1) % 2 ? 8 : -8);
      x.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`; x.fillRect(i, y, 2, 2);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(mesh ? 7 : 4, mesh ? 14 : 4); return t;
}

const rb = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w * CM, h * CM, d * CM, 3, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01) * CM), mat);
const at = (m, x, y, z) => { m.position.set(x * CM, y * CM, z * CM); return m; };
const V = (x, y, z) => new THREE.Vector3(x * CM, y * CM, z * CM);

export default {
  id: 'markus',
  name: 'Krzesło IKEA MARKUS',
  dims: { w: 69, d: 69, h: 135 },
  // bryły kolizji (cm, układ mebla): podstawa, siedzisko z podłokietnikami, oparcie
  collide: [
    { x: 0, z: 0, w: 64, d: 64, y0: 0, y1: 12 },
    { x: 0, z: 1, w: 60, d: 50, y0: 40, y1: 74 },
    { x: 0, z: -29, w: 50, d: 12, y0: 42, y1: 135 },
  ],
  build() {
    const g = new THREE.Group();
    const plastic = new THREE.MeshStandardMaterial({ color: 0x161617, roughness: 0.55, envMapIntensity: 0.7 });
    const fabric = new THREE.MeshStandardMaterial({ color: 0xffffff, map: fabricTexture('#3b3d41'), roughness: 1, envMapIntensity: 0.6 });
    const mesh = new THREE.MeshStandardMaterial({ color: 0xffffff, map: fabricTexture('#26272a', true), roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.93 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x2b2b2d, metalness: 0.7, roughness: 0.35 });
    const SEAT = 51.5;

    // podstawa: pięć ramion Ø69, podwójne kółka Ø5
    for (let i = 0; i < 5; i++) {
      const arm = new THREE.Group(); arm.rotation.y = i / 5 * Math.PI * 2 + Math.PI / 10; g.add(arm);
      const leg = at(rb(27, 3, 4.4, 1.2, plastic), 17.5, 8.2, 0); leg.rotation.z = -0.12; arm.add(leg);
      arm.add(at(rb(3.2, 3.6, 3.2, 0.8, plastic), 31.2, 5.8, 0));
      for (const s of [-1, 1]) {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(2.5 * CM, 2.5 * CM, 1.1 * CM, 20), plastic);
        wh.rotation.x = Math.PI / 2; arm.add(at(wh, 31.8, 2.5, s * 1));
      }
    }
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(4.6 * CM, 5.8 * CM, 6 * CM, 24), plastic), 0, 9, 0));
    // kolumna gazowa z osłoną
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(3.2 * CM, 3.5 * CM, 17 * CM, 20), plastic), 0, 19.5, 0));
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.5 * CM, 2.5 * CM, (SEAT - 39) * CM, 18), metal), 0, (28 + SEAT - 11) / 2, 0));
    // mechanizm pod siedziskiem, pokrętło napięcia, dźwignie
    g.add(at(rb(24, 5, 26, 1.5, plastic), 0, SEAT - 9, 0));
    const knob = at(new THREE.Mesh(new THREE.SphereGeometry(2.8 * CM, 18, 12), plastic), 0, SEAT - 13.5, 12);
    knob.scale.set(1, 1, 1.5); knob.rotation.x = 0.7; g.add(knob);
    g.add(at(rb(2.2, 4, 5, 1, plastic), 0, SEAT - 11, 9));
    for (const s of [-1, 1]) { const lv = at(rb(9, 1, 3.2, 0.4, plastic), s * 15.5, SEAT - 9.5, 5); lv.rotation.y = s * 0.15; g.add(lv); }
    // siedzisko: skorupa + tkanina, przód zaokrąglony
    g.add(at(rb(47, 2.6, 45, 1, plastic), 0, SEAT - 6.4, 1));
    g.add(at(rb(50, 5.8, 47, 2.6, fabric), 0, SEAT - 2.9, 1.5));
    // podłokietniki — zamknięta pętla (kształt „D”) przykręcona do boku siedziska
    for (const s of [-1, 1]) {
      const pts = [[-9, -2.5], [-12.5, 5], [-12, 16], [-7, 21.3], [8, 21.3], [13.5, 16.5], [14, 8], [10, -1.5], [0, -3.5]];
      const curve = new THREE.CatmullRomCurve3(pts.map(([z, y]) => V(s * 28, SEAT + y, z)), true, 'centripetal');
      const loop = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 1.5 * CM, 8, true), plastic); g.add(loop);
      g.add(at(rb(4.6, 2.2, 22, 1, plastic), s * 28, SEAT + 21.6, 0.5));
    }

    // oparcie: zwężające się ku górze (50 → 42), lekko odchylone, z podparciem lędźwiowym; siatka w ramie
    const y0 = SEAT - 10.4, z0 = -24, Hb = SEAT + 83 - y0, tilt = 6 * Math.PI / 180;
    const fz = yr => -yr * Math.tan(tilt) + 2.2 * Math.exp(-(((yr - 24) / 15) ** 2));
    const hw = yr => (50 - 8 * yr / Hb) / 2;
    const B = (x, yr, dz = 0) => V(x, y0 + yr, z0 + fz(yr) + dz);
    const rim = [], rc = 5;
    for (let yr = rc; yr <= Hb - rc; yr += 6) rim.push([-hw(yr), yr]);
    for (let a = 1; a < 4; a++) { const t = Math.PI - a * Math.PI / 8; rim.push([-hw(Hb) + rc + Math.cos(t) * rc, Hb - rc + Math.sin(t) * rc]); }
    for (let x = -hw(Hb) + rc; x <= hw(Hb) - rc; x += 8) rim.push([x, Hb]);
    for (let a = 1; a < 4; a++) { const t = Math.PI / 2 - a * Math.PI / 8; rim.push([hw(Hb) - rc + Math.cos(t) * rc, Hb - rc + Math.sin(t) * rc]); }
    for (let yr = Hb - rc; yr >= rc; yr -= 6) rim.push([hw(yr), yr]);
    for (let a = 1; a < 4; a++) { const t = -a * Math.PI / 8; rim.push([hw(0) - rc + Math.cos(t) * rc, rc + Math.sin(t) * rc]); }
    for (let x = hw(0) - rc; x >= -hw(0) + rc; x -= 8) rim.push([x, 0]);
    for (let a = 1; a < 4; a++) { const t = -Math.PI / 2 - a * Math.PI / 8; rim.push([-hw(0) + rc + Math.cos(t) * rc, rc + Math.sin(t) * rc]); }
    const frame = new THREE.CatmullRomCurve3(rim.map(([x, yr]) => B(x, yr)), true, 'centripetal');
    g.add(new THREE.Mesh(new THREE.TubeGeometry(frame, 300, 1.3 * CM, 8, true), plastic));
    // siatka
    const net = new THREE.PlaneGeometry(1, 1, 1, 40), np = net.attributes.position, yTop = Hb - 17;
    for (let i = 0; i < np.count; i++) {
      const u = np.getX(i), yr = 1.5 + (np.getY(i) + 0.5) * (yTop - 1.5), p = B(u * 2 * (hw(yr) - 1), yr, -0.2);
      np.setXYZ(i, p.x, p.y, p.z);
    }
    net.computeVertexNormals(); g.add(new THREE.Mesh(net, mesh));
    // podparcie lędźwiowe (tkanina) i zagłówek (18 cm, tapicerowany)
    const lum = rb(44, 8.5, 3, 1.4, fabric); lum.position.copy(B(0, 25, 1.4)); lum.rotation.x = -tilt; g.add(lum);
    const head = rb(2 * hw(Hb - 9) + 0.6, 18, 6, 2.6, fabric); head.position.copy(B(0, Hb - 9, 0.6)); head.rotation.x = -tilt; g.add(head);
    // wspornik oparcia od mechanizmu
    const spine = new THREE.CatmullRomCurve3([V(0, SEAT - 8, -10), V(0, SEAT - 11, -19), B(0, -1, -1.5), B(0, 10, -1.8)]);
    const sp = new THREE.Mesh(new THREE.TubeGeometry(spine, 24, 1.9 * CM, 10), plastic); sp.scale.x = 2.4; g.add(sp);
    return shadows(g);
  },
};
