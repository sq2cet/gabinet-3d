// Sprzęt na biurko — wymiary ze specyfikacji producentów.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CM, shadows, joint } from './common.js';

const rb = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w * CM, h * CM, d * CM, 3, r * CM), mat);

// Ekran: pulpit macOS — tapeta, pasek menu, okna z „semaforami”, Dock
function screenTexture(wide) {
  const c = document.createElement('canvas'); c.width = wide ? 2048 : 1024; c.height = wide ? 576 : 660;
  const x = c.getContext('2d'), W = c.width, H = c.height, u = H / 100;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#1b2440'); g.addColorStop(0.45, '#3b3f7a'); g.addColorStop(0.75, '#b0587a'); g.addColorStop(1, '#f0a35e');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) {
    const cx = W * (0.2 + i * 0.17), cy = H * (0.9 - i * 0.12), rg = x.createRadialGradient(cx, cy, 10, cx, cy, H * 0.9);
    rg.addColorStop(0, 'rgba(255,255,255,0.16)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
  }
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
  // pasek menu
  x.fillStyle = 'rgba(25,25,35,0.45)'; x.fillRect(0, 0, W, 3.2 * u);
  x.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 6; i++) rr(1.2 * u + i * 5.5 * u, 1 * u, (i ? 3.8 : 1.6) * u, 1.2 * u, 0.4 * u);
  for (let i = 0; i < 5; i++) rr(W - (4 + i * 4.2) * u, 1 * u, 2.6 * u, 1.2 * u, 0.4 * u);
  // okna
  const wins = wide ? [[0.05, 0.12, 0.27, 0.66], [0.36, 0.09, 0.31, 0.72], [0.71, 0.15, 0.24, 0.56]] : [[0.1, 0.13, 0.62, 0.62], [0.48, 0.3, 0.42, 0.4]];
  for (const [a, b, w, h] of wins) {
    const X = a * W, Y = b * H, ww = w * W, hh = h * H;
    x.fillStyle = 'rgba(0,0,0,0.25)'; rr(X + 0.6 * u, Y + 1 * u, ww, hh, 1.4 * u);
    x.fillStyle = '#f5f5f7'; rr(X, Y, ww, hh, 1.4 * u);
    x.fillStyle = '#e4e4e8'; x.fillRect(X, Y + 4 * u, ww, 0.25 * u);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(X + (2 + i * 2) * u, Y + 2 * u, 0.7 * u, 0, 7); x.fill(); });
    x.fillStyle = 'rgba(30,30,40,0.14)';
    for (let l = 0; l < 12 && 7 + l * 4.5 < h * 100 - 3; l++) rr(X + 3 * u, Y + (7 + l * 4.5) * u, ww * (0.45 + ((l * 37) % 45) / 100) - 6 * u, 1.6 * u, 0.5 * u);
  }
  // Dock
  const n = 13, s = 5.6 * u, gap = 1.1 * u, dw = n * s + (n + 1) * gap, dx = (W - dw) / 2, dy = H - s - 3.2 * u;
  x.fillStyle = 'rgba(255,255,255,0.28)'; rr(dx, dy - gap, dw, s + 2 * gap, 1.8 * u);
  const ic = ['#3d8bfd', '#34c759', '#ff9f0a', '#ff375f', '#5e5ce6', '#64d2ff', '#ffd60a', '#bf5af2', '#30d158', '#ff6961', '#0a84ff', '#8e8e93', '#ac8e68'];
  ic.forEach((col, i) => { const ix = dx + gap + i * (s + gap); const gr = x.createLinearGradient(0, dy, 0, dy + s); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.08, col); gr.addColorStop(1, col); x.fillStyle = gr; rr(ix, dy, s, s, 1.3 * u); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const screenMat = wide => { const t = screenTexture(wide); return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.25 }); };

// Poświata ekranu: reflektor skierowany przed ekran (natężenie ustawia panel „Oświetlenie”)
function screenGlow(parent, x, y, z, tx, ty, tz, max) {
  const L = new THREE.SpotLight(0xdfe6ff, 0, 3.5, 1.15, 1, 2);
  L.position.set(x * CM, y * CM, z * CM); L.target.position.set(tx * CM, ty * CM, tz * CM);
  parent.add(L, L.target); L.userData.max = max; return L;
}

// Napis/logo na przezroczystym płótnie (np. „DELL” na brodzie, „MacBook Pro” na ramce)
function labelTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function decal(parent, w, h, tex, x, y, z, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * CM, h * CM), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, metalness: opts.metal ?? 0.6, depthWrite: false }));
  m.position.set(x * CM, y * CM, z * CM); if (opts.ry) m.rotation.y = opts.ry; if (opts.rx) m.rotation.x = opts.rx; parent.add(m); return m;
}
// Prostokąt z zaokrąglonymi rogami (osobne promienie góra/dół) jako płaski kształt, UV 0..1
function roundRectGeo(w, h, rTop, rBot) {
  const s = new THREE.Shape(), X = w / 2, Y = h / 2;
  s.moveTo(-X + rBot, -Y); s.lineTo(X - rBot, -Y); s.quadraticCurveTo(X, -Y, X, -Y + rBot); s.lineTo(X, Y - rTop); s.quadraticCurveTo(X, Y, X - rTop, Y);
  s.lineTo(-X + rTop, Y); s.quadraticCurveTo(-X, Y, -X, Y - rTop); s.lineTo(-X, -Y + rBot); s.quadraticCurveTo(-X, -Y, -X + rBot, -Y);
  const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  g.scale(CM, CM, CM); return g;
}

// Dell UltraSharp 49 U4924DW: 117,11 cm szer.; panel 36,56 cm wys.; 3800R; wys. ze stopą 41,06–56,06; gł. ze stopą 26,07.
// Obudowa: łukowa skorupa (wyciągnięty pierścień) z zaokrąglonymi krawędziami, wąskie ramki, broda z logo,
// joystick pod prawym dolnym rogiem, garb z kratkami wentylacji, uchwyt VESA, kolumna z otworem na kable, płaska stopa.
export const dell = {
  id: 'dell-u4924dw',
  name: 'Dell UltraSharp U4924DW',
  dims: { w: 117.1, d: 26.1, h: 48 },
  build() {
    const g = new THREE.Group();
    const silver = new THREE.MeshStandardMaterial({ color: 0xc9cbcf, metalness: 0.7, roughness: 0.38 });
    const silverD = new THREE.MeshStandardMaterial({ color: 0xa9abb0, metalness: 0.7, roughness: 0.45 });
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.45 });
    const slot = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.8 });
    const R = 380, chord = 117.11, half = Math.asin(chord / 2 / R), H = 36.56, lift = 9.5, T = 1.3;
    const top = 0.75, chin = 2.2, sh = H - top - chin, sw = 2 * half * R - 1.5, zp = 4; // zp: lico ekranu na środku
    const P = new THREE.Group(); P.position.set(0, (lift + H / 2) * CM, zp * CM); g.add(P);
    // skorupa: pierścieniowy wycinek (płaszczyzna xz) wyciągnięty na wysokość panelu
    // fazka (bevelSize 0,3) poszerza kształt — zarys cofnięty o 0,3 cm, żeby lico skorupy nie wychodziło przed ekran
    const bv = 0.3, sh2 = new THREE.Shape(), a0 = Math.PI / 2 - half + bv / R, a1 = Math.PI / 2 + half - bv / R, c = CM;
    sh2.absarc(0, -R * c, (R + T - bv) * c, a0, a1, false);
    sh2.absarc(0, -R * c, (R + bv) * c, a1, a0, true);
    const shell = new THREE.ExtrudeGeometry(sh2, { depth: (H - 0.6) * c, bevelEnabled: true, bevelThickness: 0.3 * c, bevelSize: 0.3 * c, bevelSegments: 3, curveSegments: 120 });
    shell.rotateX(-Math.PI / 2); shell.translate(0, -(H / 2 - 0.3) * c, 0);
    P.add(new THREE.Mesh(shell, silver));
    // czarne lico (ramki) i ekran — wycinki walca oglądane od środka
    const arc = (r, h, span, mat, y = 0) => {
      const geo = new THREE.CylinderGeometry(r * c, r * c, h * c, 128, 1, true, Math.PI - span / 2, span);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      const m = new THREE.Mesh(geo, mat); mat.side = THREE.BackSide; m.position.set(0, y * c, R * c); P.add(m); return m;
    };
    arc(R - 0.04, H - 0.2, 2 * half - 0.3 / R, black);
    const scr = arc(R - 0.1, sh, sw / R, screenMat(true), (chin - top) / 2);
    // logo na brodzie
    const logo = labelTex(256, 128, (x, w, h) => {
      x.strokeStyle = x.fillStyle = '#b9bcc2'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, h / 2, 54, 0, 7); x.stroke();
      x.font = '700 40px "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('D', w / 2 - 33, h / 2 + 2); x.fillText('LL', w / 2 + 30, h / 2 + 2);
      x.save(); x.translate(w / 2 - 6, h / 2 + 2); x.rotate(-0.42); x.fillText('E', 0, 0); x.restore();
    });
    decal(P, 3.2, 1.6, logo, 0, -H / 2 + chin / 2, 0.12);
    // joystick i przycisk zasilania pod prawym dolnym rogiem
    for (const [xx, r] of [[44, 0.35], [47.5, 0.45]]) {
      const zEdge = R - Math.sqrt(R * R - xx * xx) - 0.6;
      const j = new THREE.Mesh(new THREE.CylinderGeometry(r * c, r * c, 0.5 * c, 14), black); j.position.set(xx * c, (-H / 2 - 0.2) * c, (zEdge - 0.4) * c); P.add(j);
    }
    // garb z elektroniką: zaokrąglona bryła + kratki wentylacji na górze + płyta VESA
    const hump = rb(66, 27, 5.2, 2.4, silver); hump.position.set(0, -0.8 * c, (-T - 2.4) * c); P.add(hump);
    const hump2 = rb(48, 20, 3.4, 1.6, silverD); hump2.position.set(0, -1.6 * c, (-T - 6) * c); P.add(hump2);
    for (let i = 0; i < 26; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(1.5 * c, 2.2 * c, 0.06 * c), slot); v.position.set((-26 + i * 2.08) * c, 10 * c, (-T - 5 - 0.02) * c); P.add(v); } // kratki na tylnej ścianie garbu
    const vesa = rb(12, 12, 0.8, 0.5, silverD); vesa.position.set(0, -2 * c, (-T - 7.9) * c); P.add(vesa);
    // kolumna z otworem na kable (kształt z otworem, wyciągnięty), lekko odchylona
    const cs = new THREE.Shape(), cw = 8.6, chh = 33;
    cs.moveTo(-cw / 2 * c, 0); cs.lineTo(cw / 2 * c, 0); cs.lineTo(cw / 2 * c, chh * c); cs.lineTo(-cw / 2 * c, chh * c); cs.lineTo(-cw / 2 * c, 0);
    const hole = new THREE.Path(), hw = 2.4, hy0 = 4.5, hy1 = 12;
    hole.moveTo(-hw * c, (hy0 + hw) * c); hole.absarc(0, (hy0 + hw) * c, hw * c, Math.PI, 2 * Math.PI, false); hole.lineTo(hw * c, (hy1 - hw) * c);
    hole.absarc(0, (hy1 - hw) * c, hw * c, 0, Math.PI, false); hole.lineTo(-hw * c, (hy0 + hw) * c); cs.holes.push(hole);
    const colG = new THREE.ExtrudeGeometry(cs, { depth: 2.2 * c, bevelEnabled: true, bevelThickness: 0.5 * c, bevelSize: 0.5 * c, bevelSegments: 3, curveSegments: 16 });
    const col = new THREE.Mesh(colG, silver); col.position.set(0, 1.4 * c, -12.2 * c); col.rotation.x = -0.07; g.add(col);
    const arm = rb(10, 7, 6.5, 1.2, silverD); arm.position.set(0, (lift + H / 2 - 2) * c, -9 * c); g.add(arm); // wysięgnik z zawiasem
    // stopa: płaska płyta z zaokrąglonymi rogami + szyjka
    const bs = new THREE.Shape(), bw = 30, bd = 22.5, br = 4;
    bs.moveTo(-bw / 2 + br, -bd / 2); bs.lineTo(bw / 2 - br, -bd / 2); bs.quadraticCurveTo(bw / 2, -bd / 2, bw / 2, -bd / 2 + br); bs.lineTo(bw / 2, bd / 2 - br);
    bs.quadraticCurveTo(bw / 2, bd / 2, bw / 2 - br, bd / 2); bs.lineTo(-bw / 2 + br, bd / 2); bs.quadraticCurveTo(-bw / 2, bd / 2, -bw / 2, bd / 2 - br);
    bs.lineTo(-bw / 2, -bd / 2 + br); bs.quadraticCurveTo(-bw / 2, -bd / 2, -bw / 2 + br, -bd / 2);
    const baseG = new THREE.ExtrudeGeometry(bs, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 3, curveSegments: 10 });
    baseG.scale(CM, CM, CM); baseG.rotateX(-Math.PI / 2); baseG.translate(0, 0.3 * CM, 0);
    const base = new THREE.Mesh(baseG, silver); base.position.z = -1.5 * CM; g.add(base);
    const neck = rb(11, 2.2, 5, 1, silverD); neck.position.set(0, 2 * CM, -11.2 * CM); g.add(neck);
    shadows(g);
    g.userData.screen = { mat: scr.material, light: screenGlow(g, 0, lift + H / 2, 8, 0, lift + H / 2 - 25, 160, 9) };
    return g;
  },
};

// MacBook Pro 16" (M3, 2023): 35,57 × 24,81 × 1,68 cm, gwiezdna czerń.
// Podstawa z nóżkami i portami (lewa: MagSafe 3, 2× Thunderbolt, słuchawki; prawa: HDMI, Thunderbolt, SDXC),
// klawiatura z pełnowymiarowym rzędem funkcyjnym i Touch ID, kratki głośników, gładzik, zawias,
// klapa: ekran z zaokrąglonymi górnymi rogami i wcięciem kamery, napis na ramce, logo z tyłu.
function appleShape(sz) {
  const k = sz * CM, s = new THREE.Shape(), V = (a, b) => [a * k, b * k];
  const m = (a, b) => s.moveTo(...V(a, b)), bz = (a, b, c2, d, e, f) => s.bezierCurveTo(...V(a, b), ...V(c2, d), ...V(e, f));
  m(0, 0.55);
  bz(0.12, 0.66, 0.42, 0.68, 0.5, 0.45);
  bz(0.36, 0.38, 0.36, 0.1, 0.57, 0.02);        // nadgryzienie
  bz(0.5, -0.25, 0.36, -0.46, 0.22, -0.46);
  bz(0.12, -0.46, 0.08, -0.4, 0, -0.4);
  bz(-0.08, -0.4, -0.12, -0.46, -0.22, -0.46);
  bz(-0.42, -0.46, -0.6, -0.1, -0.58, 0.15);
  bz(-0.56, 0.48, -0.32, 0.68, -0.12, 0.62);
  bz(-0.06, 0.6, -0.03, 0.57, 0, 0.55);
  const leaf = new THREE.Shape(); leaf.moveTo(...V(0.02, 0.68)); leaf.quadraticCurveTo(...V(0.04, 0.97), ...V(0.3, 1.0)); leaf.quadraticCurveTo(...V(0.28, 0.74), ...V(0.02, 0.68));
  return [s, leaf];
}
function grilleTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#2a2b2f'; x.fillRect(0, 0, 64, 256); x.fillStyle = '#060607';
  for (let j = 0; j < 64; j++) for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(2 + i * 4 + (j % 2) * 2, 2 + j * 4, 1.05, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const macbook = {
  id: 'macbook-pro-16',
  name: 'MacBook Pro 16" M3',
  dims: { w: 35.6, d: 24.8, h: 24 },
  build({ open = 108 } = {}) {
    const g = new THREE.Group(), c = CM;
    const alu = new THREE.MeshStandardMaterial({ color: 0x2e2f33, metalness: 0.8, roughness: 0.38 });
    const well = new THREE.MeshStandardMaterial({ color: 0x1d1e21, metalness: 0.5, roughness: 0.5 });
    const keyM = new THREE.MeshStandardMaterial({ color: 0x0a0a0b, roughness: 0.62 });
    const glossy = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.15, metalness: 0.3 });
    const port = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
    const W = 35.57, D = 24.81, feet = 0.12, bh = 0.84, lh = 0.72, B = feet + bh; // B = wierzch podstawy
    // nóżki i podstawa
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.8 * c, 0.8 * c, feet * c, 16), port); f.position.set(sx * (W / 2 - 2.6) * c, feet / 2 * c, sz * (D / 2 - 2.6) * c); g.add(f); }
    const base = rb(W, bh, D, 0.42, alu); base.position.y = (feet + bh / 2) * c; g.add(base);
    // porty
    const portsL = [[-7.6, 1.6, 0.35], [-4.4, 0.95, 0.3], [-2.6, 0.95, 0.3], [5.6, 0.45, 0.45]];
    const portsR = [[-6.8, 1.45, 0.45], [-3.6, 0.95, 0.3], [5.2, 2.5, 0.22]];
    for (const [side, list] of [[-1, portsL], [1, portsR]]) for (const [z, len, hh] of list) {
      const pm = new THREE.Mesh(new THREE.BoxGeometry(0.06 * c, hh * c, len * c), port); pm.position.set(side * (W / 2 + 0.005) * c, (feet + bh / 2) * c, z * c); g.add(pm);
    }
    // wnęka klawiatury
    const kw = 27.6, kd = 11.75, kz = -D / 2 + 2.15 + kd / 2;
    const wl = new THREE.Mesh(new THREE.BoxGeometry(kw * c, 0.02 * c, kd * c), well); wl.position.set(0, (B + 0.005) * c, kz * c); g.add(wl);
    // klawisze — skok 1,9 cm, czapka 1,65 cm
    const p = 1.9, k = 1.62, keys = [];
    const row = (z, list, hz = k, x0 = -kw / 2 + 0.15) => { let x = x0; for (const u of list) { keys.push([x + u * p / 2, z, u * p - (p - k), hz]); x += u * p; } return x; };
    const z0 = kz - kd / 2 + 0.15 + p / 2;
    const fnEnd = row(z0, [1.5, ...Array(12).fill(1)]);                           // esc, F1–F12
    const tid = [fnEnd + p / 2, z0];                                               // Touch ID
    row(z0 + p, [...Array(13).fill(1), 1.5]);
    row(z0 + 2 * p, [1.5, ...Array(13).fill(1)]);
    row(z0 + 3 * p, [1.75, ...Array(11).fill(1), 1.75]);
    row(z0 + 4 * p, [2.25, ...Array(10).fill(1), 2.25]);
    const arX = row(z0 + 5 * p, [1, 1, 1, 1.25, 5, 1.25, 1]);
    keys.push([arX + p / 2, z0 + 5 * p + p / 4, k, k / 2 - 0.05], [arX + 1.5 * p, z0 + 5 * p - p / 4, k, k / 2 - 0.05], [arX + 1.5 * p, z0 + 5 * p + p / 4, k, k / 2 - 0.05], [arX + 2.5 * p, z0 + 5 * p + p / 4, k, k / 2 - 0.05]);
    const kg = new RoundedBoxGeometry(1 * c, 0.1 * c, 1 * c, 2, 0.03 * c);
    const im = new THREE.InstancedMesh(kg, keyM, keys.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    keys.forEach(([x, z, w, d], i) => { m4.compose(new THREE.Vector3(x * c, (B + 0.06) * c, z * c), q, new THREE.Vector3(w, 1, d)); im.setMatrixAt(i, m4); });
    g.add(im);
    const touch = rb(k, 0.1, k, 0.15, glossy); touch.position.set(tid[0] * c, (B + 0.06) * c, tid[1] * c); g.add(touch);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62 * c, 0.03 * c, 6, 32), alu); ring.rotation.x = Math.PI / 2; ring.position.set(tid[0] * c, (B + 0.115) * c, tid[1] * c); g.add(ring);
    // kratki głośników
    const gt = grilleTexture();
    for (const sx of [-1, 1]) { const gr = new THREE.Mesh(new THREE.PlaneGeometry(2.9 * c, kd * c), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.7, metalness: 0.4 })); gr.rotation.x = -Math.PI / 2; gr.position.set(sx * (kw / 2 + 0.35 + 1.45) * c, (B + 0.004) * c, kz * c); g.add(gr); }
    // gładzik z obwódką
    const tpw = 16, tpd = 9.9, tpz = D / 2 - 0.9 - tpd / 2;
    const tpO = rb(tpw + 0.12, 0.02, tpd + 0.12, 0.05, keyM); tpO.position.set(0, (B + 0.005) * c, tpz * c); g.add(tpO);
    const tp = rb(tpw, 0.03, tpd, 0.05, new THREE.MeshStandardMaterial({ color: 0x323338, metalness: 0.55, roughness: 0.22 })); tp.position.set(0, (B + 0.016) * c, tpz * c); g.add(tp);
    // wycięcie na kciuk z przodu i listwa zawiasu z tyłu
    const scoop = new THREE.Mesh(new THREE.CylinderGeometry(3 * c, 3 * c, 0.12 * c, 32, 1, false, Math.PI / 2, Math.PI), port); scoop.scale.z = 0.12; scoop.position.set(0, (B - 0.055) * c, (D / 2 - 0.02) * c); g.add(scoop);
    const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * c, 0.42 * c, 29.5 * c, 20), port); hb.rotation.z = Math.PI / 2; hb.position.set(0, (B - 0.05) * c, (-D / 2 + 0.35) * c); g.add(hb);

    // klapa na zawiasie (tył podstawy) — przeciągana myszą jak drzwi
    const hinge = joint(g, 0, B, -D / 2, { key: 'klapa', axis: 'x', wallsOnly: true, def: open, max: 135 });
    // płyta klapy leży nad osią zawiasu (zamknięta — na podstawie, nie w niej)
    const lp = new THREE.Group(); lp.position.z = -lh * c; hinge.add(lp);
    const lid = rb(W, D, lh, 0.38, alu); lid.position.set(0, D / 2 * c, lh / 2 * c); lp.add(lid);
    const bez = new THREE.Mesh(roundRectGeo(W - 0.5, D - 0.5, 0.9, 0.3), glossy); bez.position.set(0, D / 2 * c, (lh + 0.005) * c); lp.add(bez);
    const sw = 34.3, shh = 22.3, sy = D / 2 + 0.05;
    const scr = new THREE.Mesh(roundRectGeo(sw, shh, 0.9, 0.15), screenMat(false)); scr.position.set(0, sy * c, (lh + 0.012) * c); lp.add(scr);
    const notch = new THREE.Mesh(roundRectGeo(3.3, 0.75, 0.01, 0.3), glossy); notch.position.set(0, (sy + shh / 2 - 0.37) * c, (lh + 0.02) * c); lp.add(notch);
    const cam = new THREE.Mesh(new THREE.CircleGeometry(0.11 * c, 16), new THREE.MeshStandardMaterial({ color: 0x121a2a, roughness: 0.05, metalness: 0.6 })); cam.position.set(0, (sy + shh / 2 - 0.37) * c, (lh + 0.025) * c); lp.add(cam);
    const name = labelTex(512, 64, (x, w, h) => { x.fillStyle = '#8d8f95'; x.font = '500 34px "SF Pro Text","Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MacBook Pro', w / 2, h / 2); });
    decal(lp, 3.4, 0.42, name, 0, (sy - shh / 2 - 0.4) * c / CM, lh + 0.02, { metal: 0.3 });
    // logo na zewnętrznej stronie klapy
    const [ap, leaf] = appleShape(5.2);
    const logoM = new THREE.MeshStandardMaterial({ color: 0x17171a, metalness: 0.95, roughness: 0.12 });
    for (const sh of [ap, leaf]) { const lg = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), logoM); lg.rotation.y = Math.PI; lg.position.set(0, (D / 2 + 0.6) * c, -0.004 * c); lp.add(lg); }
    hinge.rotation.x = (90 - open) * Math.PI / 180; // 90° = pionowo, 0° = zamknięty
    shadows(g);
    g.userData.screen = { mat: scr.material, light: screenGlow(lp, 0, D / 2, 3, 0, D / 2 - 10, 120, 3), lid: hinge };
    return g;
  },
};

// Apple Magic Keyboard z blokiem numerycznym: 41,87 × 11,49 cm, wys. 0,41–1,09 cm (klin), aluminium + białe klawisze
export const keyboard = {
  id: 'magic-keyboard',
  name: 'Apple Magic Keyboard z blokiem numerycznym',
  dims: { w: 41.9, d: 11.5, h: 1.1 },
  build() {
    const g = new THREE.Group();
    const W = 41.87, D = 11.49, h0 = 0.41, h1 = 1.09;
    const alu = new THREE.MeshStandardMaterial({ color: 0xd8d9dc, metalness: 0.85, roughness: 0.32 });
    const keyM = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, roughness: 0.55 });
    // klin: profil boczny wyciągnięty wzdłuż x
    const pr = new THREE.Shape();
    pr.moveTo(-D / 2 * CM, 0); pr.lineTo(D / 2 * CM, 0); pr.lineTo(D / 2 * CM, h0 * CM);
    pr.lineTo(-D / 2 * CM, h1 * CM); pr.lineTo(-D / 2 * CM, 0);
    const bg = new THREE.ExtrudeGeometry(pr, { depth: (W - 0.4) * CM, bevelEnabled: true, bevelThickness: 0.2 * CM, bevelSize: 0.15 * CM, bevelSegments: 2 });
    bg.rotateY(-Math.PI / 2); bg.translate((W - 0.4) / 2 * CM, 0, 0);
    const base = new THREE.Mesh(bg, alu); g.add(base);
    // klawisze: 6 rzędów (funkcyjny niski), blok główny 15 j., blok nawigacji 3 j., blok numeryczny 4 j.
    const p = 1.82, k = 1.52, slope = Math.atan((h1 - h0) / D);
    const surf = z => h0 + (h1 - h0) * (D / 2 - z) / D;
    const keysL = [];
    const row = (z, hh, x0, widths) => { let x = x0; for (const u of widths) { if (u > 0) keysL.push([x + u * p / 2, z, u * p - (p - k), hh]); x += Math.abs(u) * p; } };
    const zF = -D / 2 + 0.85, z1 = zF + 0.55 + 0.4 + p / 2;
    const xM = -W / 2 + 0.55, xN = xM + 15 * p + 0.45, xP = xN + 3 * p + 0.45;
    row(zF, 0.8, xM, [1, ...Array(14).fill(1)]); row(zF, 0.8, xN, [1, 1, 1]); row(zF, 0.8, xP, [1, 1, 1, 1]);
    const rowsM = [[...Array(13).fill(1), 2], [1.5, ...Array(12).fill(1), 1.5], [1.75, ...Array(11).fill(1), 2.25], [2.25, ...Array(10).fill(1), 2.75], [1.25, 1.25, 1.25, 1.5, 6, 1.5, 1.25, 1]];
    const rowsN = [[1, 1, 1], [1, 1, 1], [], [-1, 1], [1, 1, 1]];
    const rowsP = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 1], [2, 1]];
    rowsM.forEach((r, i) => row(z1 + i * p, k, xM, r));
    rowsN.forEach((r, i) => row(z1 + i * p, k, xN, r));
    rowsP.forEach((r, i) => row(z1 + i * p, k, xP, r));
    keysL.push([xP + 3.5 * p, z1 + 3.5 * p, k, p + k]); // Enter na dwa rzędy
    const kg = new RoundedBoxGeometry(1 * CM, 0.22 * CM, 1 * CM, 2, 0.08 * CM);
    const im = new THREE.InstancedMesh(kg, keyM, keysL.length), m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), slope);
    keysL.forEach(([x, z, w, d], i) => { m4.compose(new THREE.Vector3(x * CM, (surf(z) + 0.1) * CM, z * CM), q, new THREE.Vector3(w, 1, d)); im.setMatrixAt(i, m4); });
    im.castShadow = true; g.add(im);
    return shadows(g);
  },
};
