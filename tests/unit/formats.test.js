import { describe, expect, test } from "vitest";
import { listCombinations, toCss, toCsv, toJson } from "../../src/export/formats.js";

const white = { hex: "#FFFFFF", label: "White" };
const gray = { hex: "#767676" };
const shared = { foregroundColors: [white, gray], backgroundColors: [] };

describe("listCombinations", () => {
  test("pairs a shared list with itself, without a color on itself", () => {
    expect(listCombinations(shared).map((c) => [c.background.hex, c.text.hex, c.ratio, c.level])).toEqual([
      ["#FFFFFF", "#767676", 4.54, "AA"],
      ["#767676", "#FFFFFF", 4.54, "AA"],
    ]);
  });

  test("uses separate backgrounds and leaves out hidden levels", () => {
    const colors = { foregroundColors: [white, gray], backgroundColors: [{ hex: "#000000" }] };
    expect(listCombinations(colors, ["aaa"]).map((c) => c.text.hex)).toEqual(["#767676"]);
  });
});

describe("toCss", () => {
  test("turns labels into unique names and falls back to the hex value", () => {
    const colors = {
      foregroundColors: [
        { hex: "#111111", label: "Grün (Large)" },
        { hex: "#222222", label: "gruen large" },
        { hex: "#333333", label: "Café */ }" },
        { hex: "#444444", label: "***" },
        { hex: "#ABCDEF" },
      ],
      backgroundColors: [{ hex: "#111111", label: "Again" }, { hex: "#555555", label: "青" }],
    };
    expect(toCss(colors)).toBe(
      `:root {
  --color-gruen-large: #111111;
  --color-gruen-large-2: #222222;
  --color-cafe: #333333;
  --color-444444: #444444;
  --color-abcdef: #ABCDEF;
  --color-青: #555555;
}
`,
    );
  });
});

describe("toJson", () => {
  test("holds both lists and the combinations", () => {
    const list = [{ name: "White", hex: "#FFFFFF" }, { hex: "#767676" }];
    expect(JSON.parse(toJson(shared, []))).toEqual({
      textColors: list,
      backgroundColors: list,
      combinations: [
        { text: "#767676", background: "#FFFFFF", ratio: 4.54, level: "AA" },
        { text: "#FFFFFF", background: "#767676", ratio: 4.54, level: "AA" },
      ],
    });
  });
});

describe("toCsv", () => {
  const csv = (label, separator) =>
    toCsv({ foregroundColors: [{ hex: "#767676", label }], backgroundColors: [white] }, [], {
      header: ["a", "b"],
      separator,
      formatNumber: (n) => String(n).replace(".", ","),
    });

  test("writes a decimal comma only with semicolons", () => {
    expect(csv("Gray", ";")).toBe("\uFEFFa;b\r\nGray;#767676;White;#FFFFFF;4,54;AA\r\n");
    expect(csv("Gray", ",")).toBe("\uFEFFa,b\r\nGray,#767676,White,#FFFFFF,4.54,AA\r\n");
  });

  test("quotes separators and defuses formulas", () => {
    expect(csv('Gray, "mid"', ",")).toContain('"Gray, ""mid""",#767676');
    expect(csv("=1+1", ",")).toContain("'=1+1,#767676");
  });
});
