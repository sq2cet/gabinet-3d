// World behind the openings: landscape outside the window (deck, lawn, meadow, tree line, sky; all procedural)
// and a corridor behind the door. Both are drawn only where the opening wrote to the stencil buffer,
// so the "scenery" is not visible from outside the room, and from inside the view shifts with the camera (parallax).
import * as THREE from 'three';
import { rng } from './textures.js';

const CM = 0.01;
export const STENCIL = { window: 1, door: 2 };

// Opening mask material: writes the stencil, draws no colour
export function maskMaterial(ref) {
  return new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, side: THREE.DoubleSide,
    stencilWrite: true, stencilRef: ref, stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp,
  });
}
// Content visible only through the mask
function through(mat, ref) {
  Object.assign(mat, { stencilWrite: true, stencilRef: ref, stencilFunc: THREE.EqualStencilFunc,
    stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
  return mat;
}
const late = m => { m.renderOrder = 2; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; return m; };

// ---------- value noise (procedural landscape) ----------
function hash2(i, j, s) { let h = (i * 374761393 + j * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, o = 4) { let t = 0, a = 0.5, f = 1, n = 0; for (let k = 0; k < o; k++) { t += a * vnoise(x * f, y * f, s + k * 17); n += a; a *= 0.5; f *= 2.03; } return t / n; }
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace); // vertex colours in sRGB → linear
const HAZE = [0.70, 0.77, 0.84]; // atmospheric haze (sky colour at the horizon)

// Deck: Liderwood composite boards (reversible: two colours on one profile), 14 × 300 cm
export const TERRACES = [
  { id: 'amber', name: 'Amber', code: 'L4850' }, { id: 'antique', name: 'Antique', code: 'L4850' },
  { id: 'teak', name: 'Teak', code: 'L3165' }, { id: 'redwood', name: 'Redwood', code: 'L3165' },
  { id: 'dab-naturalny', name: 'Dąb Naturalny', code: 'L1256' }, { id: 'dab-winchester', name: 'Dąb Winchester', code: 'L1256' },
];
const DECK = { w: 6, d: 2, top: -0.02, ground: -0.15 }; // m: width along the facade, depth from the facade (2 m per the user), board top, lawn level

// Fine grass texture: neutral (greys), the colour comes from the vertices
function grassDetail() {
  const px = 256, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d'), R = rng(77);
  x.fillStyle = '#d4d4d4'; x.fillRect(0, 0, px, px);
  for (let i = 0; i < 5200; i++) {
    const v = R() < 0.5 ? 150 + R() * 40 : 225 + R() * 30;
    x.strokeStyle = `rgb(${v},${v},${v})`; x.globalAlpha = 0.35 + R() * 0.45; x.lineWidth = 0.8 + R();
    const a = R() * px, b = R() * px, l = 2 + R() * 5, t = R() * Math.PI * 2;
    for (const [ox, oy] of [[0, 0], [px, 0], [-px, 0], [0, px], [0, -px]]) {
      x.beginPath(); x.moveTo(a + ox, b + oy); x.lineTo(a + ox + Math.cos(t) * l, b + oy + Math.sin(t) * l); x.stroke();
    }
  }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// Sky: gradient + puffy clouds (equirectangular map of the upper hemisphere)
function skyTexture() {
  const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), R = rng(5);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#3f72bd'); g.addColorStop(0.55, '#7ea6d6'); g.addColorStop(0.86, '#b3cae2'); g.addColorStop(1, '#c4d3e2');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // clouds: clusters of soft circles with flat bottoms; smaller and denser near the horizon (perspective)
  for (let k = 0; k < 46; k++) {
    const cy = H * (0.45 + Math.pow(R(), 0.7) * 0.42), sc = 0.35 + (cy / H - 0.45) * -0.4 + 0.5 * (1 - (cy / H - 0.45) / 0.42);
    const cx = R() * W, cw = (60 + R() * 160) * sc, ch = cw * (0.28 + R() * 0.12), base = cy + ch * 0.35;
    for (let i = 0; i < 26; i++) {
      const bx = cx + (R() - 0.5) * cw, by = cy + (R() - 0.8) * ch, r = (0.18 + R() * 0.3) * cw * (1 - Math.abs(bx - cx) / cw);
      if (r <= 2) continue;
      for (const ox of [0, W, -W]) {
        const gr = x.createRadialGradient(bx + ox, by - r * 0.25, r * 0.1, bx + ox, by, r);
        gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.6, 'rgba(246,248,252,0.45)'); gr.addColorStop(1, 'rgba(235,240,248,0)');
        x.save(); x.beginPath(); x.rect(0, 0, W, base); x.clip(); x.fillStyle = gr; x.fillRect(bx + ox - r, by - r, 2 * r, 2 * r); x.restore();
      }
    }
    // slightly grey, flat cloud base
    const sh = x.createLinearGradient(0, base - ch * 0.5, 0, base);
    sh.addColorStop(0, 'rgba(160,172,190,0)'); sh.addColorStop(1, 'rgba(160,172,190,0.22)');
    x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = sh; x.fillRect(cx - cw, base - ch * 0.5, cw * 2, ch * 0.5); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

// ---------- trees: atlas of 4 × 2 cells, 256 × 512 px ----------
const TREE_TYPES = ['swierk', 'swierk2', 'sosna', 'dab', 'lipa', 'brzoza', 'topola', 'krzew'];
function drawTree(x, type, ox, oy, W, H, R) {
  const blob = (bx, by, r, col) => { x.fillStyle = col; x.beginPath(); x.ellipse(ox + bx, oy + by, r, r * (0.8 + R() * 0.3), R() * 3, 0, Math.PI * 2); x.fill(); };
  const shade = (base, k) => `rgb(${base.map(v => Math.round(Math.min(255, v * k))).join(',')})`;
  const trunk = (x0, y0, y1, w0, w1, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(ox + x0 - w0, oy + y0); x.lineTo(ox + x0 - w1, oy + y1); x.lineTo(ox + x0 + w1, oy + y1); x.lineTo(ox + x0 + w0, oy + y0); x.fill(); };
  const cx = W / 2, by = H - 4;
  // deciduous crown: brush blobs, lighter at the upper left (sun), dark inside
  const crown = (ccx, ccy, rx, ry, base, n, rmin, rmax, holes = 0) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()), lobe = 0.82 + 0.18 * Math.sin(a * 5 + R());
      const px = ccx + Math.cos(a) * d * rx * lobe, py = ccy + Math.sin(a) * d * ry * lobe;
      const lit = 0.5 + 0.5 * (-(px - ccx) / rx * 0.45 - (py - ccy) / ry * 0.75) / 1.2;
      pts.push([px, py, rmin + R() * (rmax - rmin), lit]);
    }
    pts.sort((a, b) => a[3] - b[3]);
    for (const [px, py, r, lit] of pts) { if (holes && R() < holes) continue; blob(px, py, r, shade(base, 0.55 + lit * 0.85 + (R() - 0.5) * 0.12)); }
  };
  if (type === 'swierk' || type === 'swierk2') {
    const top = type === 'swierk' ? 6 : 30, wmax = W * (type === 'swierk' ? 0.44 : 0.4);
    trunk(cx, by, by - H * 0.2, 5, 3, '#3a2b20');
    const tiers = 26, base = type === 'swierk' ? [38, 64, 44] : [34, 58, 48];
    for (let k = 0; k < tiers; k++) {
      const t = k / (tiers - 1), y = mix(by - H * 0.06, top, t), hw = wmax * Math.pow(1 - t, 0.95) + 3;
      for (const sd of [-1, 1]) {
        const len = hw * (0.75 + R() * 0.3), sag = 6 + len * 0.22;
        for (let i = 0; i < 9; i++) {
          const f = i / 8, px = cx + sd * len * f, py = y + sag * f * f + (R() - 0.5) * 4, r = (1 - f * 0.55) * (4 + hw * 0.09);
          const lit = sd < 0 ? 1.08 : 0.82;
          blob(px, py, r, shade(base, (0.75 + R() * 0.35) * lit * (0.8 + 0.3 * t)));
        }
      }
    }
    // tip
    x.fillStyle = shade(base, 0.9); x.beginPath(); x.moveTo(ox + cx, oy + top - 14); x.lineTo(ox + cx - 4, oy + top + 10); x.lineTo(ox + cx + 4, oy + top + 10); x.fill();
  } else if (type === 'sosna') {
    // tall, reddish trunk, umbrella crown in the top 1/3
    trunk(cx, by, H * 0.3, 7, 4, '#6e4a32');
    x.strokeStyle = '#a0643c'; x.lineWidth = 2; x.beginPath(); x.moveTo(ox + cx + 1, oy + H * 0.62); x.lineTo(ox + cx + 1, oy + H * 0.3); x.stroke();
    for (const [dx, dy] of [[-40, H * 0.36], [38, H * 0.33], [-10, H * 0.24]]) { x.strokeStyle = '#5a3c28'; x.lineWidth = 3; x.beginPath(); x.moveTo(ox + cx, oy + H * 0.36); x.lineTo(ox + cx + dx, oy + dy); x.stroke(); }
    const base = [44, 70, 46];
    crown(cx - 34, H * 0.27, 52, 34, base, 380, 3, 8);
    crown(cx + 36, H * 0.25, 50, 30, base, 380, 3, 8);
    crown(cx - 4, H * 0.15, 62, 40, base, 520, 3, 9);
  } else if (type === 'dab' || type === 'lipa') {
    const oak = type === 'dab';
    trunk(cx, by, H * 0.5, oak ? 12 : 9, oak ? 8 : 6, '#3e3127');
    for (const [dx, dy] of [[-54, H * 0.36], [50, H * 0.4], [-20, H * 0.3], [26, H * 0.28]]) { x.strokeStyle = '#3e3127'; x.lineWidth = 6; x.beginPath(); x.moveTo(ox + cx, oy + H * 0.55); x.quadraticCurveTo(ox + cx + dx * 0.4, oy + H * 0.45, ox + cx + dx, oy + dy); x.stroke(); }
    const base = oak ? [62, 92, 44] : [70, 104, 48];
    crown(cx, H * (oak ? 0.36 : 0.33), W * 0.46, H * (oak ? 0.27 : 0.3), base, 2600, 3, 8);
  } else if (type === 'brzoza') {
    // white trunk with black marks, sparse lacy crown
    trunk(cx, by, H * 0.12, 5, 2.5, '#e6e2d8');
    for (let i = 0; i < 22; i++) { const y = mix(by - 10, H * 0.25, R()); x.fillStyle = '#26221f'; x.fillRect(ox + cx - 4 + R() * 2, oy + y, 4 + R() * 4, 1.5 + R() * 2); }
    const base = [104, 140, 66];
    crown(cx, H * 0.3, W * 0.36, H * 0.26, base, 1600, 2, 5, 0.2);
  } else if (type === 'topola') {
    trunk(cx, by, H * 0.3, 7, 4, '#4a4036');
    crown(cx, H * 0.4, W * 0.24, H * 0.36, [58, 90, 50], 2200, 3, 7);
  } else { // shrub: fills the bottom 40% of the cell
    crown(cx, H * 0.8, W * 0.46, H * 0.17, [64, 96, 46], 1500, 3, 8);
  }
}
function treeAtlas(haze) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const x = c.getContext('2d');
  TREE_TYPES.forEach((t, i) => drawTree(x, t, (i % 4) * 256, Math.floor(i / 4) * 512, 256, 512, rng(100 + i)));
  if (haze > 0) { // aerial perspective: farther rows paler and cooler
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgba(${HAZE.map(v => Math.round(v * 255)).join(',')},${haze})`; x.fillRect(0, 0, 1024, 1024);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Outside {
  // win: { cx, cz, t } window centre in metres (on the plan) and wall thickness; outward direction = −z
  constructor(scene, { win, door, floorMat }) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.basic = [];
    this.buildLandscape(win);
    this.buildTerrace(win);
    if (door) this.buildCorridor(door, floorMat);
  }

  add(mesh, hex) { // content outside the window: only through the window mask, dimmed by time of day
    through(mesh.material, STENCIL.window); mesh.material.fog = false;
    this.group.add(late(mesh)); this.basic.push([mesh.material, hex]); return mesh;
  }

  // Local frame: u along the facade (= x), w distance outward from the facade face
  buildLandscape(win) {
    const G = DECK.ground, X = u => win.cx + u, Z = w => win.cz - win.t - w;
    // ground colour: lawn (mowing stripes) → meadow (straw, olive, fresh green) → shade under the forest, haze
    const lawnEdge = u => 15 + 4 * fbm(u * 0.06, 3.1, 11) + Math.max(0, Math.abs(u) - 14) * -0.4;
    const groundCol = (u, w) => {
      const n = fbm(u * 0.35, w * 0.35, 1), n2 = fbm(u * 0.05, w * 0.05, 2);
      const mow = (Math.floor((u + 200) / 0.9) % 2) ? 1.05 : 0.95;
      let r = 0.31 * (0.88 + 0.24 * n) * mow, g = 0.47 * (0.9 + 0.2 * n) * mow, b = 0.19 * (0.9 + 0.2 * n);
      const m = sstep(-0.8, 0.8, w - lawnEdge(u));
      if (m > 0) {
        const straw = sstep(0.35, 0.7, fbm(u * 0.04, w * 0.06, 3)), fresh = sstep(0.5, 0.75, fbm(u * 0.09, w * 0.09, 4));
        let mr = mix(0.47, 0.66, straw), mg = mix(0.52, 0.60, straw), mb = mix(0.25, 0.36, straw);
        mr = mix(mr, 0.36, fresh * 0.6); mg = mix(mg, 0.55, fresh * 0.6); mb = mix(mb, 0.20, fresh * 0.6);
        const fl = sstep(0.68, 0.8, fbm(u * 0.15, w * 0.15, 5)) * 0.12; // flowering patches
        mr += fl; mg += fl * 0.9; mb += fl * 0.4;
        const k = 0.86 + 0.28 * n;
        r = mix(r, mr * k, m); g = mix(g, mg * k, m); b = mix(b, mb * k, m);
      }
      const forest = sstep(80, 99, w + 6 * (n2 - 0.5)); // shade and leaf litter under the tree line
      r = mix(r, 0.22, forest * 0.6); g = mix(g, 0.30, forest * 0.6); b = mix(b, 0.17, forest * 0.6);
      const hz = sstep(10, 140, w) * 0.42; // haze
      return lin(mix(r, HAZE[0], hz) / 0.83, mix(g, HAZE[1], hz) / 0.83, mix(b, HAZE[2], hz) / 0.83);
    };
    const detail = grassDetail();
    const gridMesh = (u0, u1, w0, w1, nu, nw, pw, y, rep) => {
      const pos = [], col = [], uv = [], idx = [];
      const U = i => { const t = i / nu * 2 - 1; return mix(u0, u1, (Math.sign(t) * Math.pow(Math.abs(t), pw) + 1) / 2); };
      const Wf = k => mix(w0, w1, Math.pow(k / nw, pw));
      for (let k = 0; k <= nw; k++) for (let i = 0; i <= nu; i++) {
        const u = U(i), w = Wf(k), c = groundCol(u, w);
        pos.push(X(u), y, Z(w)); col.push(c.r, c.g, c.b); uv.push(u / rep, w / rep);
      }
      for (let k = 0; k < nw; k++) for (let i = 0; i < nu; i++) { const a = k * (nu + 1) + i, b = a + nu + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      return g;
    };
    const gm = new THREE.MeshBasicMaterial({ map: detail, vertexColors: true, side: THREE.DoubleSide });
    // far ground (sparse mesh, denser near the window) and near ground (dense, for lawn stripes)
    this.add(new THREE.Mesh(gridMesh(-200, 200, -0.5, 190, 240, 160, 1.7, G - 0.01, 0.7), gm), 0xffffff);
    this.add(new THREE.Mesh(gridMesh(-16, 16, -0.5, 22, 160, 110, 1, G, 0.7), gm.clone()), 0xffffff);

    // 3D grass blades: lawn (5–10 cm) and meadow (20–50 cm tufts with flowers)
    const R = rng(31), pos = [], col = [];
    const tri = (x0, y0, z0, x1, y1, z1, x2, y2, z2, c0, c1) => { pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2); col.push(c0.r, c0.g, c0.b, c0.r, c0.g, c0.b, c1.r, c1.g, c1.b); };
    const blade = (u, w, h, wd, lean, a, base, jit) => {
      const ca = Math.cos(a) * wd / 2, sa = Math.sin(a) * wd / 2, x0 = X(u), z0 = Z(w);
      const lx = Math.cos(lean[1]) * lean[0], lz = Math.sin(lean[1]) * lean[0];
      const c0 = lin(base[0] * 0.5 * jit, base[1] * 0.55 * jit, base[2] * 0.5 * jit), c1 = lin(Math.min(1, base[0] * 1.2 * jit), Math.min(1, base[1] * 1.15 * jit), Math.min(1, base[2] * 1.1 * jit));
      tri(x0 - ca, G, z0 - sa, x0 + ca, G, z0 + sa, x0 + lx, G + h, z0 + lz, c0, c1);
    };
    const nLawn = 70000;
    for (let n = 0; n < nLawn; n++) {
      const u = (R() - 0.5) * 2 * 11, w = DECK.d + 0.02 + R() * 18;
      if (w > lawnEdge(u) + 0.3) continue;
      if (Math.abs(u) > 8 && R() < (Math.abs(u) - 8) / 3) continue;
      const nn = fbm(u * 0.35, w * 0.35, 1), base = [0.31 * (0.88 + 0.24 * nn), 0.47 * (0.9 + 0.2 * nn), 0.19];
      blade(u, w, 0.045 + R() * 0.05, 0.006 + R() * 0.004, [0.005 + R() * 0.02, R() * 6.3], R() * Math.PI, base, 0.85 + R() * 0.3);
    }
    const flowers = [[0.96, 0.95, 0.9], [0.93, 0.8, 0.22], [0.6, 0.47, 0.78], [0.8, 0.24, 0.18], [0.95, 0.95, 0.95]];
    for (let n = 0; n < 20000; n++) {
      const w = 13 + Math.pow(R(), 0.8) * 34, u = (R() - 0.5) * 2 * (10 + w * 1.4);
      if (w < lawnEdge(u) + 0.4 || Math.abs(u) > 60) continue;
      const straw = sstep(0.35, 0.7, fbm(u * 0.04, w * 0.06, 3)), base = [mix(0.45, 0.7, straw), mix(0.55, 0.62, straw), mix(0.24, 0.34, straw)];
      const h0 = 0.2 + R() * 0.3, nb = 4;
      for (let b = 0; b < nb; b++) blade(u + (R() - 0.5) * 0.06, w + (R() - 0.5) * 0.06, h0 * (0.7 + R() * 0.4), 0.012 + R() * 0.008, [0.04 + R() * 0.1, R() * 6.3], R() * Math.PI, base, 0.8 + R() * 0.35);
      if (R() < 0.22) { // flower: a small disc facing the window
        const f = flowers[Math.floor(R() * (R() < 0.1 ? 5 : 3))], c = lin(...f), s = 0.012 + R() * 0.012, x0 = X(u), z0 = Z(w), y0 = G + h0 * (0.9 + R() * 0.3);
        tri(x0 - s, y0 - s, z0, x0 + s, y0 - s, z0, x0, y0 + s, z0, c, c); tri(x0 - s, y0 + s * 0.3, z0, x0 + s, y0 + s * 0.3, z0, x0, y0 - s * 1.1, z0, c, c);
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), 0xffffff);

    // tree line: 4 rows on an arc at 100–130 m (±88° from the window axis), shrubs in front; farther rows behind haze
    const TR = rng(9), O = { u: 0, w: 0 }; // arc centre: the window
    const rows = [
      { r: 98, step: 8, types: [7], h: [2.5, 5], haze: 0.14 },
      { r: 104, step: 7, types: [3, 4, 5, 3, 4, 0, 6], h: [13, 22], haze: 0.18 },
      { r: 113, step: 6.5, types: [0, 1, 2, 3, 4, 6, 0, 1], h: [16, 26], haze: 0.26 },
      { r: 122, step: 6, types: [0, 1, 2, 1, 0, 3], h: [17, 27], haze: 0.33 },
      { r: 131, step: 5.5, types: [0, 1, 1, 2, 0], h: [18, 28], haze: 0.40 },
    ];
    for (const row of rows) {
      const tex = treeAtlas(row.haze), p = [], uvs = [], idx = [];
      const span = 1.54; // rad (±88°)
      for (let a = -span; a <= span; a += row.step / row.r) {
        const ang = a + (TR() - 0.5) * row.step / row.r * 0.8, r = row.r + (TR() - 0.5) * 6;
        const u = O.u + Math.sin(ang) * r, w = O.w + Math.cos(ang) * r;
        const ty = row.types[Math.floor(TR() * row.types.length)], cell = TREE_TYPES.length > ty ? ty : 0;
        const vis = ty === 7 ? 0.4 : 1; // a shrub fills the bottom 40% of the cell
        const h = (row.h[0] + TR() * (row.h[1] - row.h[0])) / vis, wd = h * 0.5 * (0.85 + TR() * 0.3) * (TR() < 0.5 ? 1 : -1);
        const tx = Math.cos(ang) * wd / 2, tw = -Math.sin(ang) * wd / 2; // tangent to the arc (facing the window)
        const i0 = p.length / 3, y0 = G - 0.4;
        p.push(X(u - tx), y0, Z(w - tw), X(u + tx), y0, Z(w + tw), X(u + tx), y0 + h, Z(w + tw), X(u - tx), y0 + h, Z(w - tw));
        const c0 = (cell % 4) / 4, r0 = 1 - Math.floor(cell / 4) / 2; // v from the bottom
        uvs.push(c0 + 0.002, r0 - 0.5, c0 + 0.248, r0 - 0.5, c0 + 0.248, r0, c0 + 0.002, r0);
        idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
      this.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide })), 0xffffff);
    }
    // dark forest backdrop behind the last row (no sky showing between trunks)
    {
      const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const x = c.getContext('2d'), R2 = rng(12);
      for (let i = 0; i < 2600; i++) {
        const px = R2() * 2048, top = 256 * (0.18 + 0.32 * fbm(px * 0.01, 0, 21)), py = top + R2() * (256 - top);
        const k = 0.75 + R2() * 0.35 - (py - top) / 256 * 0.3;
        x.fillStyle = `rgb(${[46, 66, 50].map((v, j) => Math.round(mix(v * k, HAZE[j] * 255, 0.42))).join(',')})`;
        x.beginPath(); x.arc(px, py, 6 + R2() * 12, 0, Math.PI * 2); x.fill();
      }
      x.fillStyle = `rgb(${[46, 66, 50].map((v, j) => Math.round(mix(v * 0.75, HAZE[j] * 255, 0.42))).join(',')})`; x.fillRect(0, 200, 2048, 56);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const span = 3.3, geo = new THREE.CylinderGeometry(140, 140, 24, 96, 1, true, Math.PI - span / 2, span);
      const band = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.BackSide }));
      band.position.set(X(0), G + 12 - 0.5, Z(0)); this.add(band, 0xffffff);
    }
    // sky: hemisphere around the window
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2 + 0.06), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide }));
    sky.position.set(X(0), G, Z(0)); this.add(sky, 0xffffff);
  }

  // Composite deck in front of the French window: boards parallel to the facade, 2 cm below the room floor
  buildTerrace(win) {
    const { w: Wd, d: D, top, ground } = DECK, X = u => win.cx + u, Z = w => win.cz - win.t - w;
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    // boards run into the reveal right under the window frame (frame: centre 20 cm into the wall, 8 cm profile), no grass strip under the door
    const rv = Math.max(0, win.t - (Math.min(0.20, win.t - 0.06) + 0.04)), Dt = D + rv;
    const geo = new THREE.PlaneGeometry(Wd, Dt); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Wd / 3.0, uv.getY(i) * Dt / 1.16);
    const deck = new THREE.Mesh(geo, mat); deck.position.set(X(0), top, Z((D - rv) / 2)); this.add(deck, 0xffffff);
    // fascia board: the same board, in shadow
    const fm = new THREE.MeshBasicMaterial({ color: 0x8c8c8c }), h = top - ground + 0.01;
    const edge = (w, d, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fm); m.position.set(x, ground - 0.01 + h / 2, z); m.rotation.y = ry; this.group.add(late(m)); };
    edge(Wd, h, X(0), Z(D), 0); edge(D, h, X(-Wd / 2), Z(D / 2), Math.PI / 2); edge(D, h, X(Wd / 2), Z(D / 2), Math.PI / 2);
    through(fm, STENCIL.window); fm.side = THREE.DoubleSide; this.basic.push([fm, 0x8c8c8c]);
    this.deckMat = mat; this.edgeMat = fm;
  }
  setTerrace(id) {
    if (this.terraceId === id) return; this.terraceId = id;
    new THREE.TextureLoader().load(`assets/taras/${id}.jpg`, t => {
      if (this.terraceId !== id) return;
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      const old = this.deckMat.map; this.deckMat.map = t; this.edgeMat.map = t; this.deckMat.needsUpdate = this.edgeMat.needsUpdate = true;
      if (old) old.dispose();
    });
  }

  buildCorridor(d, floorMat) {
    // corridor behind the door: a box seen from inside, permanently lit (emissive)
    const g = new THREE.Group();
    const L = 3.6, Wd = 1.5, H = d.H;
    const wall = through(new THREE.MeshStandardMaterial({ color: 0xe9e5de, emissive: 0xe9e5de, emissiveIntensity: 0.32, roughness: 0.9, side: THREE.BackSide }), STENCIL.door);
    const box = late(new THREE.Mesh(new THREE.BoxGeometry(Wd, H, L), wall));
    box.position.set(-Wd / 2, H / 2, 0); g.add(box);
    const fl = floorMat.clone(); through(fl, STENCIL.door); fl.emissive = new THREE.Color(0x2a2520);
    const floor = late(new THREE.Mesh(new THREE.PlaneGeometry(Wd, L), fl)); floor.rotation.x = -Math.PI / 2; floor.position.set(-Wd / 2, 0.002, 0);
    floor.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = i % 2 ? v * L * 100 : v * Wd * 100; });
    g.add(floor);
    // ceiling light
    const lampM = through(new THREE.MeshBasicMaterial({ color: 0xfff3df }), STENCIL.door);
    const pl = late(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 32), lampM)); pl.position.set(-Wd / 2, H - 0.03, 0); g.add(pl);
    // corridor walls are rotated like the door wall: local x = into the corridor
    g.position.set(d.x, 0, d.z); g.rotation.y = d.rot;
    this.group.add(g);
    this.floorMat = fl;
  }

  // f: 0 night … 1 full day
  setDay(f) {
    for (const [m, hex] of this.basic) {
      const c = new THREE.Color(hex);
      m.color.setRGB(c.r * (0.04 + 0.96 * f), c.g * (0.05 + 0.95 * f), c.b * (0.09 + 0.91 * f));
    }
  }
  syncFloor(floorMat) {
    if (!this.floorMat) return;
    this.floorMat.map = floorMat.map; this.floorMat.bumpMap = floorMat.bumpMap; this.floorMat.roughnessMap = floorMat.roughnessMap; this.floorMat.needsUpdate = true;
  }
}
