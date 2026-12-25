// Chandelier: dark wood ring, three pleated shades on brass cups,
// three braided cords gathered in a knot under a brass ceiling rose.
// Dimensions from the user: ring Ø45 cm, ring height 4 cm, shade Ø15 (bottom) / Ø11 (top) × 11 cm,
// whole lamp 67 cm (ceiling → bottom of the ring). Ring band width (~2.3 cm) — from a photo taken from below.
// Adjustable height: params.drop, default 67 cm.
// Bulbs: 0 and 1 on one circuit (button "2"), 2 on the other (button "1").
import * as THREE from 'three';
import { CM, shadows } from './common.js';

const D = 45, BAND = 2.3, RING_H = 4;
const SH_B = 7.5, SH_T = 5.5, SH_H = 11, SH_Y = RING_H + 3.4; // shade: bottom/top radii, height, bottom above the underside of the ring

function ropeTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#b9a588'; x.fillRect(0, 0, 32, 64);
  x.strokeStyle = 'rgba(70,55,40,0.55)'; x.lineWidth = 2.2;
  for (let i = -64; i < 96; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(32, i + 14); x.stroke(); }
  x.strokeStyle = 'rgba(255,245,225,0.35)'; x.lineWidth = 1;
  for (let i = -64; i < 96; i += 8) { x.beginPath(); x.moveTo(0, i + 3); x.lineTo(32, i + 17); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// pleated cone: radius modulated by a triangle wave
function pleatedShade(rb, rt, h, n) {
  const geo = new THREE.CylinderGeometry(rt * CM, rb * CM, h * CM, n * 4, 1, true);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const f = 1 + 0.035 * (Math.abs(((a / (Math.PI * 2) * n) % 1 + 1) % 1 - 0.5) * 2 - 0.5);
    pos.setX(i, x * f); pos.setZ(i, z * f);
  }
  geo.computeVertexNormals(); return geo;
}

export default {
  id: 'zyrandol',
  name: 'Żyrandol z obręczą',
  dims: { w: 60, d: 60, h: 67 }, // footprint including the shades (they stick out beyond the ring)
  diam: D,
  ceiling: true,
  collide: [{ x: 0, z: 0, w: 60, d: 60, y0: 0, y1: SH_Y + SH_H + 0.5 }],
  build({ drop = 67 } = {}) {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a281c, roughness: 0.82 }); // matte wood
    const brass = new THREE.MeshStandardMaterial({ color: 0xc8a454, metalness: 1, roughness: 0.3 });
    const darkBrass = new THREE.MeshStandardMaterial({ color: 0x4a3d26, metalness: 0.8, roughness: 0.5 });
    const rt = ropeTexture(); rt.repeat.set(1, 40);
    const rope = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.95 });
    const knotTex = rt.clone(); knotTex.repeat.set(3, 3); knotTex.needsUpdate = true;
    const knotM = new THREE.MeshStandardMaterial({ map: knotTex, roughness: 0.95 });
    const P = (x, y, z) => new THREE.Vector3(x * CM, y * CM, z * CM);
    const lathe = (pts, mat, y, x = 0, z = 0) => {
      const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r * CM, yy * CM)), 32), mat);
      m.position.set(x * CM, y * CM, z * CM); g.add(m); return m;
    };

    // ring: 2.3 cm × 4 cm band
    const R = D / 2, ring = new THREE.Shape();
    ring.absarc(0, 0, R * CM, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, (R - BAND) * CM, 0, Math.PI * 2, true); ring.holes.push(hole);
    const rg = new THREE.ExtrudeGeometry(ring, { depth: (RING_H - 0.4) * CM, bevelEnabled: true, bevelThickness: 0.2 * CM, bevelSize: 0.2 * CM, bevelSegments: 2, curveSegments: 96 });
    rg.rotateX(-Math.PI / 2); rg.translate(0, 0.2 * CM, 0);
    g.add(new THREE.Mesh(rg, wood));

    // shades with lamp holders (on the ring band axis)
    const Rc = R - BAND / 2, bulbs = [], lights = [], shadeMats = [];
    const shadeGeo = pleatedShade(SH_B, SH_T, SH_H, 30);
    for (let i = 0; i < 3; i++) {
      const a = Math.PI / 2 + i * Math.PI * 2 / 3, x = Math.cos(a) * Rc, z = Math.sin(a) * Rc;
      // brass cup on the ring + dark threaded E14 lamp holder
      lathe([[0, 0], [2.3, 0], [2.8, 0.35], [2.6, 0.8], [1.5, 1.2], [1.2, 1.4], [0, 1.4]], brass, RING_H, x, z);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(1.25 * CM, 1.25 * CM, 3.4 * CM, 20), darkBrass);
      sock.position.set(x * CM, (RING_H + 1.4 + 1.7) * CM, z * CM); g.add(sock);
      for (let k = 0; k < 4; k++) {
        const th = new THREE.Mesh(new THREE.TorusGeometry(1.27 * CM, 0.08 * CM, 4, 24), darkBrass);
        th.rotation.x = Math.PI / 2; th.position.set(x * CM, (RING_H + 2.2 + k * 0.6) * CM, z * CM); g.add(th);
      }
      // E14 candle bulb
      const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0xffd9a6, emissiveIntensity: 0 });
      lathe([[0.9, 0], [1.6, 0.6], [1.75, 2.2], [1.5, 4], [0.9, 5.4], [0.35, 6.2], [0, 6.4]], bm, RING_H + 4.8, x, z);
      bulbs.push(bm);
      const sm = new THREE.MeshStandardMaterial({ color: 0xc8ccc4, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xffd2a0, emissiveIntensity: 0 });
      shadeMats.push(sm);
      const shade = new THREE.Mesh(shadeGeo, sm); shade.position.set(x * CM, (SH_Y + SH_H / 2) * CM, z * CM); g.add(shade);
      for (const [yy, rr] of [[SH_Y, SH_B + 0.15], [SH_Y + SH_H, SH_T + 0.15]]) {
        const bind = new THREE.Mesh(new THREE.TorusGeometry(rr * CM, 0.18 * CM, 6, 48), sm);
        bind.rotation.x = Math.PI / 2; bind.position.set(x * CM, yy * CM, z * CM); g.add(bind);
      }
      // wire shade spider (top ring → lamp holder)
      for (let k = 0; k < 3; k++) {
        const b = k * Math.PI * 2 / 3, p0 = P(x + Math.cos(b) * SH_T, SH_Y + SH_H - 0.2, z + Math.sin(b) * SH_T), p1 = P(x + Math.cos(b) * 1.3, RING_H + 4.2, z + Math.sin(b) * 1.3);
        const v = new THREE.Vector3().subVectors(p1, p0), wire = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * CM, 0.06 * CM, v.length(), 4), darkBrass);
        wire.position.copy(p0).add(p1).multiplyScalar(0.5); wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(wire);
      }
      const L = new THREE.PointLight(0xffcf98, 0, 0, 2); L.position.set(x * CM, (RING_H + 7.5) * CM, z * CM); g.add(L); lights.push(L);
    }

    // cords: knot under the rose → three cords to the inner edge of the ring (between the shades), with knots above the ring
    const top = drop, canH = 6.5, knotY = top - canH - 3.5;
    const seg = (p0, p1, r, mat) => {
      const v = new THREE.Vector3().subVectors(p1, p0), len = v.length();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * CM, r * CM, len, 10, 1, true), mat);
      m.position.copy(p0).add(p1).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); return m;
    };
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 3, rr = R - BAND - 0.6, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const kn = P(x * 0.97, RING_H + 3.2, z * 0.97);
      seg(P(0, knotY, 0), kn, 0.45, rope);
      const k = new THREE.Mesh(new THREE.SphereGeometry(0.95 * CM, 14, 10), knotM); k.scale.y = 1.5; k.position.copy(kn); g.add(k);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.7 * CM, 0.15 * CM, 6, 16), darkBrass);
      hook.position.copy(P(x, RING_H + 1.2, z)); hook.rotation.y = -a; g.add(hook);
    }
    const tk = new THREE.Mesh(new THREE.SphereGeometry(1.4 * CM, 16, 12), knotM); tk.scale.y = 1.35; tk.position.copy(P(0, knotY, 0)); g.add(tk);
    seg(P(0, knotY + 1.5, 0), P(0, top - canH, 0), 0.5, rope);
    // brass cup-shaped ceiling rose
    lathe([[0, 0], [0.6, 0], [1.6, 0.4], [2.5, 1.6], [3.0, 3.4], [3.2, 5.2], [3.25, canH], [0, canH]], brass, top - canH);

    shadows(g);
    g.traverse(o => { if (o.isMesh && o.material === shadeMats[0]) o.castShadow = true; });
    g.userData.lamp = { lights, bulbs, shades: shadeMats };
    return g;
  },
};
