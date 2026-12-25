# Gabinet 3D

Interaktywny model 3D gabinetu (pokój 320 × 405 cm, wysokość 260 cm) w przeglądarce, zbudowany na Three.js.
Widok można obracać i przybliżać, meble przestawiać, a drzwiczki, szuflady, szyby, klapę laptopa,
drzwi i okno otwierać przeciąganiem myszą. Kolory ścian, podłogi, drzwi, taras i oświetlenie (pozycja słońca
wg daty i godziny) ustawia się w panelu z prawej.

## Uruchomienie

Strona to statyczne pliki — bez instalacji i bez budowania. Moduły ES wymagają serwera HTTP
(nie zadziała z `file://`):

```sh
python3 -m http.server 8000
# potem otwórz http://localhost:8000
```

Three.js 0.160 ładuje się z CDN (jsDelivr) przez `importmap` w `index.html`, więc potrzebny jest internet.
Można też wystawić katalog na dowolnym hostingu statycznym (np. GitHub Pages).

Ustawienia i układ mebli zapisują się w `localStorage` przeglądarki — każdy odwiedzający ma własny układ.
Przycisk „Kopiuj układ (JSON)” pozwala go przesłać dalej.

## Sterowanie

| Akcja | Jak |
|---|---|
| Obrót widoku | przeciągnij tło |
| Zoom | kółko myszy |
| Przesuw widoku | prawy przycisk |
| Przestawienie mebla | przeciągnij mebel |
| Obrót mebla | prawy przycisk / Ctrl + przeciąganie, pomarańczowy pierścień, klawisze R (90°), Q/E (15°) |
| Drzwiczki, szuflady, szyby, sofa | przeciągnij element |

Meble nie wchodzą w ściany ani w siebie nawzajem; elementy ruchome zatrzymują się na przeszkodzie,
a odbojnik drzwi pokoju uwzględnia ściany i meble.

## Struktura

```
index.html              strona, style, importmap
js/config.js            geometria pokoju (rzut, otwory, osprzęt) i domyślny układ mebli — wymiary w cm
js/room.js              ściany, podłoga, sufit, drzwi, okno, listwy, gniazdka; przekrój (ukrywanie ścian)
js/outside.js           świat za oknem (taras, trawnik, łąka, las, niebo) i korytarz za drzwiami
js/textures.js          tekstury drewna (proceduralne) i paneli podłogowych
js/app.js               scena, stan, panel ustawień, kolizje, przeciąganie, oświetlenie i słońce
js/furniture/common.js  wspólne materiały i pomocnicze bryły; kontrakt modułu mebla
js/furniture/*.js       po jednym module na mebel, rejestr w index.js
assets/podlogi/         kafle paneli winylowych (kolor, relief, miniatura)
assets/taras/           kafle desek tarasowych
```

Jednostki: konfiguracja w centymetrach, scena w metrach (`CM = 0.01`). Rzut: x w prawo, y w głąb
(= oś z sceny). Ściana z oknem leży na z = 0 i jest skierowana na północ.

## Dodanie mebla

1. Utwórz `js/furniture/<nazwa>.js` eksportujący `{ id, name, dims: { w, d, h }, build(params) }`.
   `build` zwraca `THREE.Group` z początkiem w środku podstawy na podłodze, frontem w stronę +z, w metrach.
   Opcjonalne pola (`collide`, `variants`, `actions`, `wall`, `ceiling`, `surface`) opisuje nagłówek
   `js/furniture/common.js`.
2. Dopisz go do `CATALOG` w `js/furniture/index.js`.
3. Dodaj wpis do `LAYOUT` w `js/config.js` (położenie w cm, obrót w stopniach).

## Źródła danych

- Wymiary mebli IKEA (MARKUS, JÄRINGSHOLM) — strony produktów i instrukcje montażu IKEA; brakujące wymiary
  oszacowane ze zdjęć (opisane w nagłówkach modułów).
- Monitor Dell U4924DW, MacBook Pro 16", Magic Keyboard — specyfikacje producentów.
- Kafle podłóg (winyl Quick-Step, kolekcje Liv i Fuse) i desek tarasowych (Liderwood) przygotowane na podstawie zdjęć produktów
  producentów; nazwy produktów należą do ich właścicieli.
