export const EVENTS = {
  colorsChanged: "cg.colorsChanged",
  hiddenLevelsChanged: "cg.hiddenLevelsChanged",
  tileSizeChanged: "cg.tileSizeChanged",
  removeColor: "cg.removeColor",
  suggestColor: "cg.suggestColor",
  foregroundSorted: "cg.foregroundSorted",
  backgroundSorted: "cg.backgroundSorted",
  languageChanged: "cg.languageChanged",
  applyPalette: "cg.applyPalette",
  // The page was opened from the link of a palette.
  paletteShared: "cg.paletteShared",
  // That palette is among the saved ones, so the address no longer has to offer it.
  sharedPaletteKept: "cg.sharedPaletteKept",
  // The saved palettes, with the component that changed them.
  palettesChanged: "cg.palettesChanged",
  // Has the form pass on an edit still waiting for its debounce, before the event returns.
  flushEdits: "cg.flushEdits",
};

export function emit(name, ...args) {
  document.dispatchEvent(new CustomEvent(name, { detail: args }));
}

export function on(name, handler, options) {
  document.addEventListener(name, (event) => handler(...(event.detail ?? [])), options);
}
