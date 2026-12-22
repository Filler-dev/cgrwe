import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { MESSAGES } from "../../src/shared/messages.js";
import { preferredLanguage } from "../../src/shared/i18n.js";
import { enterColors, mountApp, qs, qsa, rowHexes, tile } from "./app.js";

const root = document.documentElement;
const option = (name, value) => qs(`[name="cg-${name}"][value="${value}"]`);

function reset() {
  localStorage.clear();
  delete root.dataset.theme;
}

beforeEach(() => {
  reset();
  mountApp();
});
afterEach(reset);

describe("theme", () => {
  test("follows the system by default", () => {
    expect(option("theme", "system").checked).toBe(true);
    expect(getComputedStyle(root).colorScheme).toBe("light dark");
  });

  test.each([
    ["light", "rgb(255, 255, 255)"],
    ["dark", "rgb(30, 30, 30)"],
  ])("%s overrides the system and is kept", (theme, background) => {
    option("theme", theme).click();
    expect(getComputedStyle(document.body).backgroundColor).toBe(background);

    mountApp();
    expect(option("theme", theme).checked).toBe(true);
  });

  test("system drops the saved choice", () => {
    option("theme", "dark").click();
    option("theme", "system").click();
    expect(localStorage.getItem("cg-theme")).toBeNull();
    expect(root.dataset.theme).toBeUndefined();
  });
});

describe("language", () => {
  test("switches fixed texts, the grid and open messages, and back", async () => {
    enterColors("#FFFFFF\n#767676\nnope\n");
    await expect.poll(rowHexes).toHaveLength(2);
    const copy = () => qs(".cg-contrast-grid__key-swatch-copy").getAttribute("aria-label");
    const error = () => qs("#cg-color-form__foreground-colors-error").textContent;

    option("language", "de").click();
    expect(root.lang).toBe("de");
    expect(localStorage.getItem("cg-language")).toBe("de");
    expect(qs("legend.cg-color-form__label").textContent).toBe("Stufen anzeigen");
    expect(option("theme", "dark").labels[0].textContent.trim()).toBe("Dunkel");
    expect(copy()).toBe("#FFFFFF kopieren");
    expect(error()).toBe("Zeile 3 ist keine gültige Farbe: nope.");
    expect(tile("#FFFFFF", "#767676").ratio).toBe("4,54");

    option("language", "en").click();
    expect(copy()).toBe("Copy #FFFFFF");
    expect(error()).toBe("Line 3 is not a valid color: nope.");
    expect(tile("#FFFFFF", "#767676").ratio).toBe("4.54");
  });

  test("starts with the saved choice, else the browser language, else English", () => {
    expect(preferredLanguage("en", ["de-DE"])).toBe("en");
    expect(preferredLanguage(null, ["fr-FR", "de-AT", "en"])).toBe("de");
    expect(preferredLanguage(null, ["fr"])).toBe("en");
    expect(preferredLanguage("xx", [])).toBe("en");
  });

  test("has every message in both languages, and every key in the markup exists", () => {
    expect(Object.keys(MESSAGES.de)).toEqual(Object.keys(MESSAGES.en));
    for (const element of qsa("[data-i18n], [data-i18n-label]")) {
      expect(MESSAGES.en).toHaveProperty([element.dataset.i18n ?? element.dataset.i18nLabel]);
    }
  });
});
