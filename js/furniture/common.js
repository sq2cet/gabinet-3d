// Shared helpers for building furniture.
// Furniture module contract (object exported by the module and added to CATALOG in index.js):
//   id, name, dims: { w, d, h } (cm) — overall size (for the panel, keeping it inside the room and default collision)
//   build(params) -> THREE.Group — origin: centre of the base on the floor, front facing +z, metres
// Optional fields:
//   collide — collision boxes [{ x, z, w, d, y0, y1 }] in cm (furniture frame) or a function (layout) => such boxes
//   variants — [{ key, label, def, opts: [[id, name], …] }]: variants chosen in the panel, passed to build(params)
//   actions — [{ key, label, on, off }]: open/close buttons for the joint with the given key
//   wall: true — wall-mounted (elev = height of the bottom); ceiling: true — hangs from the ceiling (build({ drop }))
//   surface — height (cm) of the top that child items stand on (parent in LAYOUT); defaults to dims.h
// Mark materials and textures shared across rebuilds with keep() — disposeTree will not dispose them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blackOak, keep } from '../textures.js';

export const CM = 0.01;
const TILE = 0.5; // metres per wood texture tile

let M = null;
export function mats() {
  if (M) return M;
  const oak = blackOak();
  M = {
    wood: new THREE.MeshStandardMaterial({ map: oak.map, bumpMap: oak.bump, bumpScale: 1.0, roughnessMap: oak.rough, roughness: 1, metalness: 0, envMapIntensity: 0.55 }), // matte
    worn: new THREE.MeshStandardMaterial({ map: oak.map, bumpMap: oak.bump, bumpScale: 1.0, roughnessMap: oak.rough, roughness: 1, color: 0xe0b48a, envMapIntensity: 0.55 }),
    inner: new THREE.MeshStandardMaterial({ color: 0x14110e, roughness: 0.8 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 0.78, envMapIntensity: 0.55 }), // distressed edge of the top
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a14a, roughness: 0.32, metalness: 1 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 0.4, metalness: 1 }),
    keyhole: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }),
  };
  for (const m of Object.values(M)) keep(m);
  return M;
}

// Scales a box's UVs so the texture has a constant scale in metres (groups: +x,-x,+y,-y,+z,-z)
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

// Box given in cm: size w×h×d, centre (x,y,z); r = edge rounding radius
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

// Rod (e.g. a half-round moulding) along an axis
export function rod(parent, len, r, x, y, z, axis, mat, seg = 16) {
  const geo = new THREE.CylinderGeometry(r * CM, r * CM, len * CM, seg);
  const m = new THREE.Mesh(geo, mat);
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x * CM, y * CM, z * CM);
  m.castShadow = true; parent.add(m); return m;
}

// Moulded frame around a rectangle (cm): centre (x,y), width w, height h, moulding b, thickness t, front face at z
export function frame(parent, x, y, w, h, b, t, z, mat, r = 0.8) {
  box(parent, b, h, t, x - w / 2 + b / 2, y, z, mat, { r });
  box(parent, b, h, t, x + w / 2 - b / 2, y, z, mat, { r });
  box(parent, w - 2 * b + 0.2, b, t, x, y + h / 2 - b / 2, z, mat, { r, along: 'u' });
  box(parent, w - 2 * b + 0.2, b, t, x, y - h / 2 + b / 2, z, mat, { r, along: 'u' });
}

// Bail pull (arched handle) — vertical or horizontal; door front face at z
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

// Art deco pull (centre drawer): bail with an oval rosette in the middle and fluted ends, horizontal
export function decoPull(parent, x, y, z, len, mat) {
  const g = new THREE.Group(), L = len / 2;
  // bail: arc in the horizontal plane, offset from the front, sloping slightly down
  const curve = new THREE.CatmullRomCurve3([[-L, 0.3, 0.9], [-L * 0.55, -0.4, 2.3], [0, -0.7, 2.6], [L * 0.55, -0.4, 2.3], [L, 0.3, 0.9]].map(([a, b, c]) => new THREE.Vector3(a * CM, b * CM, c * CM)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.42 * CM, 10), mat));
  // fluted ends: four ribs converging towards the front
  for (const s of [-1, 1]) {
    for (let k = -1.5; k <= 1.5; k++) {
      const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * (L + 0.4) * CM, (0.6 + k * 0.28) * CM, 0.15 * CM), new THREE.Vector3(s * (L + 0.1) * CM, (0.45 + k * 0.2) * CM, 0.9 * CM), new THREE.Vector3(s * (L - 1.1) * CM, (0.2 + k * 0.12) * CM, 1.6 * CM));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.2 * CM, 6), mat));
    }
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.75 * CM, 12, 8), mat);
    foot.scale.set(1, 1.5, 0.5); foot.position.set(s * (L + 0.3) * CM, 0.6 * CM, 0.25 * CM); g.add(foot);
  }
  // oval rosette with a beaded pattern
  const boss = new THREE.Mesh(new THREE.SphereGeometry(1 * CM, 20, 12), mat);
  boss.scale.set(1.25, 1.55, 0.55); boss.position.set(0, -0.7 * CM, 2.75 * CM); g.add(boss);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1 * CM, 0.12 * CM, 6, 28), mat);
  rim.scale.set(1.25, 1.55, 1); rim.position.set(0, -0.7 * CM, 2.85 * CM); g.add(rim);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x * CM, y * CM, z * CM);
  parent.add(g); return g;
}

// Shield-shaped escutcheon (teardrop pointing up) with a keyhole — centre drawer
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

// Keyhole escutcheon
export function escutcheon(parent, x, y, z, mat, holeMat) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.9 * CM, 0.9 * CM, 0.25 * CM, 20), mat);
  p.rotation.x = Math.PI / 2; p.scale.set(0.75, 1, 1.35); p.position.set(x * CM, y * CM, (z + 0.12) * CM); parent.add(p);
  const h = new THREE.Mesh(new THREE.BoxGeometry(0.22 * CM, 0.9 * CM, 0.1 * CM), holeMat);
  h.position.set(x * CM, (y - 0.1) * CM, (z + 0.26) * CM); parent.add(h);
  const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * CM, 0.22 * CM, 0.1 * CM, 10), holeMat);
  hc.rotation.x = Math.PI / 2; hc.position.set(x * CM, (y + 0.35) * CM, (z + 0.26) * CM); parent.add(hc);
}

// Movable furniture part — a group carrying data for mouse dragging.
// Vertical hinge: { key, dir: +1 if the leaf runs from the hinge towards +x, s: +1 if it opens towards +z, max (°) }
// Horizontal hinge (flap): { key, axis: 'x', def, max } — part built along +y from the axis, v = angle from horizontal;
//   wallsOnly: true — checked against walls only (small laptop lid above the desktop)
// Slide (drawer): { key, slide: true, max (cm) } — moves out along +z; slide: 'x' — sideways (glass panes), dir = direction
// Compound motion: drive(v) — custom function positioning the parts (e.g. sofa: slide-out + backrest rotation), k — drag
//   scale (units of v per cm); obj — main joint, when one joint has several grab handles
export function joint(parent, x, y, z, h) {
  const g = new THREE.Group(); g.position.set(x * CM, y * CM, z * CM);
  g.userData.hinge = { kind: 'furn', axis: 'y', dir: 1, s: 1, max: 105, def: 0, ...h, z0: z * CM, x0: x * CM };
  parent.add(g); return g;
}

// Two sliding glass panes (runners in two tracks), slightly overlapping in the middle.
// The back one slides right, the front one left — { slide: 'x', dir, max (cm) }. xL/xR — inner faces of the sides, z — front track.
const glassEdge = keep(new THREE.MeshStandardMaterial({ color: 0x7fa39a, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }));
const glassGrip = keep(new THREE.MeshStandardMaterial({ color: 0xe8eceb, roughness: 0.7, transparent: true, opacity: 0.32, depthWrite: false })); // frosted routed groove
const slideGlass = keep(new THREE.MeshPhysicalMaterial({ color: 0xf2f7f5, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.07, envMapIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false })); // clear, with a slight reflection
export function slidingGlass(parent, xL, xR, y0, y1, z, m, { ov = 4, t = 0.4, gap = 1.3, keys = ['szyba-lewa', 'szyba-prawa'] } = {}) {
  const span = xR - xL - 0.4, pw = (span + ov) / 2, ph = y1 - y0, cy = (y0 + y1) / 2, max = Math.floor(span - pw);
  for (const s of [-1, 1]) {
    const cx = s < 0 ? xL + 0.2 + pw / 2 : xR - 0.2 - pw / 2;
    const j = joint(parent, cx, cy, s < 0 ? z - gap : z, { key: keys[s < 0 ? 0 : 1], slide: 'x', dir: -s, max });
    const pane = new THREE.Mesh(new THREE.BoxGeometry(pw * CM, ph * CM, t * CM), slideGlass);
    pane.renderOrder = 1; j.add(pane);
    // ground edges (greenish in cross-section)
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.12 * CM, ph * CM, t * CM), glassEdge); e.position.x = sx * (pw / 2 - 0.06) * CM; j.add(e); }
    for (const sy of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(pw * CM, 0.12 * CM, t * CM), glassEdge); e.position.y = sy * (ph / 2 - 0.06) * CM; j.add(e); }
    // routed 5 × 1 cm finger notch (no handle) — matte groove near the outer edge
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.5 * CM, 4 * CM, 6, 16), glassGrip);
    grip.scale.z = 0.35; // shallow: about 0.35 cm into the glass
    grip.position.set(s * (pw / 2 - 3.5) * CM, 0, (t / 2) * CM); j.add(grip);
  }
}

export function shadows(group) {
  group.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
  return group;
}
