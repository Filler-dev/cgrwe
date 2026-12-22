import { getContrastRatioForHex, getLevel } from "../color/contrast.js";

// In the shared-list mode there are no background colors, and the text colors fill the rows too.
export const rowsOf = ({ foregroundColors, backgroundColors }) =>
  backgroundColors.length > 0 ? backgroundColors : foregroundColors;

// The pairs the grid shows, row by row. Hidden levels are given in lower case.
export function listCombinations(colors, hiddenLevels = []) {
  return rowsOf(colors).flatMap((background) =>
    colors.foregroundColors
      .filter((text) => text.hex !== background.hex)
      .map((text) => {
        const ratio = getContrastRatioForHex(text.hex, background.hex);
        return { text, background, ratio, level: getLevel(ratio) };
      })
      .filter(({ level }) => !hiddenLevels.includes(level.toLowerCase())),
  );
}

const UMLAUTS = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

// Letters of any script are valid in a CSS name; accents are dropped to keep it easy to type.
function toCssName(label) {
  return label
    .normalize("NFC")
    .toLowerCase()
    .replace(/[äöüß]/g, (letter) => UMLAUTS[letter])
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

// Every color once, even if it is in both lists.
export function toCss(colors) {
  const names = new Map();
  const taken = new Set();

  for (const { hex, label } of [...colors.foregroundColors, ...colors.backgroundColors]) {
    if (names.has(hex)) {
      continue;
    }
    const base = toCssName(label ?? "") || hex.slice(1).toLowerCase();
    let name = base;
    for (let i = 2; taken.has(name); i++) {
      name = `${base}-${i}`;
    }
    taken.add(name);
    names.set(hex, name);
  }

  const lines = [...names].map(([hex, name]) => `  --color-${name}: ${hex};\n`);
  return `:root {\n${lines.join("")}}\n`;
}

export function toJson(colors, hiddenLevels) {
  const describe = ({ hex, label }) => (label ? { name: label, hex } : { hex });

  return (
    JSON.stringify(
      {
        textColors: colors.foregroundColors.map(describe),
        backgroundColors: rowsOf(colors).map(describe),
        combinations: listCombinations(colors, hiddenLevels).map(
          ({ text, background, ratio, level }) => ({
            text: text.hex,
            background: background.hex,
            ratio,
            level,
          }),
        ),
      },
      null,
      2,
    ) + "\n"
  );
}

// `header` and `formatNumber` come from the caller. A decimal comma needs a semicolon as the
// separator, which is also what a German Excel expects.
export function toCsv(colors, hiddenLevels, { header, formatNumber, separator }) {
  const escape = (value) => {
    // A name can come from a shared link, and a spreadsheet would run it as a formula.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /["\r\n,;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };

  const rows = listCombinations(colors, hiddenLevels).map(({ text, background, ratio, level }) => [
    escape(text.label ?? ""),
    text.hex,
    escape(background.label ?? ""),
    background.hex,
    separator === "," ? String(ratio) : formatNumber(ratio),
    level,
  ]);

  // The byte order mark tells Excel that the file is UTF-8.
  return "\uFEFF" + [header, ...rows].map((row) => row.join(separator) + "\r\n").join("");
}
