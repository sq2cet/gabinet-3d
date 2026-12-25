// IKEA JÄRINGSHOLM — 3-os. sofa rozkładana z szezlongiem (00662014 ciemnozielony, 50661173 beżowy, 70662015 jasnobeżowy).
// Wymiary producenta (cm): szer. 228, gł. 134, wys. 86, wys. oparcia 77, wys. siedziska 46, gł. siedziska 43,
// szer. siedziska 196, prześwit 10, gł. szezlonga 117 (siedzisko 95), łóżko 197 × 116.
// Z instrukcji montażu (AA-2722788-2) i zdjęć — przyjęte:
//   podłokietniki 16 × 91 (wys. 60), szezlong 72 + część główna 124 = 196, oparcie (rama) 20 cm grubości,
//   część główna po złożeniu 91 cm głębokości, szezlong 134 (z ramą oparcia).
//   10 nóg Ø5: szezlong 4, rama tylna 2, wysuwane siedzisko 2, podłokietnik części głównej 2.
// Rozkładanie (str. 14–15 instrukcji): zdjąć dwie poduszki części głównej → wysunąć siedzisko o 43 cm do linii szezlonga
//   → oparcie przechyla się o 90° do przodu i leży płasko (górą na 46 cm) jako tylna połowa łóżka.
// Szezlong: siedzisko podnoszone (zawias z tyłu), pod nim pojemnik.
// Wariant 'side': 'L' — szezlong po lewej (patrząc od frontu), 'P' — po prawej (lustrzanie; montaż wg str. 16–27).
// Pokrycie: gruby sztruks ~1 cm prążka (zieleń, beż) albo melanż (jasnobeżowy, nogi z drewna).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CM, joint, shadows } from './common.js';
import { rng, keep } from '../textures.js';

export const SOFA_COLORS = [
  { id: 'ciemnozielony', name: 'Ciemnozielony', base: [62, 86, 75], sheen: 0x8fb3a2, cord: true, legs: 'black' },
  { id: 'bezowy', name: 'Beżowy', base: [170, 158, 147], sheen: 0xe6dcd2, cord: true, legs: 'black' },
  { id: 'jasnobezowy', name: 'Jasnobeżowy', base: [216, 210, 198], sheen: 0xffffff, cord: false, legs: 'wood' },
];

// ---------- tkanina ----------
// Kafel 4 × 4 cm: sztruks — 4 prążki biegnące wzdłuż v (zmiana wzdłuż u); melanż — nakrapiany splot.
const texCache = new Map();
function fabricMaps(col) {
  if (texCache.has(col.id)) return texCache.get(col.id);
  const N = 256, R = rng(col.cord ? 11 : 23);
  const cMap = document.createElement('canvas'), cBump = document.createElement('canvas');
  cMap.width = cMap.height = cBump.width = cBump.height = N;
  const im = cMap.getContext('2d').createImageData(N, N), ib = cBump.getContext('2d').createImageData(N, N);
  // szum runa (wspólny dla obu map), okresowy w kaflu
  const pile = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) pile[i] = R() - 0.5;
  const sm = new Float32Array(N * N); // lekko rozmyty — runo
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0; for (let k = -1; k <= 1; k++) s += pile[y * N + ((x + k + N) % N)] + pile[((y + k + N) % N) * N + x];
    sm[y * N + x] = s / 6 + pile[y * N + x] * 0.5;
  }
  // melanż: plamki jaśniejszych/ciemniejszych włókien wydłużone wzdłuż osi splotu
  const fleck = new Float32Array(N * N);
  if (!col.cord) for (let n = 0; n < 900; n++) {
    const x0 = Math.floor(R() * N), y0 = Math.floor(R() * N), len = 2 + Math.floor(R() * 6), v = (R() - 0.5) * 2, hz = R() < 0.5;
    for (let k = 0; k < len; k++) { const x = (x0 + (hz ? k : 0)) % N, y = (y0 + (hz ? 0 : k)) % N; fleck[y * N + x] += v; }
  }
  const per = N / 4; // piksele na prążek (1 cm)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    let h, shade;
    if (col.cord) {
      const s = (x % per) / per;                    // 0..1 w poprzek prążka
      const prof = Math.pow(Math.sin(Math.PI * s), 0.55); // zaokrąglony grzbiet, wąski rowek
      h = prof * 0.85 + sm[i] * 0.25;
      shade = 0.74 + 0.30 * prof + sm[i] * 0.12;
    } else {
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 0.04 : -0.04;
      h = 0.5 + sm[i] * 0.35 + weave + fleck[i] * 0.2;
      shade = 0.95 + sm[i] * 0.10 + weave * 0.6 + fleck[i] * 0.13;
    }
    for (let c = 0; c < 3; c++) im.data[i * 4 + c] = Math.max(0, Math.min(255, col.base[c] * shade));
    im.data[i * 4 + 3] = 255;
    const hb = Math.max(0, Math.min(255, h * 255)); ib.data[i * 4] = ib.data[i * 4 + 1] = ib.data[i * 4 + 2] = hb; ib.data[i * 4 + 3] = 255;
  }
  cMap.getContext('2d').putImageData(im, 0, 0); cBump.getContext('2d').putImageData(ib, 0, 0);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const out = { map: keep(mk(cMap, true)), bump: keep(mk(cBump, false)) }; // współdzielone między przebudowami
  texCache.set(col.id, out); return out;
}
function fabricMat(col) {
  const t = fabricMaps(col);
  return new THREE.MeshPhysicalMaterial({
    map: t.map, bumpMap: t.bump, bumpScale: col.cord ? 1.4 : 0.8, roughness: 0.92, metalness: 0,
    sheen: col.cord ? 0.8 : 0.4, sheenColor: new THREE.Color(col.sheen), sheenRoughness: 0.5, envMapIntensity: 0.5,
  });
}

// UV w cm, kierunek prążków jak na zdjęciach:
//  'x' (siedziska, szezlong, oparcie, poduszki): front/tył pionowo, góra od przodu do tyłu, boki poziomo;
//  'z' (podłokietniki): boki i wierzch w poprzek długości, front pionowo.
function ribUV(geo, mode) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / CM, y = p.getY(i) / CM, z = p.getZ(i) / CM;
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (mode === 'x') {
      if (ax > ay && ax > az) { u = y; v = z; } else { u = x; v = ay > az ? z : y; }
    } else if (mode === 'lid') { // klapa zbudowana wzdłuż +y (grubość w z): wierzch od przodu do tyłu, boki poziomo
      if (ax > ay && ax > az) { u = z; v = y; } else { u = x; v = az > ay ? y : z; }
    } else {
      if (az > ax && az > ay) { u = x; v = y; } else { u = z; v = ay > ax ? x : y; }
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true; return geo;
}
// prostopadłościan z zaokrąglonymi krawędziami, wymiary i pozycja (środek) w cm
function pad(parent, w, h, d, x, y, z, mat, r = 3, mode = 'x') {
  r = Math.min(r, w / 2 - 0.05, h / 2 - 0.05, d / 2 - 0.05);
  const m = new THREE.Mesh(ribUV(new RoundedBoxGeometry(w * CM, h * CM, d * CM, 3, r * CM), mode), mat);
  m.position.set(x * CM, y * CM, z * CM); parent.add(m); return m;
}
const flat = (parent, w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * CM, h * CM, d * CM), mat); m.position.set(x * CM, y * CM, z * CM); parent.add(m); return m; };

// ---------- wymiary (cm) ----------
const W = 228, D = 134, ARM = 16, CH = 72, MAIN = 124, BACK = -D / 2, MD = 91, T = 20, SEAT = 46, LEGH = 10;
const FRONT = BACK + MD;        // przód części głównej po złożeniu (z = 24)
const PULL = D / 2 - FRONT;     // wysuw siedziska do linii szezlonga (43 cm)
// oś obrotu oparcia: tak, by po 90° leżało od tylnej krawędzi (z = −67) z wierzchem na 46 cm
const BY0 = 14, PIV_Y = (BY0 + SEAT) / 2, PIV_Z = SEAT - D / 2 - PIV_Y; // y 30, z −51

// ---------- kolizje: bryły w układzie mebla, lustrzane dla szezlonga z prawej ----------
function collide(l) {
  const s = (l?.side || 'L') === 'P' ? -1 : 1; // s = +1: szezlong po lewej (−x)
  const bx = (x0, x1) => ({ x: s * (x0 + x1) / 2, w: x1 - x0 });
  const zb = (z0, z1) => ({ z: (z0 + z1) / 2, d: z1 - z0 });
  return [
    { ...bx(-26, W / 2), ...zb(BACK, FRONT), y0: 0, y1: 86 },                // część główna z podłokietnikiem
    { ...bx(-W / 2, -26), ...zb(BACK, -22), y0: 0, y1: 86 },                  // rama i poduszka szezlonga, podłokietnik
    { ...bx(-W / 2, -W / 2 + ARM), ...zb(-22, FRONT), y0: 0, y1: 60 },        // przód podłokietnika szezlonga
    { ...bx(-W / 2 + ARM, -26), ...zb(-22, D / 2), y0: 0, y1: SEAT },          // siedzisko szezlonga
  ];
}

export default {
  id: 'jaringsholm',
  name: 'Sofa IKEA JÄRINGSHOLM',
  dims: { w: W, d: D, h: 86 },
  collide,
  actions: [
    { key: 'lozko', label: 'Funkcja spania', on: 'Rozłóż', off: 'Złóż' },
    { key: 'pojemnik', label: 'Pojemnik w szezlongu', on: 'Otwórz', off: 'Zamknij' },
  ],
  variants: [
    { key: 'side', label: 'Szezlong', def: 'L', opts: [['L', 'z lewej'], ['P', 'z prawej']] },
    { key: 'color', label: 'Kolor pokrycia', def: 'ciemnozielony', opts: SOFA_COLORS.map(c => [c.id, c.name]) },
  ],
  build({ side = 'L', color = 'ciemnozielony' } = {}) {
    const col = SOFA_COLORS.find(c => c.id === color) || SOFA_COLORS[0];
    const s = side === 'P' ? -1 : 1, X = x => s * x; // szezlong po stronie −x (dla 'L')
    const g = new THREE.Group();
    const fab = fabricMat(col);
    const under = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.95 });          // czarna włóknina od spodu
    const board = new THREE.MeshStandardMaterial({ color: 0xc9ab84, roughness: 0.9 });            // płyta pilśniowa w pojemniku
    const legMat = col.legs === 'wood'
      ? new THREE.MeshStandardMaterial({ color: 0xd9b88a, roughness: 0.7, envMapIntensity: 0.6 })
      : new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45, envMapIntensity: 0.7 });
    const leg = (parent, x, z, y0 = 0, h = LEGH + 2) => {
      const geo = col.legs === 'wood' ? new THREE.CylinderGeometry(2.3 * CM, 1.7 * CM, h * CM, 20) : new THREE.CylinderGeometry(2.5 * CM, 2.5 * CM, h * CM, 20);
      const m = new THREE.Mesh(geo, legMat); m.position.set(x * CM, (y0 + h / 2) * CM, z * CM); parent.add(m); return m;
    };
    const xc = (a, b) => X((a + b) / 2); // środek zakresu x (w układzie 'L') po odbiciu

    // --- podłokietniki ---
    const armZ = (BACK + FRONT) / 2;
    pad(g, ARM, 60 - LEGH, MD, xc(W / 2 - ARM, W / 2), (LEGH + 60) / 2, armZ, fab, 4, 'z');      // część główna
    pad(g, ARM, 60 - LEGH, MD, xc(-W / 2, -W / 2 + ARM), (LEGH + 60) / 2, armZ, fab, 4, 'z');    // przy szezlongu
    leg(g, X(W / 2 - ARM / 2), BACK + 7); leg(g, X(W / 2 - ARM / 2), FRONT - 7);

    // --- szezlong: rama oparcia, pojemnik, podnoszone siedzisko ---
    const c0 = -W / 2 + ARM, c1 = c0 + CH, cx = xc(c0, c1), cw = CH - 0.6;
    pad(g, cw, 77 - LEGH, T, cx, (LEGH + 77) / 2, BACK + T / 2, fab, 3);
    const bz0 = BACK + T, bz1 = D / 2, bd = bz1 - bz0, bzc = (bz0 + bz1) / 2, BOXTOP = 32;
    // ścianki pojemnika (tapicerowane z zewnątrz), dno i wyłożenie z płyty
    pad(g, cw, BOXTOP - LEGH, 2.5, cx, (LEGH + BOXTOP) / 2, bz1 - 1.25, fab, 1);
    pad(g, cw, BOXTOP - LEGH, 2.5, cx, (LEGH + BOXTOP) / 2, bz0 + 1.25, fab, 1);
    pad(g, 2.5, BOXTOP - LEGH, bd, X(c0 + 1.25), (LEGH + BOXTOP) / 2, bzc, fab, 1);
    pad(g, 2.5, BOXTOP - LEGH, bd, X(c1 - 1.25), (LEGH + BOXTOP) / 2, bzc, fab, 1);
    flat(g, cw - 5, 0.6, bd - 5, cx, LEGH + 3, bzc, board);
    flat(g, cw - 5.2, BOXTOP - LEGH - 4, 0.3, cx, (LEGH + 3 + BOXTOP) / 2, bz1 - 2.7, board);
    flat(g, cw - 5.2, BOXTOP - LEGH - 4, 0.3, cx, (LEGH + 3 + BOXTOP) / 2, bz0 + 2.7, board);
    for (const e of [c0 + 2.65, c1 - 2.65]) flat(g, 0.3, BOXTOP - LEGH - 4, bd - 5.2, X(e), (LEGH + 3 + BOXTOP) / 2, bzc, board);
    for (const lx of [c0 + 6, c1 - 6]) for (const lz of [BACK + 7, D / 2 - 7]) leg(g, X(lx), lz);
    // siedzisko szezlonga = klapa: zawias na górnej tylnej krawędzi, zbudowana wzdłuż +y (jak klapa laptopa)
    const lidT = SEAT - BOXTOP;
    const lid = joint(g, cx, SEAT, bz0, { key: 'pojemnik', axis: 'x', max: 62, def: 0 });
    pad(lid, cw, bd - 0.4, lidT, 0, (bd - 0.4) / 2, lidT / 2, fab, 4.5, 'lid');
    flat(lid, cw - 4, bd - 4, 0.4, 0, bd / 2, lidT + 0.1, under); // spód klapy
    // siłownik gazowy po wewnętrznej stronie (widać po otwarciu)
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * CM, 0.9 * CM, 30 * CM, 10), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.6 }));
    strut.position.set(0, 18 * CM, (lidT + 1.2) * CM); lid.add(strut);

    // --- część główna: tylna listwa z nogami, oparcie na osi, wysuwane siedzisko ---
    const m0 = c1, m1 = W / 2 - ARM, mx = xc(m0, m1), mw = MAIN - 0.6;
    flat(g, mw - 4, 4, 14, mx, LEGH + 2, BACK + 8, under);
    leg(g, X(m0 + 8), BACK + 7); leg(g, X(m1 - 8), BACK + 7);
    const back = new THREE.Group(); back.position.set(mx * CM, PIV_Y * CM, PIV_Z * CM); g.add(back);
    pad(back, mw, 77 - BY0, T, 0, (BY0 + 77) / 2 - PIV_Y, BACK + T / 2 - PIV_Z, fab, 3);
    const seat = joint(g, mx, 0, 0, { key: 'lozko', slide: true, max: 100, def: 0 });
    const sd = FRONT - (BACK + T) - 0.4, sz = (FRONT + BACK + T + 0.4) / 2;
    pad(seat, mw, 31 - 12, sd, 0, (12 + 31) / 2, sz, fab, 2.5);       // skrzynia siedziska
    pad(seat, mw, SEAT - 30, sd, 0, (30 + SEAT) / 2, sz, fab, 5);      // materac/siedzisko
    flat(seat, mw - 6, 0.4, sd - 6, 0, 11.9, sz, under);
    leg(seat, X(m0 + 8) - mx, FRONT - 9); leg(seat, X(m1 - 8) - mx, FRONT - 9);

    // --- poduszki oparcia: 3 × 65 cm, oparte o ramę, lekko odchylone ---
    const cushW = (CH + MAIN) / 3, cushions = [];
    for (let i = 0; i < 3; i++) {
      const x = c0 + cushW * (i + 0.5), cg = new THREE.Group();
      cg.position.set(X(x) * CM, 66 * CM, (BACK + T + 12) * CM); cg.rotation.x = -0.17; g.add(cg);
      pad(cg, cushW - 1.2, 40, 18, 0, 0, 0, fab, 7);
      cushions.push(cg);
    }
    const chaiseCush = cushions[0], mainCush = cushions.slice(1);

    // rozkładanie: 0–50 wysuw siedziska (43 cm), 50–100 oparcie kładzie się do przodu; przeciąganie ~ cm wysuwu
    const hs = seat.userData.hinge;
    hs.k = 100 / (2 * PULL);
    hs.drive = v => {
      seat.position.z = Math.min(v, 50) / 50 * PULL * CM;
      back.rotation.x = Math.max(0, Math.min(1, (v - 50) / 50)) * Math.PI / 2;
      for (const c of mainCush) c.visible = v <= 0;
    };
    back.userData.hinge = hs; hs.obj = seat; // chwycenie oparcia też rozkłada (ten sam przegub)
    // klapa szezlonga: poduszka nad szezlongiem zdejmowana przy otwieraniu
    const hl = lid.userData.hinge;
    hl.drive = v => { lid.rotation.x = (90 - v) * Math.PI / 180; chaiseCush.visible = v <= 0; };

    return shadows(g);
  },
};
