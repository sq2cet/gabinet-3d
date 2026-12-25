// Wspólne narzędzia do budowy mebli.
// Kontrakt modułu mebla (obiekt eksportowany z modułu i dopisany do CATALOG w index.js):
//   id, name, dims: { w, d, h } (cm) — wymiary gabarytowe (do panelu, trzymania w pokoju i domyślnej kolizji)
//   build(params) -> THREE.Group — początek układu: środek podstawy na podłodze, front w stronę +z, metry
// Pola opcjonalne:
//   collide — bryły kolizji [{ x, z, w, d, y0, y1 }] w cm (układ mebla) albo funkcja (layout) => takie bryły
//   variants — [{ key, label, def, opts: [[id, nazwa], …] }]: warianty wybierane w panelu, trafiają do build(params)
//   actions — [{ key, label, on, off }]: przyciski otwórz/zamknij dla przegubu o danym kluczu
//   wall: true — wisi na ścianie (elev = wysokość dołu); ceiling: true — wisi pod sufitem (build({ drop }))
//   surface — wysokość blatu (cm), na którym stoją meble-dzieci (parent w LAYOUT); domyślnie dims.h
// Materiały i tekstury współdzielone między przebudowami oznacz keep() — disposeTree ich nie zwolni.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blackOak, keep } from '../textures.js';

export const CM = 0.01;
const TILE = 0.5; // m na jeden kafel tekstury drewna

let M = null;
export function mats() {
  if (M) return M;
  const oak = blackOak();
  M = {
    wood: new THREE.MeshStandardMaterial({ map: oak.map, bumpMap: oak.bump, bumpScale: 1.0, roughnessMap: oak.rough, roughness: 1, metalness: 0, envMapIntensity: 0.55 }), // matowe
    worn: new THREE.MeshStandardMaterial({ map: oak.map, bumpMap: oak.bump, bumpScale: 1.0, roughnessMap: oak.rough, roughness: 1, color: 0xe0b48a, envMapIntensity: 0.55 }),
    inner: new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.8 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 0.78, envMapIntensity: 0.55 }), // przetarta krawędź blatu
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.32, metalness: 1 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 0.4, metalness: 1 }),
    keyhole: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

// Skaluje UV prostopadłościanu tak, by tekstura miała stałą skalę w metrach (grupy: +x,-x,+y,-y,+z,-z)
export function fitUV(geo, w, h, d, along = 'v') {
  const uv = geo.attributes.uv, idx = geo.index;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  geo.groups.forEach((g, gi) => {
    const [su, sv] = dims[gi] || [1, 1];
    const seen = new Set();
    for (let i = g.start; i < g.start + g.count; i++) {
      const v = idx ? idx.getX(i) : i; if (seen.has(v)) continue; seen.add(v);
      let u = uv.getX(v) * su / TILE, vv = uv.getY(v) * sv / TILE;
      if (along === 'u') [u, vv] = [vv, u];
      uv.setXY(v, u + gi * 0.37, vv + gi * 0.21);
    }
  });
  uv.needsUpdate = true;
  return geo;
}

export function scaleUV(geo, s) {
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  uv.needsUpdate = true; return geo;
}

// Prostopadłościan podany w cm: rozmiar w×h×d, środek (x,y,z); r = promień zaokrąglenia krawędzi
export function box(parent, w, h, d, x, y, z, mat, { r = 0, along = 'v', seg = 3 } = {}) {
  const rr = Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01);
  const geo = rr > 0 ? new RoundedBoxGeometry(w * CM, h * CM, d * CM, seg, rr * CM) : new THREE.BoxGeometry(w * CM, h * CM, d * CM);
  fitUV(geo, w * CM, h * CM, d * CM, along);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x * CM, y * CM, z * CM);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Wałek (np. listwa półokrągła) wzdłuż osi
export function rod(parent, len, r, x, y, z, axis, mat, seg = 16) {
  const geo = new THREE.CylinderGeometry(r * CM, r * CM, len * CM, seg);
  const m = new THREE.Mesh(geo, mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x * CM, y * CM, z * CM);
  m.castShadow = true; parent.add(m); return m;
}

// Rama z profilowanej listwy wokół prostokąta (cm): środek (x,y), szer. w, wys. h, listwa b, grubość t, z czoła z
export function frame(parent, x, y, w, h, b, t, z, mat, r = 0.8) {
  box(parent, b, h, t, x - w / 2 + b / 2, y, z, mat, { r });
  box(parent, b, h, t, x + w / 2 - b / 2, y, z, mat, { r });
  box(parent, w - 2 * b + 0.2, b, t, x, y + h / 2 - b / 2, z, mat, { r, along: 'u' });
  box(parent, w - 2 * b + 0.2, b, t, x, y - h / 2 + b / 2, z, mat, { r, along: 'u' });
}

// Uchwyt łukowy (pałąk) — pionowy lub poziomy; czoło drzwiczek na z
export function bailPull(parent, x, y, z, len, vertical, mat) {
  const g = new THREE.Group();
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -len / 2 * CM, 0.6 * CM), new THREE.Vector3(0, 0, 2.6 * CM), new THREE.Vector3(0, len / 2 * CM, 0.6 * CM));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.38 * CM, 8), mat);
  tube.castShadow = true; g.add(tube);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * CM, 0.7 * CM, 0.8 * CM, 12), mat);
    post.rotation.x = Math.PI / 2; post.position.set(0, s * len / 2 * CM, 0.4 * CM); g.add(post);
  }
  if (!vertical) g.rotation.z = Math.PI / 2;
  g.position.set(x * CM, y * CM, z * CM);
  parent.add(g); return g;
}

// Uchwyt art déco (szuflada środkowa): pałąk z owalną rozetą pośrodku i żłobkowanymi końcami, poziomy
export function decoPull(parent, x, y, z, len, mat) {
  const g = new THREE.Group(), L = len / 2;
  // pałąk: łuk w płaszczyźnie poziomej, odsunięty od czoła, lekko opadający
  const curve = new THREE.CatmullRomCurve3([[-L, 0.3, 0.9], [-L * 0.55, -0.4, 2.3], [0, -0.7, 2.6], [L * 0.55, -0.4, 2.3], [L, 0.3, 0.9]].map(([a, b, c]) => new THREE.Vector3(a * CM, b * CM, c * CM)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.42 * CM, 10), mat));
  // żłobkowane końce: cztery żeberka zbiegające się do czoła
  for (const s of [-1, 1]) {
    for (let k = -1.5; k <= 1.5; k++) {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * (L + 0.4) * CM, (0.6 + k * 0.28) * CM, 0.15 * CM), new THREE.Vector3(s * (L + 0.1) * CM, (0.45 + k * 0.2) * CM, 0.9 * CM), new THREE.Vector3(s * (L - 1.1) * CM, (0.2 + k * 0.12) * CM, 1.6 * CM));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.2 * CM, 6), mat));
    }
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.75 * CM, 12, 8), mat);
    foot.scale.set(1, 1.5, 0.5); foot.position.set(s * (L + 0.3) * CM, 0.6 * CM, 0.25 * CM); g.add(foot);
  }
  // owalna rozeta z perełkowym wzorem
  const boss = new THREE.Mesh(new THREE.SphereGeometry(1 * CM, 20, 12), mat);
  boss.scale.set(1.25, 1.55, 0.55); boss.position.set(0, -0.7 * CM, 2.75 * CM); g.add(boss);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1 * CM, 0.12 * CM, 6, 28), mat);
  rim.scale.set(1.25, 1.55, 1); rim.position.set(0, -0.7 * CM, 2.85 * CM); g.add(rim);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x * CM, y * CM, z * CM);
  parent.add(g); return g;
}

// Szyld w kształcie tarczy (łezka do góry) z dziurką — szuflada środkowa
export function shieldEscutcheon(parent, x, y, z, mat, holeMat) {
  const sh = new THREE.Shape(), s = CM;
  sh.moveTo(0, 2.3 * s); sh.quadraticCurveTo(1.4 * s, 1.4 * s, 1.15 * s, -0.4 * s); sh.quadraticCurveTo(0.9 * s, -1.6 * s, 0, -1.8 * s);
  sh.quadraticCurveTo(-0.9 * s, -1.6 * s, -1.15 * s, -0.4 * s); sh.quadraticCurveTo(-1.4 * s, 1.4 * s, 0, 2.3 * s);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.12 * s, bevelEnabled: true, bevelThickness: 0.08 * s, bevelSize: 0.12 * s, bevelSegments: 2 });
  const p = new THREE.Mesh(geo, mat); p.position.set(x * s, y * s, z * s); parent.add(p);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75 * s, 0.1 * s, 6, 24), mat);
  ring.scale.y = 1.3; ring.position.set(x * s, (y + 0.1) * s, (z + 0.3) * s); parent.add(ring);
  escutcheon(parent, x, y + 0.2, z + 0.1, mat, holeMat);
}

// Szyld z dziurką od klucza
export function escutcheon(parent, x, y, z, mat, holeMat) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * CM, 0.9 * CM, 0.25 * CM, 20), mat);
  p.rotation.x = Math.PI / 2; p.scale.set(0.75, 1, 1.35); p.position.set(x * CM, y * CM, (z + 0.12) * CM); parent.add(p);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.22 * CM, 0.9 * CM, 0.1 * CM), holeMat);
  h.position.set(x * CM, (y - 0.1) * CM, (z + 0.26) * CM); parent.add(h);
  const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * CM, 0.22 * CM, 0.1 * CM, 10), holeMat);
  hc.rotation.x = Math.PI / 2; hc.position.set(x * CM, (y + 0.35) * CM, (z + 0.26) * CM); parent.add(hc);
}

// Element ruchomy mebla — grupa z danymi dla przeciągania myszą.
// Zawias pionowy: { key, dir: +1 gdy skrzydło biegnie od zawiasu w +x, s: +1 gdy otwiera się w +z, max (°) }
// Zawias poziomy (klapa): { key, axis: 'x', def, max } — element zbudowany wzdłuż +y od osi, v = kąt od poziomu;
//   wallsOnly: true — sprawdzany tylko względem ścian (mała klapa laptopa nad blatem)
// Prowadnica (szuflada): { key, slide: true, max (cm) } — wysuwa się w +z; slide: 'x' — w bok (szyby), dir = zwrot
// Ruch złożony: drive(v) — własna funkcja ustawiająca elementy (np. sofa: wysuw + obrót oparcia), k — skala
//   przeciągania (jednostki v na cm); obj — przegub główny, gdy ten sam przegub ma kilka uchwytów
export function joint(parent, x, y, z, h) {
  const g = new THREE.Group(); g.position.set(x * CM, y * CM, z * CM);
  g.userData.hinge = { kind: 'furn', axis: 'y', dir: 1, s: 1, max: 105, def: 0, ...h, z0: z * CM, x0: x * CM };
  parent.add(g); return g;
}

// Dwie przesuwne szyby (prowadnice w dwóch torach), lekko zachodzące na siebie pośrodku.
// Tylna jedzie w prawo, przednia w lewo — { slide: 'x', dir, max (cm) }. xL/xR — wewnętrzne lica boków, z — tor przedni.
const glassEdge = keep(new THREE.MeshStandardMaterial({ color: 0x7fa39a, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }));
const glassGrip = keep(new THREE.MeshStandardMaterial({ color: 0xe8eceb, roughness: 0.7, transparent: true, opacity: 0.32, depthWrite: false })); // matowany frez
const slideGlass = keep(new THREE.MeshPhysicalMaterial({ color: 0xf2f7f5, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false })); // przejrzyste, z lekkim odbiciem
export function slidingGlass(parent, xL, xR, y0, y1, z, m, { ov = 4, t = 0.4, gap = 1.3, keys = ['szyba-lewa', 'szyba-prawa'] } = {}) {
  const span = xR - xL - 0.4, pw = (span + ov) / 2, ph = y1 - y0, cy = (y0 + y1) / 2, max = Math.floor(span - pw);
  for (const s of [-1, 1]) {
    const cx = s < 0 ? xL + 0.2 + pw / 2 : xR - 0.2 - pw / 2;
    const j = joint(parent, cx, cy, s < 0 ? z - gap : z, { key: keys[s < 0 ? 0 : 1], slide: 'x', dir: -s, max });
    const pane = new THREE.Mesh(new THREE.BoxGeometry(pw * CM, ph * CM, t * CM), slideGlass);
    pane.renderOrder = 1; j.add(pane);
    // szlifowane krawędzie (zielonkawe w przekroju)
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.12 * CM, ph * CM, t * CM), glassEdge); e.position.x = sx * (pw / 2 - 0.06) * CM; j.add(e); }
    for (const sy of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(pw * CM, 0.12 * CM, t * CM), glassEdge); e.position.y = sy * (ph / 2 - 0.06) * CM; j.add(e); }
    // wyfrezowane wcięcie na palec 5 × 1 cm (bez uchwytu) — matowy rowek przy zewnętrznej krawędzi
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.5 * CM, 4 * CM, 6, 16), glassGrip);
    grip.scale.z = 0.35; // płytkie: ok. 0,35 cm w głąb szyby
    grip.position.set(s * (pw / 2 - 3.5) * CM, 0, (t / 2) * CM); j.add(grip);
  }
}

export function shadows(group) {
  group.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}
