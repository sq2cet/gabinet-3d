// Furniture registry (key = type in LAYOUT). A new piece of furniture = a new module (contract in common.js) registered here.
import regal from './regal.js';
import biurko from './biurko.js';
import zegar from './zegar.js';
import { dell, macbook, keyboard } from './sprzet.js';
import markus from './krzeslo.js';
import zyrandol from './zyrandol.js'; import kanapa from './kanapa.js';

export const CATALOG = { regal, biurko, zegar, [dell.id]: dell, [macbook.id]: macbook, [keyboard.id]: keyboard, markus, zyrandol, [kanapa.id]: kanapa };
