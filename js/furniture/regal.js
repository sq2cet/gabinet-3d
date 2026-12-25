// Bookcase with cabinet — oak stained black. 100 × 30 × 180 cm (W × D × H).
// Heights measured on the photo with perspective correction (converging verticals):
// feet 10, cabinet top 91, shelves 121 and 146, upper niche opening up to 175.
import * as THREE from 'three';
import { CM, mats, box, rod, frame, bailPull, escutcheon, shadows, joint, slidingGlass } from './common.js';

export default {
  id: 'regal',
  name: 'Regał z szafką',
  dims: { w: 100, d: 30, h: 180 },
  build(p = {}) {
    const { w = 100, d = 30, h = 180 } = p;
    const m = mats(), g = new THREE.Group();
    const W = w / 2, F = d / 2, S = 3.5; // half width, front face, side thickness
    const foot = 10, ledge = 91, shelves = [121, 146], top = 176;

    // feet — blocks set back from the edge
    for (const sx of [-1, 1]) box(g, 8, foot, 24, sx * (W - 12), foot / 2, 0, m.wood, { r: 0.6 });
    // carcass
    for (const sx of [-1, 1]) box(g, S, top - foot, d, sx * (W - S / 2), (top + foot) / 2, 0, m.wood, { r: 0.5 });
    box(g, w - 2 * S, 2.5, d - 1, 0, foot + 1.25, -0.5, m.wood);
    box(g, w - 2 * S, top - foot, 0.8, 0, (top + foot) / 2, -F + 0.4, m.inner);
    // top crown with a rounded edge
    box(g, w, 4.2, d + 1, 0, top + 2.1 - 0.2, 0.5, m.wood, { r: 1.4, along: 'u' });
    // cabinet top — protruding, rounded, with a distressed edge
    box(g, w - 2 * S + 0.4, 3, d + 1.2, 0, ledge - 1.5, 0.6, m.wood, { r: 1.3, along: 'u' });
    rod(g, w - 2 * S, 1.25, 0, ledge - 1.5, F + 1.15, 'x', m.worn);
    rod(g, w - 2 * S - 2, 0.7, 0, ledge - 3.6, F + 0.6, 'x', m.wood);
    // shelves — set back from the front
    for (const y of shelves) box(g, w - 2 * S, 2, d - 5, 0, y - 1, -2.5, m.wood, { r: 0.4, along: 'u' });

    // front frame of the upper niche (moulding)
    frame(g, 0, (ledge + top) / 2 + 0.5, w, top - ledge - 1, 4.6, 2.2, F + 0.4, m.wood, 0.95);
    // cabinet frame
    frame(g, 0, (foot + ledge - 3) / 2, w, ledge - 3 - foot, 4.6, 2.2, F + 0.4, m.wood, 0.95);

    // doors — two equal halves (the difference in the photo is perspective); hinges on the outer edges
    const dx0 = -W + 4.6, dx1 = W - 4.6, dy0 = foot + 4.6, dy1 = ledge - 3 - 4.6;
    const dw = (dx1 - dx0 - 0.6) / 2, dh = dy1 - dy0 - 0.6, dz = F + 0.3, dy = (dy0 + dy1) / 2;
    for (const s of [-1, 1]) {
      const cx = s * (dw / 2 + 0.3), hx = s * (dw + 0.3);
      const door = joint(g, hx, dy, dz + 1, { key: s < 0 ? 'lewe' : 'prawe', dir: -s, s: 1, max: 110 });
      box(door, dw, dh, 2, cx - hx, 0, -1, m.wood, { r: 0.5 });
      // escutcheon closer to the gap, pull further out
      escutcheon(door, s * 2.6 - hx, 45 - dy, 0, m.bronze, m.keyhole);
      bailPull(door, s * 6.2 - hx, 45 - dy, 0, 5, true, m.bronze);
      for (const hy of [dy1 - 9, dy0 + 9]) box(g, 1.2, 6, 0.3, hx, hy, dz + 1.05, m.brass); // hinges (visible flat straps)
    }
    // cabinet interior (photo): two full-width shelves dividing it into three equal parts
    const in0 = foot + 2.5, in1 = ledge - 3, sp = (in1 - in0) / 3;
    for (const k of [1, 2]) box(g, w - 2 * S, 1.8, d - 6, 0, in0 + k * sp - 0.9, -2, m.wood, { r: 0.3, along: 'u' });

    // two sliding glass panes in the upper niche, slightly overlapping (back — left, front — right)
    slidingGlass(g, -W + S, W - S, ledge + 0.1, top - 0.3, F - 1.5, m);
    return shadows(g);
  },
};
