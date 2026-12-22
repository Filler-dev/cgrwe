import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadPalettes } from "../../src/components/palettes/palettes-store.js";
import { mountApp, qs, qsa, rowHexes, textarea } from "./app.js";

const nameField = () => qs(".cg-palettes__name");
const backgrounds = () => qs("#cg-color-form__background-colors");
const status = () => qs(".cg-palettes__status").textContent;
const undo = () => qs(".cg-palettes__undo");
const listed = () => qsa(".cg-palettes__load").map((button) => button.textContent);
const names = () => loadPalettes().map((palette) => palette.name);

// Without an input event, as if typed right before the click.
function savePalette(name, colors) {
  if (colors !== undefined) textarea().value = colors;
  nameField().value = name;
  qs(".cg-palettes__save").click();
}

function rename(index, name, key = "Enter") {
  qsa(".cg-palettes__rename")[index].click();
  const field = qs(".cg-palettes__item .cg-palettes__field");
  field.value = name;
  field.dispatchEvent(new KeyboardEvent("keydown", { key, cancelable: true }));
}

beforeEach(() => {
  localStorage.clear();
  mountApp();
});
afterEach(() => localStorage.clear());

describe("palettes", () => {
  test("are saved with the text as typed and outlast a reload", () => {
    savePalette("Brand", "red; Rot\nnope\n");
    expect(loadPalettes()).toEqual([{ name: "Brand", foreground: "red; Rot\nnope\n", background: "" }]);

    mountApp();
    expect(listed()).toEqual(["Brand"]);
  });

  test("load one or two lists, and loading can be undone", () => {
    savePalette("One", "#111111\n");
    qs(".cg-color-form__use-separate-lists").click();
    backgrounds().value = "#222222\n";
    savePalette("Two", "#333333\n");

    qsa(".cg-palettes__load")[0].click();
    expect([textarea().value, backgrounds().value]).toEqual(["#111111\n", ""]);
    expect(backgrounds().offsetParent).toBeNull();
    expect(nameField().value).toBe("One");

    undo().click();
    expect([textarea().value, backgrounds().value]).toEqual(["#333333\n", "#222222\n"]);
    expect(rowHexes()).toEqual(["#222222"]);
    expect(undo().hidden).toBe(true);
  });

  test("withdraw the undo once the colors are edited", () => {
    savePalette("One", "#111111\n#222222\n");
    qs(".cg-palettes__load").click();
    expect(undo().hidden).toBe(false);
    qs(".cg-contrast-grid__key-swatch-remove").click();
    expect(undo().hidden).toBe(true);
  });

  test("are updated under the same name, which can be undone", () => {
    savePalette("Brand", "#111111\n");
    savePalette("brand", "#222222\n");
    expect(loadPalettes().map((p) => p.foreground)).toEqual(["#222222\n"]);
    undo().click();
    expect(loadPalettes().map((p) => p.foreground)).toEqual(["#111111\n"]);
  });

  test("can be renamed, but not to a name in use", () => {
    savePalette("A", "#111111\n");
    savePalette("B", "#222222\n");
    rename(1, "C");
    expect(names()).toEqual(["A", "C"]);
    expect(listed()).toEqual(["A", "C"]);

    rename(1, "a");
    expect(names()).toEqual(["A", "C"]);
    expect(status()).toContain("already");

    rename(1, "D", "Escape");
    expect(listed()).toEqual(["A", "C"]);
  });

  test("can be deleted and brought back", () => {
    savePalette("A", "#111111\n");
    qs(".cg-palettes__remove").click();
    expect(names()).toEqual([]);
    expect(document.activeElement).toBe(undo());
    undo().click();
    expect(listed()).toEqual(["A"]);
  });

  test("hide the list while it is empty", () => {
    const list = qs(".cg-palettes__list");
    expect(list.hidden).toBe(true);
    savePalette("A", "#111111\n");
    expect(list.hidden).toBe(false);
    qs(".cg-palettes__remove").click();
    expect(list.hidden).toBe(true);
  });

  test("need a name and at least one color", () => {
    savePalette("  ");
    expect(status()).toBe("Enter a name for the palette.");
    savePalette("Empty", "nope");
    expect(status()).toBe("There are no colors to save.");
    expect(names()).toEqual([]);
  });

  test("say so when the browser refuses to save", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    savePalette("A", "#111111\n");
    setItem.mockRestore();
    expect(status()).toContain("could not be saved");
    expect(listed()).toEqual([]);
  });

  test("survive damaged storage", () => {
    localStorage.setItem("cg-palettes", '[{"name":1},null,{"name":"A","foreground":"red","background":""}]');
    expect(names()).toEqual(["A"]);
    localStorage.setItem("cg-palettes", "{broken");
    expect(names()).toEqual([]);
  });
});
