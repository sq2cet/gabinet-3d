# Gabinet 3D

An interactive 3D model of a home office (room 320 × 405 cm, 260 cm high) that runs in the browser, built with Three.js.
You can orbit and zoom the view, rearrange the furniture, and open cabinet doors, drawers, sliding glass, the laptop lid,
the room door and the window by dragging them. Wall colours, flooring, the door, the terrace and the lighting (sun
position by date and time of day) are set in the side panel.

The user interface is in Polish.

**Live:** https://sq2cet.github.io/gabinet-3d/

## Running locally

The site is plain static files: nothing to install, no build step. ES modules need an HTTP server
(opening `index.html` via `file://` will not work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Three.js 0.160 is loaded from the jsDelivr CDN through the `importmap` in `index.html`, so an internet connection is required.
The folder can be served from any static host (e.g. GitHub Pages).

Settings and the furniture layout are saved in the browser's `localStorage`, so every visitor has their own layout.
The "Kopiuj układ (JSON)" button copies the current layout to the clipboard so it can be shared.

## Controls

| Action | How |
|---|---|
| Orbit the view | drag the background |
| Zoom | mouse wheel |
| Pan | right mouse button |
| Move a piece of furniture | drag it |
| Rotate a piece of furniture | right button / Ctrl + drag, the orange ring, keys R (90°), Q/E (15°) |
| Doors, drawers, glass, sofa bed | drag the part |

Furniture cannot pass through walls or other furniture; moving parts stop at the first obstacle,
and the room door's stop angle takes both walls and furniture into account.

## Structure

```
index.html              page, styles, importmap
js/config.js            room geometry (plan, openings, electrical fixtures) and the default furniture layout, in cm
js/room.js              walls, floor, ceiling, door, window, skirting, sockets; cutaway (hiding walls facing the camera)
js/outside.js           the world outside the window (terrace, lawn, meadow, forest, sky) and the corridor behind the door
js/textures.js          wood textures (procedural) and floor panel tiles; GPU resource disposal helpers
js/app.js               scene, state, settings panel, collisions, dragging, lighting and the sun
js/furniture/common.js  shared materials and geometry helpers; the furniture module contract
js/furniture/*.js       one module per piece of furniture, registered in index.js
assets/podlogi/         vinyl floor tiles (colour, bump, thumbnail)
assets/taras/           terrace decking tiles
```

Units: the configuration is in centimetres, the scene in metres (`CM = 0.01`). Plan coordinates: x to the right,
y into the room (= the scene's z axis). The window wall lies at z = 0 and faces north.

## Adding a piece of furniture

1. Create `js/furniture/<name>.js` exporting `{ id, name, dims: { w, d, h }, build(params) }`.
   `build` returns a `THREE.Group` whose origin is the centre of the base on the floor, front facing +z, in metres.
   The optional fields (`collide`, `variants`, `actions`, `wall`, `ceiling`, `surface`) are documented at the top of
   `js/furniture/common.js`.
2. Add it to `CATALOG` in `js/furniture/index.js`.
3. Add an entry to `LAYOUT` in `js/config.js` (position in cm, rotation in degrees).

## Data sources

- IKEA furniture dimensions (MARKUS, JÄRINGSHOLM): IKEA product pages and assembly instructions; missing dimensions
  were estimated from photos (noted in each module's header).
- Dell U4924DW monitor, MacBook Pro 16", Magic Keyboard: manufacturer specifications.
- Floor tiles (Quick-Step vinyl, Liv and Fuse collections) and terrace boards (Liderwood) were prepared from the
  manufacturers' product photos; product names belong to their respective owners.
