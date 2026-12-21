// Preferencia de pantalla completa de Windows (spec 008, data-model §1): si la app estaba a pantalla completa
// y en qué monitor. Se guarda en window-state.json, en la carpeta de datos de la app. Sin Electron dentro,
// para poder probarlo (como mpv.js); el proceso principal le pasa la ruta y los monitores.
'use strict';

const fs = require('fs');

function isNumber(n) {
  return typeof n === 'number' && isFinite(n);
}

/** Normaliza lo leído: solo acepta `fullscreen === true` y un `display` con cuatro números finitos. */
function parseState(value) {
  const fullscreen = !!value && typeof value === 'object' && value.fullscreen === true;
  if (!fullscreen) return { fullscreen: false };
  const d = value.display;
  if (d && typeof d === 'object' && isNumber(d.x) && isNumber(d.y) && isNumber(d.width) && isNumber(d.height)) {
    return { fullscreen: true, display: { x: d.x, y: d.y, width: d.width, height: d.height } };
  }
  return { fullscreen: true };
}

/** Lee el fichero. Si falta, está dañado o no tiene el formato esperado: { fullscreen: false }. Nunca lanza. */
function readState(file) {
  try {
    return parseState(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (_e) {
    return { fullscreen: false };
  }
}

/** Escribe el fichero. Si no se puede escribir, se ignora: la app no se rompe. */
function writeState(file, state) {
  try {
    fs.writeFileSync(file, JSON.stringify(parseState(state)));
  } catch (_e) {
    // Sin permiso o sin espacio: la próxima vez se abre en ventana normal.
  }
}

/**
 * Monitor en el que abrir: el que contiene el centro de `saved` o, si no hay ninguno o no se pasa `saved`,
 * el principal. `displays` y `primary` tienen la forma de screen.getAllDisplays() y getPrimaryDisplay().
 */
function pickDisplay(saved, displays, primary) {
  if (!saved) return primary;
  const cx = saved.x + saved.width / 2;
  const cy = saved.y + saved.height / 2;
  const found = (displays || []).filter((d) => {
    const b = d.bounds;
    return cx >= b.x && cx < b.x + b.width && cy >= b.y && cy < b.y + b.height;
  })[0];
  return found || primary;
}

module.exports = { readState, writeState, pickDisplay, parseState };
