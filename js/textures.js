// Tekstury: drewno mebli liczone proceduralnie piksel po pikselu (słoje/katedry, włókna, pory, mikrofazy;
// mapy kolor + relief (bump) + chropowatość) oraz kafle paneli podłogowych wczytywane z assets/podlogi.
// Tu też pomocnicze zwalnianie zasobów GPU przy przebudowie modeli.
import * as THREE from 'three';

// Oznacza materiał/teksturę jako współdzieloną — disposeTree jej nie zwolni.
export function keep(x) { x.userData.keep = true; return x; }
// Zwalnia geometrie, materiały i tekstury poddrzewa (przed usunięciem go ze sceny) oraz mapy cieni świateł.
// Pomija zasoby oznaczone keep(); bierze też oryginalne materiały schowane w userData.mat0 (przekrój).
export function disposeTree(root) {
  const mats = new Set();
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [o.material, o.userData.mat0].flat()) if (m) mats.add(m);
    if (o.isLight) o.dispose?.();
  });
  for (const m of mats) {
    if (m.userData.keep) continue;
    for (const v of Object.values(m)) if (v?.isTexture && !v.userData.keep) v.dispose();
    m.dispose();
  }
}

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Szum wartości 2D; z okresem (px, py) w jednostkach siatki — do tekstur bezszwowych
function makeNoise(seed) {
  const R = rng(seed), vals = new Float32Array(256), perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) { vals[i] = R(); perm[i] = i; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const h = (i, j) => vals[perm[perm[i & 255] + (j & 255)]];
  return (x, y, px = 0, py = 0) => {
    let xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    let x1 = xi + 1, y1 = yi + 1;
    if (px) { xi = ((xi % px) + px) % px; x1 = ((x1 % px) + px) % px; }
    if (py) { yi = ((yi % py) + py) % py; y1 = ((y1 % py) + py) % py; }
    const a = h(xi, yi), b = h(x1, yi), c = h(xi, y1), d = h(x1, y1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
const fbm = (n, x, y, oct = 4, px = 0, py = 0) => {
  let s = 0, a = 0.5, f = 1, t = 0;
  for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f, px * f, py * f); t += a; a *= 0.5; f *= 2; }
  return s / t;
};

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let maxAniso = 8;
export function setAniso(a) { maxAniso = a; }
function tex(cv, srgb = true) {
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- podłogi: panele winylowe Quick-Step (Liv, Fuse) ----------
// Kafle złożone ze zdjęć próbek producenta: deski ułożone klasycznie w pas, styki przesunięte losowo.
// Liv: deska 121,92 × 18,415 cm (paczka 4,49 m² = 20 szt.); Fuse: 150 × 22,86 cm (paczka 4,115 m² = 12 szt.).
// Plik <id>.jpg — kolor (kafel size × size cm), <id>-b.jpg — relief (fugi, słoje), <id>-t.jpg — miniatura.
const LIV = { line: 'Liv', size: 294.52, plank: '121,9 × 18,4 cm' }, FUSE = { line: 'Fuse', size: 297.0, plank: '150 × 22,9 cm' };
export const FLOORS = [
  { id: 'qs-liv-country-charm-medium-brown', name: 'Country Charm Medium Brown', code: 'SGSPC20316', ...LIV },
  { id: 'qs-fuse-fall-oak-natural', name: 'Fall Oak Natural', code: 'SGMPC20325', ...FUSE },
  { id: 'qs-liv-ocean-bliss-warm-honey', name: 'Ocean Bliss Warm Honey', code: 'SGSPC20314', ...LIV },
  { id: 'qs-fuse-fall-oak-honey', name: 'Fall Oak Honey', code: 'SGMPC20323', ...FUSE },
  { id: 'qs-liv-country-charm-natural', name: 'Country Charm Natural', code: 'SGSPC20315', ...LIV },
  { id: 'qs-fuse-fall-oak-brown', name: 'Fall Oak Brown', code: 'SGMPC20324', ...FUSE },
  { id: 'qs-fuse-linen-oak-medium-natural', name: 'Linen Oak Medium Natural', code: 'SGMPC20329', ...FUSE },
  { id: 'qs-liv-satin-oak-medium-natural', name: 'Satin Oak Medium Natural', code: 'SGSPC20311', ...LIV },
];

const cache = {};
export function floorThumb(id) { return `assets/podlogi/${id}-t.jpg`; }
export function floorTexture(id) {
  if (cache[id]) return cache[id];
  const f = FLOORS.find(x => x.id === id) || FLOORS[0], ld = new THREE.TextureLoader();
  const map = ld.load(`assets/podlogi/${f.id}.jpg`), bump = ld.load(`assets/podlogi/${f.id}-b.jpg`);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; t.repeat.set(1 / f.size, 1 / f.size); }
  return (cache[id] = { map: keep(map), bump: keep(bump) });
}

// ---------- dąb bejcowany na czarno (meble) ----------
// Kafel 50 cm, bezszwowy; słoje wzdłuż osi v (pionowo na canvasie). Pory jaśniejsze (wosk/przetarcia).
let oak = null;
export function blackOak() {
  if (oak) return oak;
  const px = 1024, ppc = px / 50, n = makeNoise(42), n2 = makeNoise(43), n3 = makeNoise(44);
  const cC = canvas(px), cB = canvas(px), cR = canvas(px);
  const iC = cC.getContext('2d').createImageData(px, px), iB = cB.getContext('2d').createImageData(px, px), iR = cR.getContext('2d').createImageData(px, px);
  const K = 34; // liczba słojów na kafel (całkowita = bezszwowo)
  for (let y = 0; y < px; y++) {
    const v = y / px;
    for (let x = 0; x < px; x++) {
      const u = x / px;
      const warp = fbm(n, u * 4, v * 2, 4, 4, 2) * 2.2 + fbm(n3, u * 2, v * 1, 2, 2, 1) * 1.5;
      const r = u * K + warp * 3.2;
      const f = r - Math.floor(r);
      const late = sstep(0.55, 0.85, f) * (1 - sstep(0.92, 1, f));
      const fiber = n2(u * 90, v * 6, 90, 6) - 0.5;
      const pore = Math.max(0, n2(u * 420 + 7, v * 44 + 3, 420, 44) - 0.84) * 6.25;  // drobne kreski porów wzdłuż słojów
      const ray = Math.max(0, n3(u * 30, v * 120, 30, 120) - 0.9) * 10;          // promienie rdzeniowe dębu
      const patch = fbm(n3, u * 3, v * 3, 3, 3, 3);
      let l = 14 + late * -5 + fiber * 5 + patch * 6 + pore * 16 + ray * 5;
      const i = (y * px + x) * 4;
      iC.data[i] = l * 1.18; iC.data[i + 1] = l * 0.98; iC.data[i + 2] = l * 0.82; iC.data[i + 3] = 255;
      const b = 0.62 - pore * 0.5 - late * 0.1 + fiber * 0.12 + ray * 0.08;
      iB.data[i] = iB.data[i + 1] = iB.data[i + 2] = Math.max(0, Math.min(1, b)) * 255; iB.data[i + 3] = 255;
      const rr = 0.8 + pore * 0.2 + late * 0.04 + (patch - 0.5) * 0.08; // mat (bejca bez lakieru)
      iR.data[i] = iR.data[i + 1] = iR.data[i + 2] = Math.max(0, Math.min(1, rr)) * 255; iR.data[i + 3] = 255;
    }
  }
  cC.getContext('2d').putImageData(iC, 0, 0); cB.getContext('2d').putImageData(iB, 0, 0); cR.getContext('2d').putImageData(iR, 0, 0);
  return (oak = { map: keep(tex(cC)), bump: keep(tex(cB, false)), rough: keep(tex(cR, false)) });
}

// Tarcza zegara: posrebrzana, cyfry arabskie w stylu art déco
export function dialTexture() {
  const px = 1024, cv = canvas(px), ctx = cv.getContext('2d'), c = px / 2;
  const g = ctx.createRadialGradient(c * 0.8, c * 0.7, 20, c, c, c);
  g.addColorStop(0, '#d9d6cc'); g.addColorStop(0.7, '#b9b4a6'); g.addColorStop(1, '#8f8a7c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, px, px);
  const R = rng(9);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(80,70,50,${R() * 0.08})`; ctx.beginPath(); ctx.arc(R() * px, R() * px, R() * 14, 0, 6.28); ctx.fill(); }
  ctx.strokeStyle = 'rgba(60,55,45,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c, c, c * 0.42, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(c, c, c * 0.93, 0, 6.28); ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, c * 0.88, 0, 6.28); ctx.lineWidth = 2; ctx.stroke();
  for (let m = 0; m < 60; m++) {
    const a = m / 60 * Math.PI * 2;
    ctx.lineWidth = m % 5 ? 2 : 5;
    ctx.beginPath(); ctx.moveTo(c + Math.sin(a) * c * 0.88, c - Math.cos(a) * c * 0.88); ctx.lineTo(c + Math.sin(a) * c * 0.93, c - Math.cos(a) * c * 0.93); ctx.stroke();
  }
  ctx.fillStyle = '#141414'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 ${px * 0.12}px "Futura","Century Gothic","Avenir Next",sans-serif`;
  for (let h = 1; h <= 12; h++) {
    const a = h / 12 * Math.PI * 2;
    ctx.save(); ctx.translate(c + Math.sin(a) * c * 0.68, c - Math.cos(a) * c * 0.68); ctx.scale(0.72, 1.15);
    ctx.fillText(String(h), 0, 0); ctx.restore();
  }
  ctx.fillStyle = '#3b3b3b'; ctx.beginPath(); ctx.arc(c - c * 0.22, c + c * 0.1, c * 0.035, 0, 6.28); ctx.arc(c + c * 0.22, c + c * 0.1, c * 0.035, 0, 6.28); ctx.fill();
  return tex(cv);
}

// Mosiężne wahadło — promienisty wzór
export function sunburstTexture() {
  const px = 512, cv = canvas(px), ctx = cv.getContext('2d'), c = px / 2;
  const g = ctx.createRadialGradient(c * 0.85, c * 0.8, 10, c, c, c);
  g.addColorStop(0, '#f3d98a'); g.addColorStop(0.6, '#c9a144'); g.addColorStop(1, '#7d5f1f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, px, px);
  for (let i = 0; i < 120; i++) {
    const a = i / 120 * Math.PI * 2;
    ctx.strokeStyle = i % 2 ? 'rgba(90,60,10,0.35)' : 'rgba(255,240,190,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * c * 0.12, c + Math.sin(a) * c * 0.12); ctx.lineTo(c + Math.cos(a) * c * 0.82, c + Math.sin(a) * c * 0.82); ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2; ctx.fillStyle = '#b08a35';
    ctx.beginPath(); ctx.arc(c + Math.cos(a) * c * 0.9, c + Math.sin(a) * c * 0.9, c * 0.06, 0, 6.28); ctx.fill();
  }
  ctx.fillStyle = '#9c7a2c'; ctx.beginPath(); ctx.arc(c, c, c * 0.1, 0, 6.28); ctx.fill();
  return tex(cv);
}
