// Rejestr mebli (klucz = type w LAYOUT). Nowy mebel = nowy moduł (kontrakt w common.js) dopisany tutaj.
import regal from './regal.js';
import biurko from './biurko.js';
import zegar from './zegar.js';
import { dell, macbook, keyboard } from './sprzet.js';
import markus from './krzeslo.js';
import zyrandol from './zyrandol.js'; import kanapa from './kanapa.js';

export const CATALOG = { regal, biurko, zegar, [dell.id]: dell, [macbook.id]: macbook, [keyboard.id]: keyboard, markus, zyrandol, [kanapa.id]: kanapa };
