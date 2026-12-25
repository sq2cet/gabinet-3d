// Zegar wiszący (regulator) — dąb bejcowany, mosiądz, szlifowane szyby.
// Wymiary szacowane z proporcji tarczy (~19 cm): 42 × 20 × 95 cm (szer. gzymsu × gł. × wys.).
// Wskazówki pokazują bieżący czas, wahadło się kołysze.
import * as THREE from 'three';
import { CM, mats, box, frame, shadows, joint } from './common.js';
import { dialTexture, sunburstTexture } from '../textures.js';

export default {
  id: 'zegar',
  name: 'Zegar wiszący',
  dims: { w: 42, d: 20, h: 95 },
  wall: true,
  build() {
    const m = mats(), g = new THREE.Group();
    const back = -10, bw = 32, bf = 3; // tył przy ścianie, szerokość skrzyni, czoło skrzyni
    // wspornik schodkowy
    box(g, 14, 3, 6, 0, 1.5, back + 3, m.wood, { r: 0.4 });
    box(g, 20, 3, 9, 0, 4.5, back + 4.5, m.wood, { r: 0.4 });
    box(g, 28, 2.5, 12, 0, 7.25, back + 6, m.wood, { r: 0.4 });
    // cokół
    box(g, 40, 5, 18, 0, 10.5, back + 9, m.wood, { r: 0.7, along: 'u' });
    // skrzynia — pusta w środku (wahadło widać przez szybę): plecy, dno, boki
    box(g, bw - 3.2, 65, 1, 0, 13 + 32.5, back + 0.5, m.inner);
    box(g, bw - 3.2, 1, bf - back - 1, 0, 13.5, (back + 1 + bf) / 2, m.inner);
    for (const sx of [-1, 1]) box(g, 1.6, 65, bf - back, sx * (bw / 2 - 0.8), 45.5, (back + bf) / 2, m.wood);
    // część dolna — rama z trzema szybami
    frame(g, 0, 29.5, bw - 2, 33, 2.6, 1.6, bf + 0.6, m.wood, 0.4);
    box(g, 13, 2.5, 1.8, 0, 42.5, bf + 0.9, m.wood, { r: 0.3, along: 'u' }); // nadproże drzwiczek
    for (const [x, wd] of [[-10.6, 6.4], [10.6, 6.4]]) {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(wd * CM, 28 * CM, 0.3 * CM), m.glass);
      gl.position.set(x * CM, 29.5 * CM, (bf + 0.5) * CM); g.add(gl);
    }
    // drzwiczki: środkowa szyba ze słupkami, zawias przy lewym słupku
    const hx = -7.4, dz = bf + 1.6;
    const door = joint(g, hx, 29.5, dz, { key: 'drzwiczki', dir: 1, s: 1, max: 100 });
    box(door, 1.8, 28, 1.6, -6.5 - hx, 0, bf + 0.8 - dz, m.wood, { r: 0.3 });
    box(door, 1.8, 28, 1.6, 6.5 - hx, 0, bf + 0.8 - dz, m.wood, { r: 0.3 });
    const dg = new THREE.Mesh(new THREE.BoxGeometry(11.2 * CM, 28 * CM, 0.3 * CM), m.glass);
    dg.position.set(-hx * CM, 0, (bf + 0.5 - dz) * CM); door.add(dg);
    const latch = new THREE.Mesh(new THREE.SphereGeometry(0.5 * CM, 12, 8), m.brass);
    latch.position.set((6.5 - hx) * CM, 0, 0.3 * CM); door.add(latch);
    // wahadło
    const pend = new THREE.Group(); pend.position.set(0, 50 * CM, (bf - 4.5) * CM);
    const rodM = new THREE.Mesh(new THREE.CylinderGeometry(0.25 * CM, 0.25 * CM, 24 * CM, 6), m.brass);
    rodM.position.y = -12 * CM; pend.add(rodM);
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(5 * CM, 5 * CM, 0.8 * CM, 40),
      [new THREE.MeshStandardMaterial({ color: 0xb08a3a, metalness: 1, roughness: 0.35 }),
       new THREE.MeshStandardMaterial({ map: sunburstTexture(), metalness: 0.9, roughness: 0.35 }), m.brass]);
    bob.rotation.x = Math.PI / 2; bob.position.y = -24 * CM; pend.add(bob);
    g.add(pend);
    // pas z rzeźbionym ornamentem
    box(g, bw - 2, 6, 1.6, 0, 49, bf + 0.6, m.wood, { r: 0.3, along: 'u' });
    box(g, 14, 1.4, 1.4, 0, 46.6, bf + 1.8, m.wood, { r: 0.3, along: 'u' });
    for (const s of [-1, 1]) {
      const sc = new THREE.Mesh(new THREE.TorusGeometry(1.5 * CM, 0.45 * CM, 8, 20, Math.PI * 1.5), m.wood);
      sc.position.set(s * 4.5 * CM, 49.5 * CM, (bf + 1.6) * CM); sc.rotation.z = s > 0 ? 0 : Math.PI; g.add(sc);
      const sc2 = sc.clone(); sc2.scale.setScalar(0.7); sc2.position.x = s * 8.8 * CM; g.add(sc2);
    }
    const shell = new THREE.Mesh(new THREE.SphereGeometry(2 * CM, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m.wood);
    shell.rotation.x = Math.PI / 2; shell.scale.set(1, 0.6, 1); shell.position.set(0, 50 * CM, (bf + 1.3) * CM); g.add(shell);

    // część z tarczą
    box(g, bw - 2, 26, 1.6, 0, 65, bf + 0.6, m.wood, { r: 0.3 });
    const dial = new THREE.Mesh(new THREE.CircleGeometry(9.2 * CM, 64), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.45, metalness: 0.35 }));
    dial.position.set(0, 65 * CM, (bf + 1.5) * CM); g.add(dial);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(9.6 * CM, 0.7 * CM, 12, 64), m.brass);
    bezel.position.set(0, 65 * CM, (bf + 1.9) * CM); g.add(bezel);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30 * CM, 48, 12, 0, Math.PI * 2, 0, 0.32), m.glass);
    dome.rotation.x = Math.PI / 2; dome.position.set(0, 65 * CM, (bf + 2.2 - 28.5) * CM); g.add(dome);
    // wskazówki (szpadlowe) — obracane w czasie rzeczywistym
    const handMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5, metalness: 0.4 });
    const hand = (len, wd) => {
      const s = new THREE.Shape();
      s.moveTo(-0.15 * CM, -1.2 * CM); s.lineTo(0.15 * CM, -1.2 * CM); s.lineTo(0.15 * CM, len * 0.62 * CM);
      s.quadraticCurveTo(wd * CM, len * 0.72 * CM, 0, len * CM); s.quadraticCurveTo(-wd * CM, len * 0.72 * CM, -0.15 * CM, len * 0.62 * CM);
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.12 * CM, bevelEnabled: false }), handMat);
      const piv = new THREE.Group(); piv.add(mesh); piv.position.set(0, 65 * CM, (bf + 1.6) * CM); g.add(piv); return piv;
    };
    const hH = hand(5.2, 0.9), hM = hand(7.6, 0.7);
    hM.position.z += 0.15 * CM;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.4 * CM, 0.4 * CM, 0.6 * CM, 12), m.brass);
    hub.rotation.x = Math.PI / 2; hub.position.set(0, 65 * CM, (bf + 1.9) * CM); g.add(hub);

    // kolumny toczone z mosiężnymi tulejami
    const prof = [[0, 0], [1.25, 0], [1.25, 4], [1.05, 4.6], [1.35, 6], [1.0, 7], [0.85, 9], [1.2, 12], [1.45, 15], [1.1, 18], [1.3, 19], [0.9, 20],
      [0.95, 26], [1.3, 27], [0.9, 28], [0.85, 33], [1.3, 34], [1.5, 37], [1.0, 41], [1.3, 42], [1.0, 43], [1.0, 51], [1.25, 51.6], [1.25, 55], [0, 55]];
    const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * CM, y * CM)), 20);
    for (const x of [-17.7, -13.9, 13.9, 17.7]) {
      const c = new THREE.Mesh(lathe, m.wood); c.position.set(x * CM, 18 * CM, (bf + 1.8) * CM); g.add(c);
      for (const y of [18, 69]) {
        const sl = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * CM, 1.3 * CM, 4 * CM, 20), m.brass);
        sl.position.set(x * CM, (y + 2) * CM, (bf + 1.8) * CM); g.add(sl);
      }
    }
    for (const sx of [-1, 1]) {
      box(g, 9.4, 5, 5, sx * 15.8, 15.5, bf + 1.6, m.wood, { r: 0.3 });
      box(g, 9.4, 5, 5, sx * 15.8, 75.5, bf + 1.6, m.wood, { r: 0.3 });
    }
    // gzyms schodkowy
    box(g, 38, 2.2, 16, 0, 79.1, back + 8, m.wood, { r: 0.3, along: 'u' });
    box(g, 40.5, 3, 18.5, 0, 81.7, back + 9.25, m.wood, { r: 0.8, along: 'u' });
    box(g, 42, 2.6, 20, 0, 84.5, back + 10, m.wood, { r: 0.6, along: 'u' });
    // zwieńczenie łukowe z ornamentem
    const cr = new THREE.Shape(), cw = 17;
    cr.moveTo(-cw * CM, 0); cr.lineTo(cw * CM, 0); cr.lineTo(cw * CM, 4 * CM);
    cr.quadraticCurveTo(0, 13 * CM, -cw * CM, 4 * CM); cr.lineTo(-cw * CM, 0);
    const crest = new THREE.Mesh(new THREE.ExtrudeGeometry(cr, { depth: 2 * CM, bevelEnabled: true, bevelSize: 0.3 * CM, bevelThickness: 0.3 * CM, bevelSegments: 2 }), m.wood);
    crest.position.set(0, 85.8 * CM, (back + 12) * CM); g.add(crest); // tyle od lica, ile wcześniej od ściany
    for (const s of [-1, 1]) {
      const sc = new THREE.Mesh(new THREE.TorusGeometry(2 * CM, 0.6 * CM, 8, 20, Math.PI * 1.4), m.wood);
      sc.position.set(s * 13 * CM, 89 * CM, (back + 14.6) * CM); sc.rotation.z = s > 0 ? 0.3 : Math.PI - 0.3; g.add(sc);
    }
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(2.6 * CM, 16, 8), m.wood);
    leaf.scale.set(1.3, 1, 0.45); leaf.position.set(0, 90 * CM, (back + 14.4) * CM); g.add(leaf);

    shadows(g);
    g.userData.tick = (now) => {
      const d = new Date(now), s = d.getSeconds() + d.getMilliseconds() / 1000, mi = d.getMinutes() + s / 60, h = (d.getHours() % 12) + mi / 60;
      hM.rotation.z = -mi / 60 * Math.PI * 2; hH.rotation.z = -h / 12 * Math.PI * 2;
      pend.rotation.z = Math.sin(now / 1000 * Math.PI) * 0.06;
    };
    return g;
  },
};
