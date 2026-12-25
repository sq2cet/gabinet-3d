// Konfiguracja pomieszczenia. Wszystkie wymiary w centymetrach.
// Rzut: x w prawo, y w dół (jak na arkuszu A_100). Punkty to wewnętrzne lica ścian (wymiary surowe z rzutu).
// Źródło: rzut A_100, pomieszczenie „9 Sypialnia 3” (12,74 m²) + zdjęcia z budowy.

export const ROOM = {
  name: 'Gabinet',
  note: 'Rzut A_100: 320 × 405 cm. Wysokość, okno i puszki — szacunek ze zdjęć z budowy.',
  height: 260, // brak na rzucie — od gotowej podłogi, potwierdzone przez właściciela
  // Zdjęcia z budowy pokazują strop bez wylewki i ogrzewania podłogowego: gotowa podłoga będzie ~17 cm wyżej.
  // Wysokości odczytane ze zdjęć (okno, puszki) są podane od stropu surowego i przeliczane niżej.
  screed: 17,

  // Ściana i biegnie od points[i] do points[i+1].
  points: [[0, 0], [320, 0], [320, 405], [0, 405]],
  walls: [
    { name: 'Ściana z oknem', thickness: 46.5 },      // zewnętrzna: 25 + 21,5 ocieplenia
    { name: 'Ściana zewnętrzna boczna', thickness: 46.5 },
    { name: 'Ściana od kotłowni', thickness: 25 },
    { name: 'Ściana od łazienki (z drzwiami)', thickness: 10 }, // 8 cm + tynk
  ],

  // offset = odległość od points[i] do krawędzi otworu, wzdłuż ściany
  openings: [
    {
      // Rzut: O5 150×150, hp=85. Zdjęcia: okno wysokie (~150×225), próg 15 cm nad stropem surowym —
      // po wylewce (+17) to drzwi do ogrodu bez progu. Wartości surowe (od stropu):
      id: 'okno', type: 'window', wall: 0, offset: 90, width: 150, sill: 15, height: 226,
      sashWidth: 90,      // otwierana 90, stała 60
      sashSide: 'right',  // patrząc od środka (z zewnątrz szersza część jest po lewej)
    },
    // Otwór 95 przy narożniku ze ścianą od kotłowni; zawias od strony narożnika, otwierane do pokoju.
    { id: 'drzwi', type: 'door', wall: 3, offset: 0, width: 95, height: 207, hinge: 'start' },
  ],

  // Puszki elektryczne odczytane ze zdjęć z budowy (pozycje szacunkowe; h od stropu surowego)
  electrical: [
    { wall: 3, offset: 365, h: 35, kind: 'gniazdo3' }, // potrójne przy narożniku od okna
    { wall: 0, offset: 256, h: 140, fin: true, kind: 'lacznik' },  // filarek przy oknie: światło zewnętrzne, ta sama wysokość co łącznik przy drzwiach (140 cm od gotowej podłogi)
    { wall: 0, offset: 263, h: 44, kind: 'gniazdo' },
    { wall: 2, offset: 170, h: 35, kind: 'gniazdo' },   // ściana od kotłowni
    { wall: 1, offset: 155, h: 44, kind: 'gniazdo' },   // naprzeciwko drzwi: 250 cm od narożnika od kotłowni (405 − 250)
    { wall: 3, offset: 112, h: 140, fin: true, kind: 'lacznik' },   // przy drzwiach: 120 cm od sufitu = 140 cm od gotowej podłogi
    { wall: 3, offset: 112, h: 127, fin: true, kind: 'termostat' }, // zaraz pod łącznikiem: termostat Sonoff (ogrzewanie podłogowe)
    { ceiling: true, x: 160, y: 190, kind: 'sufit' },   // wypust oświetleniowy
  ],
};

// Przeliczenie wysokości ze zdjęć na poziom gotowej podłogi
for (const o of ROOM.openings) if (o.type === 'window') {
  const top = o.sill + o.height;
  o.sill = Math.max(0, o.sill - ROOM.screed); o.height = top - ROOM.screed - o.sill;
}
for (const e of ROOM.electrical) if (!e.ceiling && !e.fin) e.h -= ROOM.screed; // fin: wysokość już od gotowej podłogi

// Rozstawienie mebli (do przesuwania myszą): x, y = środek podstawy na rzucie (cm),
// rot = obrót w stopniach (0 = front mebla patrzy w dół rzutu), elev = wysokość zawieszenia (cm).
export const LAYOUT = [
  // Meble stojące: x, y = środek na rzucie (cm), rot = obrót (°). Układ domyślny ustawiony przez właściciela.
  { id: 'biurko', type: 'biurko', x: 80, y: 149.4, rot: -180 },
  { id: 'regal', type: 'regal', x: 305, y: 50, rot: -90 },
  { id: 'krzeslo', type: 'markus', x: 87.9, y: 50.4, rot: 0 },
  // Sofa: side = strona szezlonga ('L' / 'P' patrząc od frontu), color = pokrycie (SOFA_COLORS w kanapa.js).
  { id: 'sofa', type: 'jaringsholm', x: 253, y: 291, rot: -90, side: 'P', color: 'ciemnozielony' },
  // Zegar wisi na ścianie; elev = wysokość dolnej krawędzi nad podłogą (cm).
  { id: 'zegar', type: 'zegar', x: 10, y: 240.8, rot: 90, elev: 117 },
  // Lampa wisi pod wypustem w suficie; drop = długość od sufitu do dołu obręczy (cm).
  { id: 'lampa', type: 'zyrandol', x: 160.1, y: 189.1, rot: 0, drop: 67 },
  // Sprzęt stoi na meblu-rodzicu: x, z = położenie względem środka blatu (cm), z > 0 = do frontu.
  { id: 'monitor', type: 'dell-u4924dw', parent: 'biurko', x: 21.5, z: -23.8, rot: 0 },
  { id: 'macbook', type: 'macbook-pro-16', parent: 'biurko', x: -58.6, z: -17, rot: 20 },
  { id: 'klawiatura', type: 'magic-keyboard', parent: 'biurko', x: 19.4, z: 6, rot: 0 },
];
