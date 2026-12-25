// Gabinet 3D — app: scene, state (localStorage), settings panel, furniture (collisions, dragging, joints),
// lighting (sun by date and time, chandelier, screens) and camera views.
// Units: state and config in cm, scene in meters (CM = 0.01). Floor plan: x → scene x, y → scene z; window wall = north.
// Sections: state · scene · furniture · collisions · furniture joints · room · lighting · views · selection ·
//           pointer (mouse) · keyboard · panel · render loop.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOM, LAYOUT } from './config.js';
import { Room, DOOR_STYLES, DOOR_COLORS, HANDLE_COLORS, FRAME_COLORS, SILL_COLORS } from './room.js';
import { FLOORS, floorThumb, setAniso, disposeTree } from './textures.js';
import { CATALOG } from './furniture/index.js';
import { Outside, TERRACES } from './outside.js';

{
const CM = 0.01, DEG = Math.PI / 180;
const KEY = 'gabinet3d-v1';
const $ = id => document.getElementById(id);

// ---------- state ----------
const WALL_COLORS = [
  ['Biel ciepła', '#f1eee8'], ['Szary jasny', '#e3e2df'], ['Greige', '#dcd5ca'], ['Kaszmir', '#e1d4c2'],
  ['Szałwia', '#d3d9c5'], ['Oliwka jasna', '#d6d8be'], ['Butelkowa zieleń jasna', '#c2d9ce'], ['Granat jasny', '#c6d4e9'],
  ['Szaroniebieski jasny', '#c8d8e6'], ['Terakota jasna', '#ecd0c3'], ['Ochra jasna', '#e6d3b5'], ['Grafit jasny', '#d0d3d6'],
  ['Czekolada jasna', '#e2cec3'], ['Bordo jasne', '#e9cdcd'],
];
// old (dark) palette → light equivalents, so a saved state does not bring back dark walls
const OLD_WALL = { '#d6cfc4': '#dcd5ca', '#cbbba6': '#e1d4c2', '#b5bca6': '#d3d9c5', '#7d7f5e': '#d6d8be', '#2f4a3e': '#c2d9ce', '#26344a': '#c6d4e9', '#8a99a6': '#c8d8e6', '#b8664a': '#ecd0c3', '#c99a4b': '#e6d3b5', '#3f4144': '#d0d3d6', '#4a3a31': '#e2cec3', '#5e2a2e': '#e9cdcd' };
// Site location (for the sun): central Poland, rounded coordinates
const SITE = { lat: 52.0, lon: 18.5 };
// n — day of year; tz — time zone (CET +1 / CEST +2)
const SUN_DATES = [{ id: 'mar', name: '20 marca', n: 79, tz: 1 }, { id: 'jun', name: '21 czerwca', n: 172, tz: 2 }, { id: 'sep', name: '22 września', n: 265, tz: 2 }, { id: 'dec', name: '21 grudnia', n: 355, tz: 1 }];
const DEF = {
  walls: ROOM.walls.map(() => '#f1eee8'),
  floor: FLOORS[0].id,
  floorDir: 'okno',
  terrace: 'amber',
  skirting: { color: '#f2f1ee', h: 8 },
  door: { style: 'vector-b', color: '#f3f1ec', handle: 'Czarna', hinge: ROOM.openings.find(o => o.type === 'door')?.hinge || 'start', swing: 'in', open: 35 },
  window: { frame: '#f4f4f2', sill: '#f1f0ec', sashSide: ROOM.openings.find(o => o.type === 'window')?.sashSide || 'right', open: 0 },
  view: { cut: 'auto', ceiling: true, elec: true },
  // lighting: local time 0–24 (summer/winter time by date), day from SUN_DATES,
  // chandelier (off / 2 / 1 / 3 bulbs), bulb power %, screen brightness %
  light: { time: 13, date: 'jun', lamp: 'off', power: 80, monitor: 70, laptop: 70 },
  layout: {},
};
const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, add) {
  if (!add || typeof add !== 'object' || Array.isArray(base)) return add ?? base;
  const out = { ...base };
  for (const k of Object.keys(add)) out[k] = (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) ? merge(base[k], add[k]) : add[k];
  return out;
}
// Validate state loaded from localStorage: unknown values → defaults (state also ends up in innerHTML and the scene).
const HEX = /^#[0-9a-f]{6}$/i;
const numOr = (v, d, lo = -Infinity, hi = Infinity) => (typeof v === 'number' && Number.isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
function fix(s) {
  // walls: one color per wall; old dark palette → light equivalents
  const w = Array.isArray(s.walls) ? s.walls : [];
  s.walls = DEF.walls.map((d, i) => { const c = String(w[i] ?? d).toLowerCase(); return OLD_WALL[c] || (HEX.test(c) ? c : d); });
  if (!FLOORS.some(f => f.id === s.floor)) s.floor = DEF.floor;
  if (!['okno', 'sciana'].includes(s.floorDir)) s.floorDir = DEF.floorDir;
  if (!TERRACES.some(t => t.id === s.terrace)) s.terrace = DEF.terrace;
  if (!(HEX.test(s.skirting.color) || s.skirting.color === 'wall')) s.skirting.color = DEF.skirting.color;
  s.skirting.h = numOr(s.skirting.h, DEF.skirting.h, 0, 20);
  if (!HEX.test(s.door.color)) s.door.color = DEF.door.color;
  s.door.open = numOr(s.door.open, DEF.door.open, 0, 90);
  if (!HEX.test(s.window.frame)) s.window.frame = DEF.window.frame;
  if (!(HEX.test(s.window.sill) || s.window.sill === 'none')) s.window.sill = DEF.window.sill;
  s.window.open = numOr(s.window.open, DEF.window.open, 0, 90);
  if (!SUN_DATES.some(d => d.id === s.light.date)) s.light.date = DEF.light.date;
  s.light.time = numOr(s.light.time, DEF.light.time, 0, 24);
  for (const k of ['power', 'monitor', 'laptop']) s.light[k] = numOr(s.light[k], DEF.light[k], 0, 100);
  delete s.light.day; delete s.view.lamp; // fields from older versions
  // furniture layout: known items only, numeric fields must be numbers, variants from the list
  if (!s.layout || typeof s.layout !== 'object' || Array.isArray(s.layout)) s.layout = {};
  for (const [id, L] of Object.entries(s.layout)) {
    const base = LAYOUT.find(l => l.id === id);
    if (!base || !L || typeof L !== 'object') { delete s.layout[id]; continue; }
    for (const k of ['x', 'y', 'z', 'rot', 'elev', 'drop']) if (k in L && !(typeof L[k] === 'number' && Number.isFinite(L[k]))) delete L[k];
    if (L.joints && typeof L.joints === 'object') { for (const [k, v] of Object.entries(L.joints)) if (!(typeof v === 'number' && Number.isFinite(v))) delete L.joints[k]; }
    else delete L.joints;
    for (const v of CATALOG[base.type]?.variants || []) if (L[v.key] != null && !v.opts.some(o => o[0] === L[v.key])) delete L[v.key];
  }
  return s;
}
let state = clone(DEF);
try { const s = localStorage.getItem(KEY); if (s) state = fix(merge(clone(DEF), JSON.parse(s))); } catch (e) { /* storage unavailable */ }
let saveT = 0;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }, 250);
}
const lay = id => ({ ...LAYOUT.find(l => l.id === id), ...(state.layout[id] || {}) });

// ---------- scene ----------
const canvas = $('c'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; // soft penumbrae (blurred shadow map)
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;
setAniso(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, 1, 0.03, 450); // far plane: forest at 100–140 m and sky at 300 m outside the window
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.02; controls.minDistance = 0.25; controls.maxDistance = 16;

const room = new Room(ROOM, scene);
const C = room.center, S = room.size;
const H = ROOM.height;
const RB = { x0: Math.min(...ROOM.points.map(p => p[0])), x1: Math.max(...ROOM.points.map(p => p[0])), y0: Math.min(...ROOM.points.map(p => p[1])), y1: Math.max(...ROOM.points.map(p => p[1])) };

const sun = new THREE.DirectionalLight(0xfff1de, 2.4);
sun.position.copy(C).add(new THREE.Vector3(1.2, 3.0, -3.6)); // from outside, on the window side
sun.target.position.copy(C); scene.add(sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 14 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4; sun.shadow.blurSamples = 12; // soft penumbra (a larger VSM radius washes out the sun patch cast through the window)
const hemi = new THREE.HemisphereLight(0xf4f6fb, 0x8a7a66, 0.35); scene.add(hemi);
// lamp light bounced off the (invisible) ceiling and walls — diffuse, warm, from above
const bounce = new THREE.HemisphereLight(0xffe0b8, 0x5a4636, 0); scene.add(bounce);

// world beyond the openings: landscape outside the window, hallway behind the door
const winO = ROOM.openings.find(o => o.type === 'window'), doorO = ROOM.openings.find(o => o.type === 'door');
const outside = (() => {
  const w = room.walls[winO.wall], u = winO.offset + winO.width / 2;
  const win = { cx: (w.a[0] + w.d[0] * u) * CM, cz: (w.a[1] + w.d[1] * u) * CM, t: w.t * CM };
  let door = null;
  if (doorO) {
    const dw = room.walls[doorO.wall], du = doorO.offset + doorO.width / 2;
    door = { x: (dw.a[0] + dw.d[0] * du - dw.n[0] * dw.t) * CM, z: (dw.a[1] + dw.d[1] * du - dw.n[1] * dw.t) * CM, rot: Math.atan2(-dw.n[1], dw.n[0]), H: H * CM };
  }
  return new Outside(scene, { win, door, floorMat: room.floorMat });
})();
// hallway light — constant, medium; enters only through the door opening (shadows from wall and door leaf)
const hall = new THREE.SpotLight(0xffeedd, 0, 0, 0.95, 0.9, 2);
if (doorO) {
  const dw = room.walls[doorO.wall], du = doorO.offset + doorO.width / 2, px = dw.a[0] + dw.d[0] * du, py = dw.a[1] + dw.d[1] * du;
  hall.position.set((px - dw.n[0] * (dw.t + 70)) * CM, 2.35, (py - dw.n[1] * (dw.t + 70)) * CM);
  hall.target.position.set((px + dw.n[0] * 160) * CM, 0, (py + dw.n[1] * 160) * CM);
  hall.intensity = 16; hall.castShadow = true; hall.shadow.mapSize.set(512, 512);
  Object.assign(hall.shadow.camera, { near: 0.2, far: 9 }); hall.shadow.bias = -0.0005; hall.shadow.radius = 4; hall.shadow.blurSamples = 12;
  scene.add(hall, hall.target);
}

function sceneBg() { scene.background = new THREE.Color(getComputedStyle(stage).backgroundColor); }

// ---------- furniture ----------
const items = new Map(); // id -> { id, def, holder, model, tick }
const dropOf = (def, l) => l.drop ?? def.dims.h; // ceiling items: drop length (cm)
function buildModel(it) {
  if (it.model) { it.holder.remove(it.model); disposeTree(it.model); } // old model: dispose of its geometries and textures
  const l0 = lay(it.id), params = it.def.ceiling ? { drop: dropOf(it.def, l0) } : {};
  for (const v of it.def.variants || []) params[v.key] = l0[v.key] ?? v.def; // e.g. chaise side, upholstery color
  it.model = it.def.build(params);
  it.holder.add(it.model);
  it.tick = it.model.userData.tick || null;
  applyJoints(it);
  if (lightsReady) { applyDevices(); applyEnv(); } // rebuild after startup: reapply screens, lamps and reflections
}
// ---------- moving furniture parts (cabinet doors, drawers, lid) ----------
let lightsReady = false;
function jointVal(it, obj) { const h = obj.userData.hinge; return state.layout[it.id]?.joints?.[h.key] ?? h.def ?? 0; }
function setJoint(obj, v) {
  const h = obj.userData.hinge;
  if (h.drive) { h.drive(v); return; } // compound motion (e.g. unfolding the sofa)
  if (h.slide === 'x') obj.position.x = h.x0 + h.dir * v * CM;
  else if (h.slide) obj.position.z = h.z0 + v * CM;
  else if (h.axis === 'x') obj.rotation.x = (90 - v) * DEG;
  else obj.rotation.y = -h.s * h.dir * v * DEG;
}
function jointObj(it, key) { let r = null; it.model.traverse(o => { const h = o.userData.hinge; if (!r && h?.kind === 'furn' && h.key === key && (!h.obj || h.obj === o)) r = o; }); return r; }
function applyJoints(it) { it.model.traverse(o => { if (o.userData.hinge?.kind === 'furn') setJoint(o, jointVal(it, o)); }); }
function storeJoint(id, key, v) { const L = state.layout[id] = { ...(state.layout[id] || {}) }; L.joints = { ...(L.joints || {}), [key]: v }; }
function place(it) {
  const l = lay(it.id), h = it.holder;
  h.visible = !l.hidden;
  if (l.parent) {
    const p = items.get(l.parent);
    if (h.parent !== p.holder) p.holder.add(h);
    h.position.set((l.x || 0) * CM, (p.def.surface || p.def.dims.h) * CM, (l.z || 0) * CM);
  } else {
    if (h.parent !== scene) scene.add(h);
    h.position.set(l.x * CM, (it.def.ceiling ? H - dropOf(it.def, l) : (l.elev || 0)) * CM, l.y * CM);
  }
  h.rotation.y = (l.rot || 0) * DEG;
}
for (const l of LAYOUT) {
  const def = CATALOG[l.type]; if (!def) continue;
  const holder = new THREE.Group(); holder.userData.itemId = l.id;
  const it = { id: l.id, def, holder, model: null };
  items.set(l.id, it); buildModel(it);
}
for (const it of items.values()) place(it);

// ---------- collisions (cm, floor plan) ----------
// Furniture solids as oriented rectangles (OBB) plus a height range.
// A piece in the room also includes the solids of items standing on it (monitor on the desk), converted to room space.
// An item on a desktop (l.parent) — solids in the parent's desktop space.
function boxes(id, l, kids = true) {
  const def = items.get(id).def, a = (l.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a);
  const list = (typeof def.collide === 'function' ? def.collide(l) : def.collide) || [{ x: 0, z: 0, w: def.dims.w, d: def.dims.d, y0: 0, y1: def.dims.h }];
  const py = l.parent ? (l.z || 0) : l.y, e = def.ceiling ? H - dropOf(def, l) : (l.elev || 0);
  const out = list.map(b => ({ cx: (l.x || 0) + b.x * c + b.z * s, cy: py - b.x * s + b.z * c, hw: b.w / 2, hd: b.d / 2, a, y0: e + b.y0, y1: e + b.y1 }));
  if (kids && !l.parent) for (const o of items.values()) {
    const lo = lay(o.id); if (lo.parent === id && !lo.hidden) out.push(...toRoom(l, def, boxes(o.id, lo, false)));
  }
  return out;
}
// Convert solids from the parent piece's desktop space (pl — its placement) to room space
function toRoom(pl, pdef, list) {
  const a = (pl.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a), y = (pl.elev || 0) + (pdef.surface || pdef.dims.h);
  return list.map(b => ({ ...b, cx: pl.x + b.cx * c + b.cy * s, cy: pl.y - b.cx * s + b.cy * c, a: b.a + a, y0: b.y0 + y, y1: b.y1 + y }));
}
function obbHit(A, B) {
  const ax = [[Math.cos(A.a), -Math.sin(A.a)], [Math.sin(A.a), Math.cos(A.a)], [Math.cos(B.a), -Math.sin(B.a)], [Math.sin(B.a), Math.cos(B.a)]];
  const dx = B.cx - A.cx, dy = B.cy - A.cy;
  const rad = (O, [x, y]) => O.hw * Math.abs(Math.cos(O.a) * x - Math.sin(O.a) * y) + O.hd * Math.abs(Math.sin(O.a) * x + Math.cos(O.a) * y);
  return ax.every(L => Math.abs(dx * L[0] + dy * L[1]) < rad(A, L) + rad(B, L) - 0.4);
}
const vOver = (A, B) => A.y0 < B.y1 - 0.4 && B.y0 < A.y1 - 0.4;
const OBST = room.obstacles().map(o => ({ cx: (o.x0 + o.x1) / 2, cy: (o.y0 + o.y1) / 2, hw: (o.x1 - o.x0) / 2, hd: (o.y1 - o.y0) / 2, a: 0, y0: o.h0, y1: o.h1 }));
// point (cm; y — height) inside the solid of a floor-standing piece — acts as the door stop
const inBox = (B, p) => { const dx = p.x - B.cx, dy = p.z - B.cy, c = Math.cos(B.a), s = Math.sin(B.a);
  return p.y > B.y0 && p.y < B.y1 && Math.abs(dx * c - dy * s) < B.hw - 0.3 && Math.abs(dx * s + dy * c) < B.hd - 0.3; };
room.doorBlock = p => { for (const it of items.values()) { const l = lay(it.id); if (l.hidden || l.parent || it.def.wall || it.def.ceiling) continue; if (boxes(it.id, l).some(B => inBox(B, p))) return true; } return false; };
function fitDoor() { room.fitDoorStops(state); syncSliders(); }
// All obstacles (furniture ids or 'parapet') that piece `id` placed as `l` runs into.
// An item on a desktop is checked against its desktop neighbors and against room furniture (e.g. clock above the desk).
function hitIds(id, l) {
  const out = [], par = l.parent || null, mine = boxes(id, l);
  const any = (P, Q) => P.some(A => Q.some(B => vOver(A, B) && obbHit(A, B)));
  for (const o of items.values()) {
    const lo = lay(o.id);
    if (o.id !== id && !lo.hidden && (lo.parent || null) === par && any(mine, boxes(o.id, lo))) out.push(o.id);
  }
  if (par) {
    const wm = toRoom(lay(par), items.get(par).def, mine);
    for (const o of items.values()) {
      const lo = lay(o.id);
      if (o.id !== par && !lo.parent && !lo.hidden && any(wm, boxes(o.id, lo))) out.push(o.id);
    }
  } else if (any(mine, OBST)) out.push('parapet');
  return out;
}
const hitName = h => h === 'parapet' ? 'parapet' : items.get(h).def.name;
function collides(id, l) { const h = hitIds(id, l)[0]; return h == null ? null : hitName(h); }
// ---------- cabinet doors, drawers, lid vs. surroundings ----------
// Bounding box of a moving part in its own space (constant — contents never move relative to the hinge)
const _m4 = new THREE.Matrix4(), _b3 = new THREE.Box3();
function jointBox(o) {
  if (o.userData.lb) return o.userData.lb;
  o.updateWorldMatrix(true, true);
  const inv = o.matrixWorld.clone().invert(), b = new THREE.Box3();
  o.traverse(m => {
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.union(_b3.copy(m.geometry.boundingBox).applyMatrix4(_m4.multiplyMatrices(inv, m.matrixWorld)));
  });
  return (o.userData.lb = b);
}
// Whether the part in its current position hits a wall, the sill or another piece — returns the obstacle name
function jointBlocked(it, o) {
  const lb = jointBox(o); if (lb.isEmpty()) return null;
  o.updateWorldMatrix(true, false);
  const mw = o.matrixWorld, pts = [];
  for (const x of [lb.min.x, lb.max.x]) for (const y of [lb.min.y, lb.max.y]) for (const z of [lb.min.z, lb.max.z])
    pts.push(new THREE.Vector3(x, y, z).applyMatrix4(mw).divideScalar(CM));
  const tol = 0.3;
  if (pts.some(p => p.x < RB.x0 - tol || p.x > RB.x1 + tol || p.z < RB.y0 - tol || p.z > RB.y1 + tol)) return 'ściana';
  if (o.userData.hinge.wallsOnly) return null; // laptop lid: checking walls is enough
  // floor projection of the part as a rectangle aligned to its x axis — built from all 8 corners, so it also works
  // for tilted parts (sofa storage lid)
  const ex = new THREE.Vector3(1, 0, 0).transformDirection(mw), a = Math.atan2(-ex.z, ex.x), ca = Math.cos(a), sa = Math.sin(a);
  const us = pts.map(p => p.x * ca - p.z * sa), vs = pts.map(p => p.x * sa + p.z * ca), ys = pts.map(p => p.y);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  const A = { cx: um * ca + vm * sa, cy: -um * sa + vm * ca, hw: (u1 - u0) / 2, hd: (v1 - v0) / 2, a, y0: Math.min(...ys), y1: Math.max(...ys) };
  const par = lay(it.id).parent;
  for (const other of items.values()) {
    const lo = lay(other.id);
    if (other.id === it.id || other.id === par || lo.hidden || lo.parent) continue;
    for (const B of boxes(other.id, lo)) if (vOver(A, B) && obbHit(A, B)) return other.def.name;
  }
  if (!par) for (const B of OBST) if (vOver(A, B) && obbHit(A, B)) return 'parapet';
  return null;
}
// Opens from `from` to `to` step by step — stops just before the first obstacle. Closing is always allowed.
function limitJoint(it, o, from, to) {
  if (to <= from) { setJoint(o, to); return to; }
  let ok = from;
  for (let v = from + 1; v <= to; v++) { setJoint(o, v); if (jointBlocked(it, o)) break; ok = v; }
  setJoint(o, ok); return ok;
}
// After furniture moves: doors that now intersect something close until they are collision-free
function fitJoints() {
  let lid = false;
  for (const it of items.values()) {
    if (lay(it.id).hidden) continue;
    it.model.traverse(o => {
      const h = o.userData.hinge; if (h?.kind !== 'furn') return;
      if (h.obj && h.obj !== o) return; // helper handle of the same joint
      let v = jointVal(it, o); if (v <= 0 || !jointBlocked(it, o)) return;
      while (v > 0) { v = Math.max(0, v - 1); setJoint(o, v); if (!jointBlocked(it, o)) break; }
      storeJoint(it.id, h.key, v);
      if (it.model.userData.screen?.lid === o) lid = true;
    });
  }
  if (lid && lightsReady) applyDevices();
}
// Clamp to bounds: the room (walls) or the parent piece's desktop
function clampPos(id, l) {
  const def = items.get(id).def, a = (l.rot || 0) * DEG, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hx = (c * def.dims.w + s * def.dims.d) / 2, hy = (s * def.dims.w + c * def.dims.d) / 2;
  const cl = (v, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
  if (l.parent) {
    const p = items.get(l.parent).def.dims;
    l.x = cl(l.x || 0, -p.w / 2 + hx, p.w / 2 - hx); l.z = cl(l.z || 0, -p.d / 2 + hy, p.d / 2 - hy);
  } else {
    l.x = cl(l.x, RB.x0 + hx, RB.x1 - hx); l.y = cl(l.y, RB.y0 + hy, RB.y1 - hy);
    if (def.wall) l.elev = cl(l.elev || 0, 0, H - def.dims.h);
    if (def.ceiling) l.drop = Math.round(cl(dropOf(def, l), 45, 140));
  }
  for (const k of ['x', 'y', 'z', 'elev']) if (l[k] != null) l[k] = Math.round(l[k] * 10) / 10;
  return l;
}
let lastBlock = '';
function commit(id, l) {
  const cur = state.layout[id] = { ...(state.layout[id] || {}) }, it = items.get(id);
  const rebuild = it.def.ceiling && l.drop != null && l.drop !== dropOf(it.def, lay(id));
  for (const k of ['x', 'y', 'z', 'rot', 'elev', 'drop']) if (l[k] != null) cur[k] = l[k];
  if (rebuild) buildModel(it);
  place(it);
  fitJoints();
  fitDoor();
}
// Attempt a move/rotation; on collision, slide along the obstacle or stay put
function tryMove(id, patch) {
  const prev = lay(id), cand = clampPos(id, { ...prev, ...patch });
  const hits = hitIds(id, cand), hit = hits.length ? hitName(hits[0]) : null;
  if (!hit) { commit(id, cand); lastBlock = ''; return true; }
  // already colliding (e.g. a layout saved before a dimension change, or a re-shown hidden piece) — allow
  // moving it out, but without entering new obstacles
  const now = hitIds(id, clampPos(id, { ...prev }));
  if (now.length && hits.every(h => now.includes(h))) { commit(id, cand); lastBlock = ''; return true; }
  const k = prev.parent ? 'z' : 'y';
  if (patch.rot == null && patch.elev == null && patch.drop == null) {
    for (const alt of [{ ...prev, x: cand.x }, { ...prev, [k]: cand[k] }]) {
      clampPos(id, alt);
      if (!hitIds(id, alt).length) { commit(id, alt); lastBlock = hit; return true; }
    }
  }
  lastBlock = hit; return false;
}

// ---------- room ----------
function applyAll() {
  state.walls.forEach((c, i) => room.setWallColor(i, c));
  room.setFloor(state.floor, state.floorDir); outside.syncFloor(room.floorMat);
  outside.setTerrace(state.terrace);
  room.rebuildFixtures(state);
  room.ceiling.visible = state.view.ceiling;
  applyLight();
}

// ---------- lighting ----------
let envF = 1;
// Environment reflections (envMap) dimmed at night. Also covers materials swapped out by the cutaway
// (walls then use hiddenMat, fixtures keep the original in userData.mat0), so they do not return daylit after orbiting.
function applyEnv() {
  const set = new Set(room.walls.map(w => w.mat));
  scene.traverse(o => { for (const m of [o.material, o.userData.mat0].flat()) if (m) set.add(m); });
  for (const m of set) if ('envMapIntensity' in m) { m.userData.envBase ??= m.envMapIntensity; m.envMapIntensity = m.userData.envBase * envF; }
}
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// Sun position for central Poland (~52° N, 18.5° E). The office window faces north:
// on the plan north = −z (towards the window), east = +x. Direct sun gets in only on summer mornings and evenings.
function sunPos(time, date) {
  const d = SUN_DATES.find(x => x.id === date) || SUN_DATES[0], lat = SITE.lat * DEG;
  const dec = 23.44 * DEG * Math.sin(2 * Math.PI * (284 + d.n) / 365);
  const B = 2 * Math.PI * (d.n - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // equation of time (min)
  const solar = time + (4 * (SITE.lon - 15 * d.tz) + eot) / 60, h = (solar - 12) * 15 * DEG;
  const alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h));
  let az = Math.acos(Math.min(1, Math.max(-1, (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat)))));
  if (h > 0) az = 2 * Math.PI - az; // azimuth measured clockwise from north
  return { alt, az };
}
function applyLight() {
  const { alt, az } = sunPos(state.light.time, state.light.date), a = alt / DEG;
  const el = Math.max(alt, 0.5 * DEG); // keep the directional light just above the horizon (it fades out anyway)
  sun.position.copy(C).add(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(6));
  sun.intensity = 3.0 * sstep(-0.5, 12, a);                                  // low sun — through a thick layer of atmosphere
  sun.color.set(0xff9a5a).lerp(new THREE.Color(0xfff3e2), sstep(2, 30, a));  // orange at sunrise/sunset
  const sky = sstep(-7, 32, a);                                              // civil twilight from −6°
  hemi.intensity = 0.015 + 0.42 * sky;
  hemi.color.set(0x2e3a58).lerp(new THREE.Color(0xf4f6fb), sstep(-5, 25, a));
  envF = 0.05 + 0.95 * sky;
  outside.setDay(sstep(-7, 22, a));
  applyEnv(); applyDevices();
}
function applyDevices() {
  const L = state.light; let bounceSum = 0;
  for (const it of items.values()) {
    const u = it.model.userData, vis = shownItem(it);
    if (u.lamp) {
      const on = [L.lamp === '2' || L.lamp === '3', L.lamp === '2' || L.lamp === '3', L.lamp === '1' || L.lamp === '3'], p = L.power / 100;
      u.lamp.lights.forEach((l, i) => { l.intensity = on[i] && vis ? 1.6 * p : 0; }); // scaled like the scene sun (3), not physical cd
      bounceSum += vis ? on.filter(Boolean).length * p : 0;
      u.lamp.bulbs.forEach((m, i) => { m.emissiveIntensity = on[i] ? 0.4 + 4 * p : 0; });
      u.lamp.shades.forEach((m, i) => { m.emissiveIntensity = on[i] ? 0.08 + 0.5 * p : 0; });
    }
    if (u.screen) {
      let b = (it.def.id === 'dell-u4924dw' ? L.monitor : L.laptop) / 100;
      if (u.screen.lid && jointVal(it, u.screen.lid) < 25) b = 0; // lid closed — screen goes dark
      if (!vis) b = 0;
      u.screen.mat.emissiveIntensity = 0.95 * b; u.screen.mat.color.setScalar(b > 0 ? 0.1 + 0.25 * b : 0.015);
      u.screen.light.intensity = u.screen.light.userData.max * b;
    }
  }
  bounce.intensity = 0.11 * bounceSum; // 3 bulbs at 100% ≈ diffuse daylight
}
// actually visible (whole ancestor chain up to the scene) — an item on a hidden desk is hidden too
const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const shownItem = it => shown(it.holder);
fitJoints(); // saved layout: cabinet doors must not be left inside a wall
lightsReady = true;
applyAll();

// ---------- views ----------
const P = (x, y, z) => new THREE.Vector3(x * CM, y * CM, z * CM);
const W = RB.x1, D = RB.y1;
const VIEWS = {
  naroznik: () => [C.clone().add(new THREE.Vector3(S.x * 0.38, 3.1, S.z * 1.22)), C.clone().setY(0.75)],
  tyl: () => [C.clone().add(new THREE.Vector3(-S.x * 0.3, 2.9, -S.z * 1.2)), C.clone().setY(0.75)],
  gora: () => [C.clone().add(new THREE.Vector3(0, 7.2, 0.02)), C.clone()],
  wejscie: () => [P(110, 162, D - 25), P(W * 0.62, 100, 70)],
  okno: () => [P(W * 0.55, 160, 45), P(W * 0.4, 95, D - 40)],
  biurko: () => {
    const b = items.get('biurko')?.holder; if (!b) return VIEWS.naroznik();
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(b.quaternion);
    return [b.position.clone().add(f.clone().multiplyScalar(1.55)).setY(1.95), b.position.clone().add(f.multiplyScalar(0.0)).setY(0.85)];
  },
};
let tween = null;
function go(v, instant) {
  const [p, t] = VIEWS[v]();
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
  if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) { camera.position.copy(p); controls.target.copy(t); controls.update(); return; }
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p, t, s: performance.now() };
}
$('views').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { go(b.dataset.v); try { history.replaceState(null, '', '#' + b.dataset.v); } catch (err) { /* iframe */ } } });
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS[v]) go(v); });

// ---------- selection, rotation ring ----------
const ACC = 0xff4f00;
const box = new THREE.BoxHelper(undefined, ACC); box.visible = false; scene.add(box);
const ring = new THREE.Group(); ring.visible = false; scene.add(ring);
const ringMat = new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0.85, depthTest: false });
const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 96), ringMat); ringMesh.rotation.x = Math.PI / 2; ring.add(ringMesh);
const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), new THREE.MeshBasicMaterial({ color: ACC, depthTest: false }));
ring.add(knob); ringMesh.renderOrder = knob.renderOrder = 10;
let selected = null;
function updateGizmo() {
  if (!selected) { box.visible = ring.visible = false; return; }
  const it = items.get(selected), l = lay(selected);
  const vis = shownItem(it);
  box.setFromObject(it.holder); box.visible = vis;
  ring.visible = vis && !it.def.wall;
  if (!ring.visible) return;
  const wp = new THREE.Vector3(); it.holder.getWorldPosition(wp);
  const r = Math.hypot(it.def.dims.w, it.def.dims.d) / 2 * CM + 0.06;
  ring.position.set(wp.x, wp.y + 0.012, wp.z);
  ringMesh.scale.setScalar(r);
  const q = new THREE.Quaternion(); it.holder.getWorldQuaternion(q);
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  knob.position.set(f.x * r, 0, f.z * r);
}
function select(id) { selected = id; updateGizmo(); renderItems(); }

// ---------- pointer: move, rotate, hinges, hanging ----------
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let mode = null, down = null;
function setPtr(e) { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, camera); }
function pick() {
  const roots = [...items.values()].filter(i => i.holder.parent === scene).map(i => i.holder);
  const walls = room.walls.filter(w => !w.hidden);
  const hits = ray.intersectObjects([...roots, ...walls.map(w => w.mesh), ...walls.map(w => w.fixtures)], true);
  for (const h of hits) {
    if (!shown(h.object) || h.object.isLine || h.object.material?.colorWrite === false) continue;
    let p = h.object;
    while (p && !p.userData.itemId && !p.userData.hinge && p.userData.wall == null) p = p.parent;
    if (!p) continue; // skirting, electrical boxes etc. — skip
    if (p.userData.itemId) return { item: p.userData.itemId, point: h.point };
    if (p.userData.hinge) { if (p.userData.hinge.obj) p = p.userData.hinge.obj; let q = p; while (q && !q.userData.itemId) q = q.parent; return { hinge: p, item: q?.userData.itemId, point: h.point }; }
    if (p.userData.wall != null) return { wall: p.userData.wall, point: h.point };
  }
  return null;
}
function hitPlaneY(y) { const v = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), v) ? v : null; }
function baseY(it) { const v = new THREE.Vector3(); it.holder.getWorldPosition(v); return v.y; }
const toLocal = (it, v) => { const par = it.holder.parent; return par === scene ? v.clone() : par.worldToLocal(v.clone()); };
const angleAt = (c, p) => Math.atan2(p.x - c.x, p.z - c.z) / DEG;

// wall under the cursor (for hanging items): nearest hit on the inner face of a visible wall
function wallUnderRay() {
  let best = null;
  for (const w of room.walls) {
    if (w.hidden) continue;
    const n = w.n3, dn = ray.ray.direction.dot(n); if (dn >= 0) continue;
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(w.a[0] * CM, 0, w.a[1] * CM));
    const v = new THREE.Vector3(); if (!ray.ray.intersectPlane(pl, v)) continue;
    const u = ((v.x / CM - w.a[0]) * w.d[0] + (v.z / CM - w.a[1]) * w.d[1]);
    if (u < -5 || u > w.L + 5 || v.y < 0 || v.y > H * CM) continue;
    const dist = v.distanceTo(ray.ray.origin);
    if (!best || dist < best.dist) best = { w, u, v: v.y / CM, dist };
  }
  return best;
}
function hangOn(id, w, u, elev) {
  const def = items.get(id).def, half = def.dims.w / 2;
  u = Math.min(w.L - half, Math.max(half, u));
  elev = Math.min(H - def.dims.h, Math.max(0, elev));
  // do not cover the window or the door (including the trim)
  for (const o of w.ops) {
    const a0 = o.offset - (o.type === 'door' ? 7 : 3), a1 = o.offset + o.width + (o.type === 'door' ? 7 : 3);
    const b0 = o.sill || 0, b1 = (o.sill || 0) + o.height + (o.type === 'door' ? 7 : 3);
    if (u + half > a0 && u - half < a1 && elev + def.dims.h > b0 && elev < b1) {
      const left = a0 - half, right = a1 + half;
      u = (Math.abs(u - left) < Math.abs(u - right) && left >= half) || right > w.L - half ? left : right;
      if (u < half - 0.1 || u > w.L - half + 0.1) return false;
    }
  }
  const dd = def.dims.d / 2;
  const x = w.a[0] + w.d[0] * u + w.n[0] * dd, y = w.a[1] + w.d[1] * u + w.n[1] * dd;
  const rot = Math.round(Math.atan2(w.n[0], w.n[1]) / DEG);
  const cand = { ...lay(id), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, rot, elev: Math.round(elev) };
  const hit = collides(id, cand);
  if (hit) { lastBlock = hit; return false; }
  commit(id, cand); lastBlock = ''; return true;
}
function wallOf(id) { // wall the item hangs on (the nearest one, facing the same way as its front)
  const l = lay(id); let best = null;
  for (const w of room.walls) {
    const u = (l.x - w.a[0]) * w.d[0] + (l.y - w.a[1]) * w.d[1], dist = (l.x - w.a[0]) * w.n[0] + (l.y - w.a[1]) * w.n[1];
    if (u < 0 || u > w.L) continue;
    if (!best || Math.abs(dist) < best.dist) best = { w, u, dist: Math.abs(dist) };
  }
  return best;
}

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  down = { x: e.clientX, y: e.clientY, b: e.button };
  setPtr(e);
  const rotKey = e.button === 2 || (e.button === 0 && (e.ctrlKey || e.metaKey));
  // rotation ring
  if (e.button === 0 && ring.visible && ray.intersectObjects([knob, ringMesh], false).length) {
    startRotate(items.get(selected), e); return;
  }
  const h = pick();
  if (!h) return;
  if (h.hinge && !(rotKey && h.item && !items.get(h.item).def.wall)) {
    // door, window, cabinet door, drawer, lid — dragging
    if (e.button !== 0) return;
    if (h.item) select(h.item);
    const hg = h.hinge.userData.hinge;
    if (hg.kind === 'furn') {
      const it = items.get(h.item), hp = hitPlaneY(h.point.y);
      mode = { kind: 'joint', it, obj: h.hinge, y: h.point.y, v0: jointVal(it, h.hinge), p0: hp ? h.hinge.parent.worldToLocal(hp.clone()) : null };
    } else mode = { kind: 'hinge', obj: h.hinge, y: h.point.y };
  } else if (h.item) {
    const it = items.get(h.item);
    select(h.item);
    if (rotKey && !it.def.wall) { startRotate(it, e); return; }
    if (e.button !== 0) return;
    if (it.def.wall) {
      const ww = wallOf(it.id);
      mode = { kind: 'hang', it, offU: ww ? ww.u - (wallUnderRay()?.u ?? ww.u) : 0, offV: (lay(it.id).elev || 0) - h.point.y / CM };
    } else {
      const y = baseY(it), hp = hitPlaneY(y); if (!hp) return;
      mode = { kind: 'move', it, y, off: it.holder.position.clone().sub(toLocal(it, hp)) };
    }
  } else return;
  controls.enabled = false; canvas.setPointerCapture(e.pointerId); e.preventDefault();
}, { capture: true });
function startRotate(it, e) {
  const y = baseY(it), c = new THREE.Vector3(); it.holder.getWorldPosition(c);
  const hp = hitPlaneY(y) || c.clone().add(new THREE.Vector3(0, 0, 1));
  mode = { kind: 'rotate', it, y, c, a0: angleAt(c, hp), r0: lay(it.id).rot || 0 };
  controls.enabled = false; canvas.setPointerCapture(e.pointerId); e.preventDefault();
}
canvas.addEventListener('pointermove', e => {
  if (!mode) { hover(e); return; }
  setPtr(e);
  if (mode.kind === 'move') {
    const hp = hitPlaneY(mode.y); if (!hp) return;
    const p = toLocal(mode.it, hp).add(mode.off), l = lay(mode.it.id);
    tryMove(mode.it.id, l.parent ? { x: p.x / CM, z: p.z / CM } : { x: p.x / CM, y: p.z / CM });
  } else if (mode.kind === 'rotate') {
    const hp = hitPlaneY(mode.y); if (!hp) return;
    let r = mode.r0 + angleAt(mode.c, hp) - mode.a0;
    const step = e.altKey ? 1 : e.shiftKey ? 15 : 5;
    r = Math.round(r / step) * step; r = ((r + 180) % 360 + 360) % 360 - 180;
    tryMove(mode.it.id, { rot: r });
  } else if (mode.kind === 'hang') {
    const wh = wallUnderRay(); if (!wh) return;
    hangOn(mode.it.id, wh.w, wh.u + mode.offU, wh.v + mode.offV);
  } else if (mode.kind === 'joint') {
    const o = mode.obj, hg = o.userData.hinge; let v;
    if (hg.slide) {
      const hp = hitPlaneY(mode.y); if (!hp || !mode.p0) return;
      const lp = o.parent.worldToLocal(hp.clone());
      v = mode.v0 + (hg.slide === 'x' ? hg.dir * (lp.x - mode.p0.x) : lp.z - mode.p0.z) / CM * (hg.k || 1);
    } else if (hg.axis === 'x') {
      // plane perpendicular to the lid's hinge axis
      const wp = o.getWorldPosition(new THREE.Vector3()), ax = new THREE.Vector3(1, 0, 0).transformDirection(o.parent.matrixWorld);
      const hp = new THREE.Vector3(); if (!ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(ax, wp), hp)) return;
      const p = o.parent.worldToLocal(hp).sub(o.position);
      v = Math.atan2(p.y, p.z) / DEG; if (v < -90) v += 360;
    } else {
      const hp = hitPlaneY(mode.y); if (!hp) return;
      const p = o.parent.worldToLocal(hp.clone()).sub(o.position);
      v = Math.atan2(hg.s * p.z, hg.dir * p.x) / DEG; if (v < -90) v += 360;
    }
    v = Math.round(Math.max(0, Math.min(hg.max, v)));
    v = limitJoint(mode.it, o, jointVal(mode.it, o), v); storeJoint(mode.it.id, hg.key, v);
    if (mode.it.model.userData.screen?.lid === o) applyDevices();
  } else if (mode.kind === 'hinge') {
    const hp = hitPlaneY(mode.y); if (!hp) return;
    const a = Math.round(room.hingeAngleFrom(mode.obj, hp));
    room.setHingeAngle(mode.obj, a);
    const k = mode.obj.userData.hinge.kind === 'door' ? 'door' : 'window';
    state[k].open = a; syncSliders();
  }
  updateGizmo(); renderSel();
});
function endPointer(e) {
  if (mode) { controls.enabled = true; save(); mode = null; renderSel(); return; }
  if (!down || e.button !== 0 || down.b !== 0) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
  setPtr(e);
  const h = pick();
  if (h && h.wall != null) { activeWall = h.wall; openSec('sciany'); renderWalls(); }
  if (!h || !h.item) select(null);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', () => { if (mode) { controls.enabled = true; mode = null; save(); } });
let hoverT = 0;
function hover(e) {
  if (hoverT) return;
  hoverT = requestAnimationFrame(() => {
    hoverT = 0; setPtr(e);
    const onRing = ring.visible && ray.intersectObjects([knob, ringMesh], false).length;
    const h = onRing ? null : pick();
    canvas.style.cursor = onRing ? 'ew-resize' : h && (h.item || h.hinge) ? 'grab' : '';
  });
}

addEventListener('keydown', e => {
  if (!selected || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts (Ctrl+R etc.) untouched
  const st = e.shiftKey ? 10 : 1, k = e.key.toLowerCase(), l = lay(selected), it = items.get(selected);
  const par = !!l.parent;
  if (it.def.wall) {
    const ww = wallOf(selected);
    if (e.key === 'PageUp' || e.key === 'ArrowUp') ww && hangOn(selected, ww.w, ww.u, (l.elev || 0) + st);
    else if (e.key === 'PageDown' || e.key === 'ArrowDown') ww && hangOn(selected, ww.w, ww.u, (l.elev || 0) - st);
    else if (e.key === 'ArrowLeft') ww && hangOn(selected, ww.w, ww.u - st, l.elev || 0);
    else if (e.key === 'ArrowRight') ww && hangOn(selected, ww.w, ww.u + st, l.elev || 0);
    else if (e.key === 'Escape') select(null);
    else return;
  } else if (it.def.ceiling && (e.key === 'PageUp' || e.key === 'PageDown')) tryMove(selected, { drop: dropOf(it.def, l) + (e.key === 'PageUp' ? -st : st) });
  else if (k === 'r') tryMove(selected, { rot: ((l.rot || 0) + 90 + 180) % 360 - 180 });
  else if (k === 'q') tryMove(selected, { rot: (l.rot || 0) - 15 });
  else if (k === 'e') tryMove(selected, { rot: (l.rot || 0) + 15 });
  else if (e.key === 'ArrowLeft') tryMove(selected, { x: (l.x || 0) - st });
  else if (e.key === 'ArrowRight') tryMove(selected, { x: (l.x || 0) + st });
  else if (e.key === 'ArrowUp') tryMove(selected, par ? { z: (l.z || 0) - st } : { y: l.y - st });
  else if (e.key === 'ArrowDown') tryMove(selected, par ? { z: (l.z || 0) + st } : { y: l.y + st });
  else if (e.key === 'Escape') select(null);
  else return;
  e.preventDefault(); updateGizmo(); save(); renderSel();
});

// ---------- panel ----------
const panel = $('panel');
let activeWall = 0;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sec = (id, title, body, open) => `<details id="s-${id}"${open ? ' open' : ''}><summary>${title}</summary><div class="sec">${body}</div></details>`;
const chips = (group, opts, cur) => `<div class="row">${opts.map(([v, n]) => `<button class="chip" data-g="${group}" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}">${esc(n)}</button>`).join('')}</div>`;
const swatches = (group, opts, cur) => `<div class="row">${opts.map(([n, c]) => `<button class="sw" title="${esc(n)}" aria-label="${esc(n)}" data-g="${group}" data-v="${c}" style="background:${c}" aria-pressed="${c.toLowerCase() === String(cur).toLowerCase()}"></button>`).join('')}</div>`;
const tg = (id, label, on) => `<label class="tg"><span>${label}</span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;

panel.innerHTML = [
  sec('meble', 'Meble', `<div class="note">Przeciągnij mebel, aby go przesunąć. Obrót: <b>prawy przycisk</b> lub <b>Ctrl</b> + przeciąganie, albo pomarańczowy uchwyt na pierścieniu (Shift — co 15°, Alt — płynnie). Zegar przeciągasz po ścianie — w górę i w dół. Drzwiczki, szuflady, klapę laptopa, drzwi i okno otwierasz, przeciągając je. Szyby biblioteczek przesuwasz w bok. Sofę rozkładasz, ciągnąc siedzisko do siebie (albo przyciskiem po zaznaczeniu); tam też strona szezlonga i kolor pokrycia. Żyrandol: długość zwisu suwakiem albo PageUp/PageDown. Meble nie wchodzą w ściany ani w siebie nawzajem; drzwiczki i szuflady zatrzymują się na ścianie albo meblu.</div>
    <div class="items" id="items"></div><div id="sel"></div>
    <div class="row"><button class="chip" id="copy">Kopiuj układ (JSON)</button><button class="chip" id="reset-lay">Przywróć ustawienie</button></div><div id="copyout"></div>`, true),
  sec('swiatlo', 'Oświetlenie', `<div class="note">Słońce liczone dla centralnej Polski (~52° N); okno wychodzi na północ, więc bezpośrednie słońce wpada tylko latem wcześnie rano i wieczorem.</div>
    <div><div class="lbl">Dzień</div><div id="l-date"></div></div>
    <div><div class="lbl">Godzina: <b id="day-v"></b></div><input type="range" id="l-time" min="0" max="24" step="0.25" value="${state.light.time}" aria-label="Godzina"><div class="note" id="sun-v"></div></div>
    <div><div class="lbl">Żyrandol — włącznik 2 + 1</div><div id="l-lamp"></div></div>
    <div><div class="lbl">Moc żarówek (ściemniacz): <b id="pw-v"></b></div><input type="range" id="l-power" min="5" max="100" value="${state.light.power}" aria-label="Moc żarówek"></div>
    <div><div class="lbl">Monitor Dell: <b id="mo-v"></b></div><input type="range" id="l-mon" min="0" max="100" value="${state.light.monitor}" aria-label="Jasność monitora"></div>
    <div><div class="lbl">MacBook: <b id="lb-v"></b></div><input type="range" id="l-lap" min="0" max="100" value="${state.light.laptop}" aria-label="Jasność laptopa"></div>
    <div class="note">Z korytarza wpada stałe, średnie światło — widać je przy otwartych drzwiach. Zamknięta klapa wyłącza ekran laptopa.</div>`, true),
  sec('podloga', 'Podłoga', `<div class="note">Panele winylowe Quick-Step Liv i Fuse (klejone, 2,5 mm), układ klasyczny w pas.</div>
    <div class="floors" id="floors"></div><div><div class="lbl">Kierunek desek</div><div class="row" id="fdir"></div></div>`, false),
  sec('taras', 'Taras', `<div class="note">Deska kompozytowa Liderwood 14 × 300 cm, dwustronna (dwa kolory na jednym profilu), ułożona równolegle do elewacji. Taras 2 m w stronę trawnika (szerokość przyjęta 6 m), deski od ramy drzwi do ogrodu, 2 cm poniżej podłogi.</div>
    <div class="floors" id="terraces"></div>`, false),
  sec('sciany', 'Ściany', `<div class="walls" id="walls"></div>
    <div><div class="lbl" id="wl"></div><div id="wpal"></div></div>
    <div class="row" style="align-items:center"><input type="color" id="wcol" aria-label="Własny kolor"><button class="chip" id="wall-all">Ten kolor na wszystkie ściany</button></div>`, false),
  sec('drzwi', 'Drzwi', `<div class="note">Skrzydło możesz też otworzyć, przeciągając je w widoku.</div>
    <div><div class="lbl">Model</div><div id="d-style"></div></div>
    <div><div class="lbl">Kolor</div><div id="d-col"></div></div>
    <div><div class="lbl">Klamka</div><div id="d-handle"></div></div>
    <div><div class="lbl">Zawiasy</div><div id="d-hinge"></div></div>
    <div><div class="lbl">Otwierane</div><div id="d-swing"></div></div>
    <div><div class="lbl">Uchylenie: <span id="d-ov"></span>°</div><input type="range" id="d-open" min="0" max="90" value="${state.door.open}"></div>`, false),
  sec('okno', winO.sill > 0 ? 'Okno' : 'Drzwi do ogrodu', `<div class="note">${winO.sill > 0 ? 'Okno' : 'Drzwi do ogrodu'} 150 cm: część otwierana 90, stała 60 (wg zdjęć; na rzucie O5 150×150, hp=85)${winO.sill > 0 ? '' : ' — po wylewce z ogrzewaniem (+17 cm) bez progu'}. Skrzydło można przeciągnąć. Za szybą — widok okolicy.</div>
    <div><div class="lbl">Rama od środka</div><div id="w-frame"></div></div>
    ${winO.sill > 0 ? '<div><div class="lbl">Parapet</div><div id="w-sill"></div></div>' : ''}
    <div><div class="lbl">Skrzydło otwierane (patrząc od środka)</div><div id="w-side"></div></div>
    <div><div class="lbl">Uchylenie skrzydła: <span id="w-ov"></span>°</div><input type="range" id="w-open" min="0" max="90" value="${state.window.open}"></div>`, false),
  sec('listwy', 'Listwy przypodłogowe', `<div><div class="lbl">Kolor</div><div id="sk-c"></div></div><div><div class="lbl">Wysokość</div><div id="sk-h"></div></div>`, false),
  sec('widok', 'Widok', `
    ${tg('t-cut', 'Przekrój — chowaj ściany przed kamerą', state.view.cut === 'auto')}
    ${tg('t-ceiling', 'Sufit', state.view.ceiling)}
    ${tg('t-elec', 'Puszki elektryczne (ze zdjęć budowy)', state.view.elec)}`, false),
  sec('dane', 'Źródła i założenia', `<div class="note">
    <b>Pokój:</b> rzut A_100, „9 Sypialnia 3” — 320 × 405 cm (wymiary surowe), ściana od łazienki 8 cm, drzwi 95 cm w narożniku.<br>
    <b>Wysokość 260 cm</b> od gotowej podłogi — potwierdzona przez właściciela.<br>
    <b>Podłoga:</b> wylewka z ogrzewaniem podłogowym ~17 cm ponad stropem ze zdjęć — wysokości ze zdjęć przeliczone. Panele: Quick-Step Liv (deska 121,9 × 18,4 cm) i Fuse (150 × 22,9 cm) — wymiary producenta; wzór ze zdjęć próbek ze sklepu, kafle złożone z desek w układzie klasycznym.<br>
    <b>Drzwi do ogrodu:</b> 150 × ${winO.height} od gotowej podłogi, bez progu (na zdjęciach próg 15 cm nad stropem).<br>
    <b>Puszki:</b> położenie ze zdjęć; przy drzwiach włącznik 140 cm od podłogi (120 cm od sufitu), tuż pod nim termostat Sonoff ogrzewania podłogowego. Gniazdko naprzeciw drzwi — lustrzanie do gniazdka na filarku przy oknie (57 cm od narożnika).<br>
    <b>Żyrandol:</b> wymiary od właściciela — obręcz Ø45 × 4 cm, abażury Ø15/11 × 11 cm, cała lampa 67 cm (zwis do regulacji).<br>
    <b>Widok za oknem:</b> generowany — taras, trawnik, łąka i ściana lasu; korytarz — umowny.<br>
    <b>Meble:</b> modele ze zdjęć; wysokości półek i szafek mierzone z korektą perspektywy. Wnętrza (szuflady-tacki w biurku, szuflada środkowa, dwie półki w szafce regału — w rzeczywistości sosnowe, w modelu czarny dąb jak cały mebel) ze zdjęć wnętrz. Zegar 42 × 20 × 95 (szacunek z tarczy ~19 cm).<br>
    <b>Sprzęt i krzesło:</b> Dell U4924DW (117,1 cm, 3800R), MacBook Pro 16", Apple Magic Keyboard z blokiem numerycznym (41,87 × 11,49 cm), IKEA MARKUS wg rysunku producenta (podstawa Ø69, siedzisko w środkowym położeniu 51,5 cm) — wymiary producentów.</div>
    <button class="chip" id="reset-all">Przywróć wszystkie ustawienia</button>`, false),
].join('');

function openSec(id) { const d = $('s-' + id); if (d && !d.open) d.open = true; }

function renderWalls() {
  $('walls').innerHTML = room.walls.map(w => `<button class="wall" data-w="${w.i}" aria-pressed="${w.i === activeWall}"><i style="background:${state.walls[w.i]}"></i><span>${esc(w.name)}<small style="display:block;color:var(--mute);font-size:12px">${Math.round(w.L)} cm</small></span></button>`).join('');
  $('wl').textContent = 'Kolor: ' + room.walls[activeWall].name;
  $('wpal').innerHTML = swatches('wall', WALL_COLORS, state.walls[activeWall]);
  $('wcol').value = state.walls[activeWall];
}
function renderTerraces() {
  $('terraces').innerHTML = TERRACES.map(t => `<button class="floor" data-ter="${t.id}" aria-pressed="${t.id === state.terrace}" title="Liderwood ${t.code} — ${esc(t.name)}"><img alt="" src="assets/taras/${t.id}-t.jpg"><span>${esc(t.name)}<small style="display:block;color:var(--mute)">${t.code}</small></span></button>`).join('');
}
function renderFloors() {
  $('floors').innerHTML = FLOORS.map(f => `<button class="floor" data-f="${f.id}" aria-pressed="${f.id === state.floor}" title="Quick-Step ${f.line} ${f.code} — deska ${f.plank}"><img alt="" loading="lazy" src="${floorThumb(f.id)}"><span>${esc(f.name)}<small style="display:block;color:var(--mute)">${f.line} · ${f.code}</small></span></button>`).join('');
  $('fdir').innerHTML = [['okno', 'W stronę okna'], ['sciana', 'Wzdłuż ściany z oknem']].map(([v, n]) => `<button class="chip" data-fdir="${v}" aria-pressed="${v === state.floorDir}">${n}</button>`).join('');
}
function renderFixed() {
  $('sk-c').innerHTML = swatches('skc', [['Białe', '#f2f1ee'], ['Jak ściana', 'wall'], ['Dąb', '#b98a55'], ['Czarne', '#1c1c1e'], ['Grafit', '#3d3f42']], state.skirting.color)
    .replace('background:wall', 'background:linear-gradient(135deg,#fff 50%,#ccc 50%)');
  $('sk-h').innerHTML = chips('skh', [[0, 'Brak'], [6, '6 cm'], [8, '8 cm'], [10, '10 cm'], [12, '12 cm']], state.skirting.h);
  $('d-style').innerHTML = chips('dstyle', DOOR_STYLES.map(s => [s.id, s.name]), state.door.style);
  $('d-col').innerHTML = swatches('dcol', DOOR_COLORS, state.door.color);
  $('d-handle').innerHTML = chips('dhandle', HANDLE_COLORS.map(h => [h[0], h[0]]), state.door.handle);
  $('d-hinge').innerHTML = chips('dhinge', [['start', 'Przy narożniku'], ['end', 'Od strony okna']], state.door.hinge);
  $('d-swing').innerHTML = chips('dswing', [['in', 'Do gabinetu'], ['out', 'Na korytarz']], state.door.swing);
  $('w-frame').innerHTML = swatches('wframe', FRAME_COLORS, state.window.frame);
  if ($('w-sill')) $('w-sill').innerHTML = chips('wsill', [...SILL_COLORS.map(([n, c]) => [c, n]), ['none', 'Brak']], state.window.sill);
  renderLight();
  $('w-side').innerHTML = chips('wside', [['right', 'Prawe'], ['left', 'Lewe']], state.window.sashSide);
  syncSliders();
}
const hhmm = t => `${Math.floor(t)}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
const compass = az => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(az / DEG / 45) % 8];
function renderLight() {
  const L = state.light;
  $('l-lamp').innerHTML = chips('llamp', [['off', 'Wyłączony'], ['2', '2 żarówki'], ['1', '1 żarówka'], ['3', 'Wszystkie (2 + 1)']], L.lamp);
  $('l-date').innerHTML = chips('ldate', SUN_DATES.map(d => [d.id, d.name]), L.date);
  { const { alt, az } = sunPos(L.time, L.date), a = Math.round(alt / DEG), d = SUN_DATES.find(x => x.id === L.date);
    $('day-v').textContent = hhmm(L.time) + (d.tz === 2 ? ' (czas letni)' : ' (czas zimowy)');
    // direct sun in the window: sun above the horizon and on the north side (azimuth outside 90–270°)
    const inWin = a > 0 && Math.cos(az) > 0.05;
    $('sun-v').textContent = a > 0 ? `Słońce ${a}° nad horyzontem, od ${compass(az)} (azymut ${Math.round(az / DEG)}°)${inWin ? ' — zagląda do okna' : ' — okno w cieniu'}` : a > -6 ? 'Słońce pod horyzontem — zmierzch' : 'Noc'; }
  $('pw-v').textContent = L.power + '%';
  $('mo-v').textContent = L.monitor ? L.monitor + '%' : 'wyłączony';
  $('lb-v').textContent = L.laptop ? L.laptop + '%' : 'wyłączony';
  for (const [id, k] of [['l-time', 'time'], ['l-power', 'power'], ['l-mon', 'monitor'], ['l-lap', 'laptop']]) if (document.activeElement?.id !== id) $(id).value = L[k];
}
function syncSliders() {
  if (room.doorMax != null) $('d-open').max = room.doorMax;
  $('d-ov').textContent = state.door.open; $('w-ov').textContent = state.window.open;
  if (document.activeElement?.id !== 'd-open') $('d-open').value = state.door.open;
  if (document.activeElement?.id !== 'w-open') $('w-open').value = state.window.open;
}
function renderItems() {
  $('items').innerHTML = LAYOUT.filter(l => items.has(l.id)).map(l => {
    const it = items.get(l.id), d = it.def.dims, cur = lay(l.id);
    return `<div class="item" data-sel="${selected === l.id}">
      <button class="nm" data-sel-id="${l.id}">${l.parent ? '↳ ' : ''}${esc(it.def.name)}<small>${it.def.ceiling ? `Ø${it.def.diam ?? d.w} cm · zwis ${dropOf(it.def, cur)} cm` : `${d.w} × ${d.d} × ${d.h} cm`}</small></button>
      <label class="tg" title="Widoczny"><input type="checkbox" data-vis="${l.id}" ${cur.hidden ? '' : 'checked'} aria-label="Pokaż ${esc(it.def.name)}"></label></div>`;
  }).join('');
  renderSel(true);
}
function renderSel(force) {
  const el = $('sel');
  if (!selected) { el.innerHTML = ''; return; }
  const l = lay(selected), par = !!l.parent, it = items.get(selected), wall = !!it.def.wall;
  const ae = document.activeElement;
  // open/close buttons — also updated after the part is dragged with the mouse
  el.querySelectorAll('[data-jk]').forEach(b => { const o = jointObj(it, b.dataset.jk); if (o) b.setAttribute('aria-pressed', String((jointVal(it, o) > 0) === (b.dataset.jv === 'max'))); });
  if (!force && el.firstChild && !(ae && el.contains(ae))) {
    el.querySelectorAll('input[data-k]').forEach(i => { i.value = l[i.dataset.k] ?? 0; });
    if ($('el-v')) $('el-v').textContent = l.elev || 0;
    if ($('dr-v')) { $('dr-v').textContent = dropOf(it.def, l); $('dr-b').textContent = H - dropOf(it.def, l); }
    $('sel-msg').textContent = lastBlock ? `Zablokowane: ${lastBlock}` : '';
    return;
  }
  if (!force && ae && el.contains(ae)) {
    el.querySelectorAll('input[data-k]').forEach(i => { if (i !== ae) i.value = l[i.dataset.k] ?? 0; });
    $('sel-msg').textContent = lastBlock ? `Zablokowane: ${lastBlock}` : '';
    return;
  }
  const f = (k, label, v) => `<div><label for="f-${k}">${label}</label><input type="number" id="f-${k}" data-k="${k}" value="${v ?? 0}" step="1"></div>`;
  el.innerHTML = `<div class="lbl" style="margin-top:4px">${esc(it.def.name)} — ${par ? 'położenie na blacie' : 'położenie na rzucie'} (cm)</div>
    <div class="grid3">${f('x', 'X', l.x)}${par ? f('z', 'Głębokość', l.z) : f('y', 'Y', l.y)}${wall ? '' : f('rot', 'Obrót °', l.rot)}</div>
    ${wall ? `<div><div class="lbl">Wysokość zawieszenia (dół): <b id="el-v">${l.elev || 0}</b> cm · góra ${(l.elev || 0) + it.def.dims.h} cm</div>
      <input type="range" data-k="elev" id="f-elev" min="0" max="${H - it.def.dims.h}" value="${l.elev || 0}" aria-label="Wysokość zawieszenia"></div>`
    : ''}
    ${it.def.ceiling ? `<div><div class="lbl">Długość zwisu (od sufitu): <b id="dr-v">${dropOf(it.def, l)}</b> cm · dół obręczy <b id="dr-b">${H - dropOf(it.def, l)}</b> cm nad podłogą</div>
      <input type="range" data-k="drop" id="f-drop" min="45" max="140" value="${dropOf(it.def, l)}" aria-label="Długość zwisu"></div>` : ''}
    ${(it.def.variants || []).map(v => `<div><div class="lbl">${esc(v.label)}</div><div class="row">${v.opts.map(([id, nm]) => `<button class="chip" data-var="${v.key}" data-val="${id}" aria-pressed="${(l[v.key] ?? v.def) === id}">${esc(nm)}</button>`).join('')}</div></div>`).join('')}
    ${(it.def.actions || []).map(a => { const v = jointVal(it, jointObj(it, a.key) || { userData: { hinge: { key: a.key } } }); return `<div><div class="lbl">${esc(a.label)}</div><div class="row"><button class="chip" data-jk="${a.key}" data-jv="max" aria-pressed="${v > 0}">${esc(a.on)}</button><button class="chip" data-jk="${a.key}" data-jv="0" aria-pressed="${!(v > 0)}">${esc(a.off)}</button></div></div>`; }).join('')}
    ${wall ? '' : `<div class="row"><button class="chip" data-rot="-90">↺ 90°</button><button class="chip" data-rot="90">↻ 90°</button><button class="chip" data-rot="-15">−15°</button><button class="chip" data-rot="15">+15°</button></div>`}
    <div class="note" id="sel-msg" role="status">${lastBlock ? 'Zablokowane: ' + esc(lastBlock) : ''}</div>`;
}

renderWalls(); renderFloors(); renderTerraces(); renderFixed(); renderItems();

// Furniture variant (chaise side, color): rebuild the model; if the new shape collides with something — revert
function setVariant(id, key, val) {
  const it = items.get(id), cur = state.layout[id] = { ...(state.layout[id] || {}) }, had = key in cur, prev = cur[key];
  const old = lay(id)[key];
  cur[key] = val;
  const hit = collides(id, lay(id));
  if (hit && !collides(id, { ...lay(id), [key]: old })) {
    if (had) cur[key] = prev; else delete cur[key];
    lastBlock = hit; renderSel(); return;
  }
  lastBlock = ''; buildModel(it); fitJoints(); fitDoor(); updateGizmo(); renderSel(true); save();
}
function refreshFixtures() { room.rebuildFixtures(state); applyEnv(); syncSliders(); save(); } // the door stop may have changed
panel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const g = b.dataset.g, v = b.dataset.v;
  if (b.dataset.w != null) { activeWall = +b.dataset.w; renderWalls(); return; }
  if (b.dataset.fdir) { state.floorDir = b.dataset.fdir; room.setFloor(state.floor, state.floorDir); outside.syncFloor(room.floorMat); renderFloors(); save(); return; }
  if (b.dataset.ter) { state.terrace = b.dataset.ter; outside.setTerrace(state.terrace); panel.querySelectorAll('.floor[data-ter]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.ter === state.terrace))); save(); return; }
  if (b.dataset.f) { state.floor = b.dataset.f; room.setFloor(state.floor, state.floorDir); outside.syncFloor(room.floorMat); panel.querySelectorAll('.floor[data-f]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.f === state.floor))); save(); return; }
  if (b.dataset.selId) { select(b.dataset.selId); return; }
  if (b.dataset.jk) {
    const it = items.get(selected), o = jointObj(it, b.dataset.jk); if (!o) return;
    const h = o.userData.hinge, to = b.dataset.jv === 'max' ? h.max : 0;
    const v = limitJoint(it, o, jointVal(it, o), to); storeJoint(it.id, h.key, v);
    lastBlock = v < to ? (jointBlocked(it, (setJoint(o, v + 1), o)) || '') : ''; setJoint(o, v);
    renderSel(true); save(); return;
  }
  if (b.dataset.var) { setVariant(selected, b.dataset.var, b.dataset.val); return; }
  if (b.dataset.rot) { const l = lay(selected); tryMove(selected, { rot: (l.rot || 0) + +b.dataset.rot }); updateGizmo(); save(); renderSel(); return; }
  if (b.id === 'wall-all') { state.walls = state.walls.map(() => state.walls[activeWall]); state.walls.forEach((c, i) => room.setWallColor(i, c)); renderWalls(); save(); return; }
  if (b.id === 'copy') {
    const txt = JSON.stringify(LAYOUT.map(l => ({ ...lay(l.id) })), null, 1);
    const out = $('copyout');
    const show = () => { out.innerHTML = '<textarea readonly aria-label="Układ JSON"></textarea>'; out.firstChild.value = txt; out.firstChild.select(); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => { out.innerHTML = '<div class="note">Skopiowano do schowka.</div>'; }).catch(show);
    else show();
    return;
  }
  if (b.id === 'reset-lay') { state.layout = {}; for (const it of items.values()) { buildModel(it); place(it); } fitJoints(); fitDoor(); updateGizmo(); renderItems(); save(); return; }
  if (b.id === 'reset-all') { state = clone(DEF); applyAll(); for (const it of items.values()) { buildModel(it); place(it); } renderWalls(); renderFloors(); renderTerraces(); renderFixed(); renderItems(); syncToggles(); updateGizmo(); save(); return; }
  if (!g) return;
  if (g === 'wall') { state.walls[activeWall] = v; room.setWallColor(activeWall, v); renderWalls(); save(); return; }
  if (g === 'ldate') { state.light.date = v; renderLight(); applyLight(); save(); return; }
  if (g === 'llamp') { state.light.lamp = v; renderLight(); applyDevices(); save(); return; }
  if (g === 'skc') state.skirting.color = v;
  if (g === 'skh') state.skirting.h = +v;
  if (g === 'dstyle') state.door.style = v;
  if (g === 'dcol') state.door.color = v;
  if (g === 'dhandle') state.door.handle = v;
  if (g === 'dhinge') state.door.hinge = v;
  if (g === 'dswing') state.door.swing = v;
  if (g === 'wframe') state.window.frame = v;
  if (g === 'wsill') state.window.sill = v;
  if (g === 'wside') state.window.sashSide = v;
  renderFixed(); refreshFixtures();
});
panel.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'wcol') { state.walls[activeWall] = t.value; room.setWallColor(activeWall, t.value); $('walls').querySelector(`[data-w="${activeWall}"] i`).style.background = t.value; save(); }
  if (t.id === 'd-open') { state.door.open = +t.value; $('d-ov').textContent = t.value; room.setOpen('door', state.door.open); save(); }
  if (t.id === 'w-open') { state.window.open = +t.value; $('w-ov').textContent = t.value; room.setOpen('window', state.window.open); save(); }
  const lk = { 'l-time': 'time', 'l-power': 'power', 'l-mon': 'monitor', 'l-lap': 'laptop' }[t.id];
  if (lk) { state.light[lk] = +t.value; renderLight(); if (lk === 'time') applyLight(); else applyDevices(); save(); }
  if (t.dataset.k && selected && t.value !== '' && !isNaN(+t.value)) {
    const k = t.dataset.k, val = +t.value, it = items.get(selected);
    if (it.def.wall) {
      const ww = wallOf(selected), l = lay(selected);
      if (ww) {
        if (k === 'elev') hangOn(selected, ww.w, ww.u, val);
        else { const nl = { ...l, [k]: val }; const u = (nl.x - ww.w.a[0]) * ww.w.d[0] + (nl.y - ww.w.a[1]) * ww.w.d[1]; hangOn(selected, ww.w, u, l.elev || 0); }
      }
      const ev = $('el-v'); if (ev) ev.textContent = lay(selected).elev || 0;
    } else tryMove(selected, { [k]: val });
    updateGizmo(); save(); renderSel();
  }
});
panel.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.vis) {
    const id = t.dataset.vis; state.layout[id] = { ...(state.layout[id] || {}), hidden: !t.checked }; place(items.get(id));
    if (selected === id && !t.checked) select(null);
    // a re-shown piece may overlap another (it can be moved out, but not further in); refit cabinet doors and the room door
    fitJoints(); fitDoor(); updateGizmo(); applyDevices(); save(); return;
  }
  if (t.dataset.k) { renderSel(true); return; }
  if (t.id === 't-cut') state.view.cut = t.checked ? 'auto' : 'off';
  if (t.id === 't-ceiling') { state.view.ceiling = t.checked; room.ceiling.visible = t.checked; }
  if (t.id === 't-elec') { state.view.elec = t.checked; refreshFixtures(); }
  save();
});
function syncToggles() {
  $('t-cut').checked = state.view.cut === 'auto'; $('t-ceiling').checked = state.view.ceiling; renderLight();
  $('t-elec').checked = state.view.elec;
  syncSliders();
}

$('tog').addEventListener('click', () => {
  const min = panel.classList.toggle('min'); $('tog').setAttribute('aria-expanded', String(!min)); setTimeout(resize, 30);
});

// ---------- render loop ----------
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
const ro = new ResizeObserver(resize); ro.observe(stage);
const mo = new MutationObserver(sceneBg); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sceneBg);
sceneBg(); resize(); go(VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'naroznik', true);

renderer.setAnimationLoop(now => {
  if (tween) {
    const k = Math.min(1, (now - tween.s) / 700), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    camera.position.lerpVectors(tween.p0, tween.p, e); controls.target.lerpVectors(tween.t0, tween.t, e);
    if (k >= 1) tween = null;
  }
  controls.update();
  room.updateCutaway(camera, state.view.cut);
  const t = Date.now(); for (const it of items.values()) if (it.tick && it.holder.visible) it.tick(t);
  if (selected) updateGizmo();
  renderer.render(scene, camera);
});
$('load').remove();
if (new URLSearchParams(location.search).has('test')) window.__g = { tryMove, lay, collides, hangOn, wallOf, items, room, state: () => state, camera, controls, canvas, jointVal, setJoint, storeJoint, applyJoints, applyLight, applyDevices, renderLight, go, outside, THREE, scene, limitJoint, jointBlocked, fitJoints, setVariant, buildModel, jointObj, fitDoor, renderer, hitIds };

// keep state when a new version is hot-reloaded
window.claude?.hot?.snapshot?.(() => state);
window.claude?.hot?.ready?.(d => { if (d && d.walls) { state = fix(merge(clone(DEF), d)); applyAll(); for (const it of items.values()) { buildModel(it); place(it); } renderWalls(); renderFloors(); renderTerraces(); renderFixed(); renderItems(); syncToggles(); } });
}
