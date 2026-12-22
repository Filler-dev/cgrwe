import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadPalettes } from "../../src/components/palettes/palettes-store.js";
import { setLanguage } from "../../src/shared/i18n.js";
import { enterColors, mountApp, qs, rowHexes, textarea } from "./app.js";

const originalUrl = location.href;
const text = () => qs(".cg-shared-palette__text").textContent;
const button = () => qs(".cg-shared-palette__save");
const lastUrl = () => vi.mocked(history.replaceState).mock.lastCall[2];
const names = () => loadPalettes().map((palette) => palette.name);

// Past the mock from mountApp, which only covers the instance.
const setAddress = (url) => History.prototype.replaceState.call(history, null, "", url);

function open(query) {
  setAddress(location.pathname + query);
  mountApp();
}

function store(...palettes) {
  localStorage.setItem("cg-palettes", JSON.stringify(palettes));
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  localStorage.clear();
  setAddress(originalUrl);
});

describe("a shared palette", () => {
  test("is shown at once, but only saved on request", () => {
    open("?bg=000000&fg=FFFFFF;+White&name=Marke+%26+Co");
    expect(rowHexes()).toEqual(["#000000"]);
    expect(text()).toBe("“Marke & Co” was shared with you.");
    expect(names()).toEqual([]);

    button().click();
    expect(loadPalettes()).toEqual([{ name: "Marke & Co", foreground: "#FFFFFF; White", background: "#000000" }]);
    expect(text()).toBe("Saved “Marke & Co”.");
    expect(button().hidden).toBe(true);
    expect(qs(".cg-palettes__load").textContent).toBe("Marke & Co");

    expect(lastUrl()).toBe("/?bg=000000&fg=FFFFFF;+White");
  });

  test("confirms saving only briefly", () => {
    vi.useFakeTimers();
    try {
      open("?fg=FFFFFF&name=Marke");
      button().click();
      expect(text()).toBe("Saved “Marke”.");
      vi.advanceTimersByTime(3000);
      expect(text()).toBe("");
      expect(button().hidden).toBe(true);
      expect(names()).toEqual(["Marke"]);
    } finally {
      vi.useRealTimers();
    }
  });

  test("gets a free name if its own is taken", () => {
    store({ name: "marke", foreground: "red", background: "" }, { name: "Marke 2", foreground: "blue", background: "" });
    open("?fg=FFFFFF&name=Marke");
    expect(button().textContent).toBe("Save as “Marke 3”");
    button().click();
    expect(names()).toEqual(["marke", "Marke 2", "Marke 3"]);
  });

  test("is not offered if its colors are saved already, with or without #", () => {
    store({ name: "Other", foreground: "FFFFFF", background: "" });
    open("?fg=FFFFFF&name=Marke");
    expect(text()).toBe("");
    expect(button().hidden).toBe(true);
    expect(lastUrl()).toBe("/?fg=FFFFFF");
  });

  test("is not offered without a name or without colors", () => {
    for (const query of ["?fg=FFFFFF", "?fg=FFFFFF&name=+", "?name=Marke", "?fg=nope&name=Marke"]) {
      open(query);
      expect(text()).toBe("");
    }
  });

  test("keeps its name in the address until the colors change", async () => {
    open("?fg=FFFFFF&name=Marke");
    qs("#cg-color-form__show-contrast--fail").click();
    expect(lastUrl()).toBe("/?fg=FFFFFF&hide=fail&name=Marke");

    enterColors("#000000");
    await expect.poll(lastUrl).toBe("/?fg=000000&hide=fail");
    expect(text()).toBe("");
    enterColors("#FFFFFF");
    await expect.poll(lastUrl).toBe("/?fg=FFFFFF&hide=fail");
  });

  test("follows the language", () => {
    open("?fg=FFFFFF&name=Marke");
    setLanguage("de");
    expect(text()).toBe("„Marke“ wurde mit dir geteilt.");
    expect(button().textContent).toBe("Speichern");
  });

  test("stays offered when the browser refuses to save", () => {
    open("?fg=FFFFFF&name=Marke");
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    button().click();
    setItem.mockRestore();
    expect(text()).toContain("could not be saved");
    button().click();
    expect(names()).toEqual(["Marke"]);
  });
});

describe("links", () => {
  test("of a saved palette hold its name and colors, not the current ones", async () => {
    store({ name: "Marke & Co", foreground: "#FFFFFF; White", background: "#000000" });
    mountApp();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const before = textarea().value;
    qs(".cg-palettes__share").click();

    expect(writeText).toHaveBeenCalledWith(`${location.origin}/?bg=000000&fg=FFFFFF;+White&name=Marke+%26+Co`);
    await expect.poll(() => qs(".cg-palettes__status").textContent).toBe("Link to “Marke & Co” copied.");
    expect(textarea().value).toBe(before);
    writeText.mockRestore();
  });

  test("of the current state leave the name out", () => {
    open("?fg=FFFFFF&name=Marke");
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    qs(".cg-color-form__copy-link").click();
    expect(writeText.mock.lastCall[0]).toMatch(/\?fg=FFFFFF$/);
    writeText.mockRestore();
  });
});
