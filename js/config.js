// Room configuration. All dimensions in centimetres.
// Plan: x to the right, y down (as on sheet A_100). Points are the inner wall faces (rough dimensions from the plan).
// Source: plan A_100, room "9 Sypialnia 3" (12.74 m²) + construction photos.

export const ROOM = {
  name: 'Gabinet',
  note: 'Rzut A_100: 320 × 405 cm. Wysokość, okno i puszki — szacunek ze zdjęć z budowy.',
  height: 260, // not on the plan; from the finished floor, confirmed by the owner
  // Construction photos show a bare slab without screed or underfloor heating: the finished floor will be ~17 cm higher.
  // Heights read from the photos (window, boxes) are measured from the bare slab and converted below.
  screed: 17,

  // Wall i runs from points[i] to points[i+1].
  points: [[0, 0], [320, 0], [320, 405], [0, 405]],
  walls: [
    { name: 'Ściana z oknem', thickness: 46.5 },      // external: 25 + 21.5 insulation
    { name: 'Ściana zewnętrzna boczna', thickness: 46.5 },
    { name: 'Ściana od kotłowni', thickness: 25 },
    { name: 'Ściana od łazienki (z drzwiami)', thickness: 10 }, // 8 cm + plaster
  ],

  // offset = distance from points[i] to the edge of the opening, along the wall
  openings: [
    {
      // Plan: O5 150×150, hp=85. Photos: tall window (~150×225), sill 15 cm above the bare slab;
      // after screed (+17) it becomes a garden door without a threshold. Raw values (from the slab):
      id: 'okno', type: 'window', wall: 0, offset: 90, width: 150, sill: 15, height: 226,
      sashWidth: 90,      // opening 90, fixed 60
      sashSide: 'right',  // seen from inside (from outside the wider part is on the left)
    },
    // 95 cm opening by the corner with the boiler-room wall; hinge on the corner side, opens into the room.
    { id: 'drzwi', type: 'door', wall: 3, offset: 0, width: 95, height: 207, hinge: 'start' },
  ],

  // Electrical boxes read from construction photos (approximate positions; h from the bare slab)
  electrical: [
    { wall: 3, offset: 365, h: 35, kind: 'gniazdo3' }, // triple, by the corner near the window
    { wall: 0, offset: 256, h: 140, fin: true, kind: 'lacznik' },  // pier by the window: outdoor light, same height as the switch by the door (140 cm from the finished floor)
    { wall: 0, offset: 263, h: 44, kind: 'gniazdo' },
    { wall: 2, offset: 170, h: 35, kind: 'gniazdo' },   // boiler-room wall
    { wall: 1, offset: 155, h: 44, kind: 'gniazdo' },   // opposite the door: 250 cm from the boiler-room corner (405 − 250)
    { wall: 3, offset: 112, h: 140, fin: true, kind: 'lacznik' },   // by the door: 120 cm from the ceiling = 140 cm from the finished floor
    { wall: 3, offset: 112, h: 127, fin: true, kind: 'termostat' }, // right below the switch: Sonoff thermostat (underfloor heating)
    { ceiling: true, x: 160, y: 190, kind: 'sufit' },   // ceiling light outlet
  ],
};

// Convert photo-based heights to the finished-floor level
for (const o of ROOM.openings) if (o.type === 'window') {
  const top = o.sill + o.height;
  o.sill = Math.max(0, o.sill - ROOM.screed); o.height = top - ROOM.screed - o.sill;
}
for (const e of ROOM.electrical) if (!e.ceiling && !e.fin) e.h -= ROOM.screed; // fin: height already measured from the finished floor

// Furniture layout (drag with the mouse): x, y = base centre on the plan (cm),
// rot = rotation in degrees (0 = furniture front faces down the plan), elev = mounting height (cm).
export const LAYOUT = [
  // Standing furniture: x, y = centre on the plan (cm), rot = rotation (°). Default layout set by the owner.
  { id: 'biurko', type: 'biurko', x: 80, y: 149.4, rot: -180 },
  { id: 'regal', type: 'regal', x: 305, y: 50, rot: -90 },
  { id: 'krzeslo', type: 'markus', x: 87.9, y: 50.4, rot: 0 },
  // Sofa: side = chaise side ('L' / 'P' seen from the front), color = upholstery (SOFA_COLORS in kanapa.js).
  { id: 'sofa', type: 'jaringsholm', x: 253, y: 291, rot: -90, side: 'P', color: 'ciemnozielony' },
  // The clock hangs on the wall; elev = height of its bottom edge above the floor (cm).
  { id: 'zegar', type: 'zegar', x: 10, y: 240.8, rot: 90, elev: 117 },
  // The lamp hangs from the ceiling outlet; drop = length from the ceiling to the bottom of the ring (cm).
  { id: 'lampa', type: 'zyrandol', x: 160.1, y: 189.1, rot: 0, drop: 67 },
  // Equipment sits on a parent piece of furniture: x, z = position relative to the desktop centre (cm), z > 0 = towards the front.
  { id: 'monitor', type: 'dell-u4924dw', parent: 'biurko', x: 21.5, z: -23.8, rot: 0 },
  { id: 'macbook', type: 'macbook-pro-16', parent: 'biurko', x: -58.6, z: -17, rot: 20 },
  { id: 'klawiatura', type: 'magic-keyboard', parent: 'biurko', x: 19.4, z: 6, rot: 0 },
];
