import { beforeEach, describe, expect, test, vi } from "vitest";
import { TileSize } from "../../src/components/color-form/tile-size.js";

describe("TileSize", () => {
  let range, number, onChange, tileSize;

  beforeEach(() => {
    document.body.innerHTML =
      '<input type="range" min="45" max="300" value="80"><input type="number" min="45" max="300" value="80">';
    [range, number] = document.body.children;
    onChange = vi.fn();
    tileSize = new TileSize(range, number, onChange);
  });

  const type = (value, event = "input") => {
    number.value = value;
    number.dispatchEvent(new Event(event));
  };

  test("takes its limits and initial size from the slider", () => {
    expect(tileSize.initial).toBe(80);
    expect(tileSize.size).toBe(80);
  });

  test("moves the number field along with the slider", () => {
    range.value = "120";
    range.dispatchEvent(new Event("input"));

    expect(number.value).toBe("120");
    expect(onChange).toHaveBeenLastCalledWith(120);
  });

  test("ignores a number while it is out of range, then clamps it on change", () => {
    type("4");
    expect(onChange).not.toHaveBeenCalled();

    type("4", "change");
    expect(number.value).toBe("45");
    expect(onChange).toHaveBeenLastCalledWith(45);
  });

  test("restores a saved size quietly, within the limits", () => {
    tileSize.restore("999");

    expect([range.value, number.value]).toEqual(["300", "300"]);
    expect(onChange).not.toHaveBeenCalled();
  });

  test("returns to the initial size when the number field is emptied", () => {
    type("120", "change");
    type("", "change");

    expect([range.value, number.value]).toEqual(["80", "80"]);
    expect(onChange).toHaveBeenLastCalledWith(80);
  });

  test("falls back to the initial size for anything but a number", () => {
    tileSize.restore("big");
    expect(tileSize.size).toBe(80);
  });
});
