// Double-pedestal executive desk — oak stained black. 160 × 90 × 72 cm.
// Front (from the photo, perspective-corrected): pedestals ~50 cm, knee hole ~55 cm, top ~4.5 cm with a rounded
// and distressed edge, drawer above the knee hole, ~7 cm block feet, framed doors, brass bail pulls.
// Behind the front doors (interior photos): two pull-out tray drawers — low front, tall sides
// with a large front radius, on runner strips; below them open space down to the pedestal floor.
// Centre drawer: plain dovetailed front, shield escutcheon, art deco pull, lengthwise divider.
// Back (per description): a ~30 cm deep band. 2/3 of the width is an open bookcase with no vertical divider
// (behind the left pedestal and the knee hole), 1/3 — a shallow cabinet with doors like the front (behind the right pedestal).
// Left/right as seen by the person sitting at the desk.
import * as THREE from 'three';
import { CM, mats, box, frame, bailPull, escutcheon, scaleUV, shadows, joint, decoPull, shieldEscutcheon, slidingGlass } from './common.js';

export default {
  id: 'biurko',
  name: 'Biurko gabinetowe',
  dims: { w: 160, d: 90, h: 72 },
  surface: 72, // desktop height — devices are placed here
  // collision boxes (cm): pedestals, top, bookcase behind the knee hole — the knee hole itself stays free
  collide: [
    { x: -52, z: 0, w: 51, d: 85, y0: 0, y1: 72 },
    { x: 52, z: 0, w: 51, d: 85, y0: 0, y1: 72 },
    { x: 0, z: 0, w: 160, d: 90, y0: 55, y1: 72 },
    { x: 0, z: -27.5, w: 54, d: 30, y0: 0, y1: 72 },
  ],
  build(p = {}) {
    const { w = 160, d = 90, h = 72 } = p;
    const m = mats(), g = new THREE.Group();
    const T = 4.5, over = 3, BW = w - 2 * over, BD = d - 2 * over, F = BD / 2;
    const foot = 7, top0 = h - T, ped = 50, rail = 3.2, kw = BW - 2 * ped, bkD = 30, bkTop = 54;
    const pedTop = top0 - rail, zPart = -F + bkD; // divider between the front part and the back band

    // top: rounded rectangle with a rounded edge
    const r = 5, sx = w / 2 * CM, sz = d / 2 * CM, rc = r * CM, sh = new THREE.Shape();
    sh.moveTo(-sx + rc, -sz); sh.lineTo(sx - rc, -sz); sh.quadraticCurveTo(sx, -sz, sx, -sz + rc);
    sh.lineTo(sx, sz - rc); sh.quadraticCurveTo(sx, sz, sx - rc, sz); sh.lineTo(-sx + rc, sz);
    sh.quadraticCurveTo(-sx, sz, -sx, sz - rc); sh.lineTo(-sx, -sz + rc); sh.quadraticCurveTo(-sx, -sz, -sx + rc, -sz);
    const bev = 1.6 * CM;
    const tg = new THREE.ExtrudeGeometry(sh, { depth: T * CM - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 10 });
    scaleUV(tg, 2);
    tg.rotateX(-Math.PI / 2);
    const topMesh = new THREE.Mesh(tg, [m.wood, m.edge]);
    topMesh.scale.set((w - 3.2) / w, 1, (d - 3.2) / d);
    topMesh.position.y = (top0 + 1.6) * CM;
    g.add(topMesh);

    // framed door with hardware — frame on the front face z = F of `grp`, leaf hinged on the desk's outer side
    const cabinetFace = (grp, cx, key) => {
      const s = Math.sign(cx);
      frame(grp, cx, (foot + pedTop) / 2, ped, pedTop - foot, 4.2, 2, F + 0.4, m.wood, 0.9);
      const dwid = ped - 8.4 - 0.6, dh = pedTop - foot - 8.4 - 0.6, dy = (foot + pedTop) / 2;
      const hx = cx + s * dwid / 2, zf = F + 1.3;
      const door = joint(grp, hx, dy, zf, { key, dir: -s, s: 1, max: 105 });
      box(door, dwid, dh, 1.8, cx - hx, 0, F + 0.4 - zf, m.wood, { r: 0.4 });
      frame(door, cx - hx, 0, dwid - 1, dh - 1, 2.2, 1.2, F + 1.6 - zf, m.wood, 0.55);
      const inner = cx - s * (dwid / 2 - 3.2); // escutcheon near the edge facing the desk centre, pull further out
      escutcheon(door, inner - hx, 40 - dy, 0, m.bronze, m.keyhole);
      bailPull(door, inner + s * 3.6 - hx, 40 - dy, 0, 6.5, true, m.bronze);
    };

    // tray drawer behind the door. Frame opening: width ped − 2·4.2 = 41.6; height foot+4.2 … pedTop−4.2.
    // y0 — tray bottom, hs — side height, hf — front height, r — front radius of the side
    const tw = ped - 2 * 4.2 - 1, dd = 46, zf = F - 1.6; // width, depth, front face (behind the door)
    const sideGeo = {};
    const sideProfile = (hs, r) => {
      const k = hs + '/' + r; if (sideGeo[k]) return sideGeo[k];
      const sh = new THREE.Shape(), c = CM;
      sh.moveTo(0, 0); sh.lineTo(dd * c, 0); sh.lineTo(dd * c, hs * c); sh.lineTo(r * c, hs * c);
      sh.absarc(r * c, (hs - r) * c, r * c, Math.PI / 2, Math.PI, false); sh.lineTo(0, 0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.4 * c, bevelEnabled: true, bevelThickness: 0.15 * c, bevelSize: 0.15 * c, bevelSegments: 2, curveSegments: 14 });
      scaleUV(geo, 2); geo.translate(0, 0, -0.7 * c); geo.rotateY(Math.PI / 2); // profile: x → −z (inward), extrusion → x
      return (sideGeo[k] = geo);
    };
    const innerDrawer = (cx, y0, hs, hf, r, key) => {
      const j = joint(g, 0, 0, 0, { key, slide: true, max: 36 });
      const sx = tw / 2 - 0.85;
      for (const e of [-1, 1]) {
        const side = new THREE.Mesh(sideProfile(hs, r), m.wood);
        side.position.set((cx + e * sx) * CM, y0 * CM, zf * CM); j.add(side);
        // runner strip on the pedestal side, under the tray side
        box(g, 3.2, 1.4, dd - 4, cx + e * (ped / 2 - 2.5 - 1.6), y0 - 0.7, zf - dd / 2 - 1, m.wood);
      }
      // low front between the sides, with a lip 1.2 cm below the bottom
      box(j, tw - 3.4, hf + 1.2, 1.8, cx, y0 + (hf - 1.2) / 2, zf - 0.9, m.wood, { r: 0.6, along: 'u' });
      box(j, tw - 3.4, hs - 1, 1.2, cx, y0 + (hs - 1) / 2, zf - dd + 0.6, m.wood, { along: 'u' }); // back
      box(j, tw - 3.4, 0.6, dd - 2.4, cx, y0 + 0.5, zf - dd / 2 - 0.3, m.inner); // bottom
    };

    for (const s of [-1, 1]) {
      const cx = s * (BW / 2 - ped / 2);
      for (const fx of [-1, 1]) for (const fz of [-1, 1])
        box(g, 8, foot, 12, cx + fx * (ped / 2 - 8), foot / 2, fz * (F - 9), m.wood, { r: 0.5 });
      // pedestal sides and floor; left pedestal: knee-hole side only in the front part (the bookcase continues behind)
      for (const e of [-1, 1]) {
        const xx = cx + e * (ped / 2 - 1.25);
        if (s < 0 && e > 0) box(g, 2.5, pedTop - foot, F - zPart, xx, (foot + pedTop) / 2, (F + zPart) / 2, m.wood, { r: 0.5 });
        else box(g, 2.5, pedTop - foot, BD, xx, (foot + pedTop) / 2, 0, m.wood, { r: 0.5 });
      }
      // floor; left pedestal — front part only (the bookcase floor runs continuously at the back)
      if (s < 0) box(g, ped - 5, 2, (BD - 1) / 2 - zPart, cx, foot + 1, (zPart + (BD - 1) / 2) / 2, m.wood);
      else box(g, ped - 5, 2, BD - 1, cx, foot + 1, 0, m.wood);
      // divider: drawers in front | bookcase or shallow cabinet at the back
      // left pedestal: divider reaches the bookcase wall (no gap where the side was removed)
      if (s < 0) box(g, ped - 2.5, pedTop - bkTop, 1.8, cx + 1.25, (bkTop + pedTop) / 2, zPart + 0.9, m.wood, { along: 'u' }); // above the bookcase; below it the continuous bookcase wall
      else box(g, ped - 5, pedTop - foot - 2, 1.6, cx, (foot + 2 + pedTop) / 2, zPart, m.wood, { along: 'u' });
      // rail under the top
      box(g, ped + 1, rail, BD + 0.6, cx, top0 - rail / 2, 0, m.wood, { r: 1.2, along: 'u' });
      cabinetFace(g, cx, s < 0 ? 'lewe' : 'prawe');
      // trays: upper one shallower, right below the frame, lower one deeper; free space below down to the floor
      innerDrawer(cx, 46, 13, 5, 7, (s < 0 ? 'lewe' : 'prawe') + '-gora');
      innerDrawer(cx, 26, 17, 7, 9, (s < 0 ? 'lewe' : 'prawe') + '-dol');
      // sides: moulded panels
      const px = s * (BW / 2 + 0.35), y0 = foot + 3, y1 = pedTop - 3;
      box(g, 0.9, y1 - y0, 2.5, px, (y0 + y1) / 2, F - 6, m.wood, { r: 0.4 });
      box(g, 0.9, y1 - y0, 2.5, px, (y0 + y1) / 2, -F + 6, m.wood, { r: 0.4 });
      box(g, 0.9, 2.5, BD - 12, px, y0 + 1.25, 0, m.wood, { r: 0.4, along: 'u' });
      box(g, 0.9, 2.5, BD - 12, px, y1 - 1.25, 0, m.wood, { r: 0.4, along: 'u' });
    }
    // shallow back cabinet (behind the sitter's right pedestal): shelf
    const rxG = BW / 2 - ped / 2;
    box(g, ped - 5, 1.8, bkD - 4, rxG, 31, -F + bkD / 2 - 0.5, m.wood, { r: 0.3, along: 'u' });

    // drawer above the knee hole — pull-out. Plain front, dovetailed to the sides (sides flush with the front ends).
    const dr0 = 56, dr1 = top0;
    box(g, kw + 0.4, 2, BD - 2, 0, dr0 - 1, -1, m.wood, { along: 'u' });
    const kd = joint(g, 0, 0, 0, { key: 'szuflada', slide: true, max: 38 });
    const fh = dr1 - dr0 - 0.8, fy = (dr0 + dr1) / 2, fw = kw - 1;
    box(kd, fw, fh, 2.2, 0, fy, F - 0.3, m.wood, { r: 0.25, along: 'u' });
    // hardware matching the rest (patinated bronze), not silver
    shieldEscutcheon(kd, 0, dr1 - 5.4, F + 0.8, m.bronze, m.keyhole);
    decoPull(kd, 0, dr0 + 3.4, F + 0.8, 9, m.bronze);
    {
      const dd = 46, bh = fh - 1, by = dr0 + 0.4 + bh / 2, zb = F - 1.4, zc = zb - dd / 2;
      for (const e of [-1, 1]) box(kd, 1.4, bh, dd, e * (fw / 2 - 0.7), by, zc, m.wood, { r: 0.2 }); // sides flush with the front
      box(kd, fw - 2.8, bh, 1.4, 0, by, zb - dd + 0.7, m.wood, { along: 'u' }); // back
      box(kd, fw - 2.8, 0.6, dd, 0, dr0 + 0.7, zc, m.inner); // bottom
      box(kd, 1, bh - 2.5, dd - 2.8, 9, dr0 + 1 + (bh - 2.5) / 2, zc, m.wood); // lengthwise divider
    }

    // back bookcase: floor under the knee hole, wall on the leg side, one continuous shelf (no vertical divider)
    const sx0 = -BW / 2 + 2.5, sx1 = kw / 2;
    box(g, sx1 - sx0, 2, bkD, (sx0 + sx1) / 2, foot + 1, -F + bkD / 2, m.wood, { along: 'u' }); // floor running continuously side to side
    box(g, sx1 - sx0, bkTop - foot, 1.8, (sx0 + sx1) / 2, (foot + bkTop) / 2, zPart + 0.9, m.wood, { along: 'u' }); // bookcase wall — a single board across the full width
    box(g, sx1 - sx0, 1.8, bkD - 6, (sx0 + sx1) / 2, 31, -F + 5 + (bkD - 6) / 2, m.wood, { r: 0.3, along: 'u' }); // shelf set back behind the glass runners

    // back — in a frame rotated by 180° (front face z = F is the back of the desk, x mirrored)
    const bk = new THREE.Group(); bk.rotation.y = Math.PI; g.add(bk);
    const rx = -(BW / 2 - ped / 2); // sitter's right pedestal, seen from the back
    cabinetFace(bk, rx, 'tyl');
    const x0 = -kw / 2, x1 = BW / 2; // bookcase (in the back frame)
    frame(bk, (x0 + x1) / 2, (foot + bkTop) / 2, x1 - x0, bkTop - foot, 4.2, 2, F + 0.4, m.wood, 0.9);
    box(bk, x1 - x0, top0 - bkTop, 2, (x0 + x1) / 2, (bkTop + top0) / 2, F + 0.2, m.wood, { r: 0.5, along: 'u' }); // apron above the shelves
    // two sliding glass panes, slightly overlapping — edges hidden behind the frame
    slidingGlass(bk, x0 + 2.5, x1 - 2.5, foot + 2.1, bkTop - 0.2, F - 1.4, m);

    return shadows(g);
  },
};
