import { EVENTS, emit } from "../../shared/events.js";
import { load, save } from "../../shared/storage.js";
import { toQuery } from "../color-form/url-state.js";

export const PALETTES_KEY = "cg-palettes";

// Names are unique, whatever their case.
export const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// Compared as in the address, which leaves out the # of hex colors.
const colorQuery = ({ foreground, background }) => toQuery({ foreground, background });
export const sameColors = (a, b) => colorQuery(a) === colorQuery(b);

// "Brand", or "Brand 2" and so on if there already is one.
export function freeName(name, palettes) {
  let free = name;
  for (let i = 2; palettes.some((palette) => sameName(palette.name, free)); i++) {
    free = `${name} ${i}`;
  }
  return free;
}

const isPalette = (entry) =>
  ["name", "foreground", "background"].every((key) => typeof entry?.[key] === "string");

// Each palette is { name, foreground, background }, with the text of the two color fields.
export function loadPalettes() {
  try {
    const stored = JSON.parse(load(PALETTES_KEY));
    return Array.isArray(stored) ? stored.filter(isPalette) : [];
  } catch {
    return [];
  }
}

// False if the browser blocks its storage or the storage is full. `source` is the calling
// component, so it can tell its own change from others.
export function savePalettes(palettes, source) {
  const saved = save(PALETTES_KEY, palettes.length > 0 ? JSON.stringify(palettes) : null);
  if (saved) {
    emit(EVENTS.palettesChanged, source);
  }
  return saved;
}
