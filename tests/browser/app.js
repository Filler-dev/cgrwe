import { vi } from "vitest";
import "../../src/styles/global.css";
import "../../src/components/icon/icon.js";
import "../../src/components/contrast-grid/contrast-grid.js";
import "../../src/components/palettes/palettes.js";
import "../../src/components/shared-palette/shared-palette.js";
import "../../src/components/export/export.js";
import "../../src/components/color-form/color-form.js";
import "../../src/components/preferences/preferences.js";
import { setLanguage } from "../../src/shared/i18n.js";
import preferences from "../../src/components/preferences/preferences.html?raw";
import palettes from "../../src/components/palettes/palettes.html?raw";
import sharedPalette from "../../src/components/shared-palette/shared-palette.html?raw";
import exportMarkup from "../../src/components/export/export.html?raw";
import colorForm from "../../src/components/color-form/color-form.html?raw";
import contrastGrid from "../../src/components/contrast-grid/contrast-grid.html?raw";

export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];
export const textarea = () => qs("#cg-color-form__foreground-colors");

// Before each test, so no test depends on what an earlier one left behind.
// Replacing the elements disconnects the old ones, which drops their listeners.
export function mountApp() {
  // The form mirrors its state into the URL, which would navigate the test frame.
  if (!vi.isMockFunction(history.replaceState)) {
    vi.spyOn(history, "replaceState").mockImplementation(() => {});
  }

  // As in the built page, where the markup is written in before the scripts run.
  document.body.innerHTML =
    `<cg-preferences>${preferences}</cg-preferences><cg-shared-palette>${sharedPalette}</cg-shared-palette><cg-color-form>${colorForm}</cg-color-form><cg-palettes>${palettes}</cg-palettes><cg-export>${exportMarkup}</cg-export><cg-contrast-grid>${contrastGrid}</cg-contrast-grid>`;
  setLanguage("en");
  qs("cg-color-form").start();
}

export function enterColors(text) {
  textarea().value = text;
  textarea().dispatchEvent(new Event("input"));
}

export function rowHexes() {
  return qsa(".cg-contrast-grid__key-swatch--background").map((s) => s.dataset.hex);
}

export function tileElement(background, foreground) {
  return qs(
    `.cg-contrast-grid__tile[data-background="${background}"][data-foreground="${foreground}"]`,
  );
}

export function tile(background, foreground) {
  const element = tileElement(background, foreground);
  return {
    ratio: qs(".cg-contrast-grid__contrast-ratio", element).textContent,
    level: qs(".cg-contrast-grid__level-badge", element).textContent,
    visible: element.style.display !== "none",
  };
}
