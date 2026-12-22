import { getContrastRatioForHex } from "../color/contrast.js";
import { formatNumber, t } from "../shared/i18n.js";
import { listCombinations, rowsOf } from "./formats.js";

const MARGIN = 24;
const KEY_WIDTH = 200;
const KEY_HEIGHT = 64;
const TILE_WIDTH = 110;
const TILE_HEIGHT = 80;
const PADDING = 10;

// Browsers give up on larger canvases, so a huge grid is drawn at a lower resolution.
const MAX_SIDE = 16_000;
const MAX_PIXELS = 60_000_000;

const labelColor = (background) =>
  getContrastRatioForHex("#000000", background) > getContrastRatioForHex("#FFFFFF", background)
    ? "#000000"
    : "#FFFFFF";

function fit(context, text, width) {
  if (context.measureText(text).width <= width) {
    return text;
  }
  const letters = [...text];
  while (letters.length > 0 && context.measureText(letters.join("") + "…").width > width) {
    letters.pop();
  }
  return letters.join("") + "…";
}

function drawKey(context, { hex, label }, x, y, width, height) {
  context.fillStyle = hex;
  context.fillRect(x, y, width, height);
  context.fillStyle = labelColor(hex);

  const middle = y + height / 2;
  context.font = "bold 14px system-ui, sans-serif";
  context.fillText(fit(context, label ?? hex, width - 2 * PADDING), x + PADDING, label ? middle - 9 : middle);
  if (label) {
    context.font = "13px system-ui, sans-serif";
    context.fillText(hex, x + PADDING, middle + 10);
  }
}

function drawTile(context, { text, background, ratio, level }, x, y, badges) {
  context.fillStyle = background.hex;
  context.fillRect(x, y, TILE_WIDTH, TILE_HEIGHT);

  context.fillStyle = text.hex;
  context.font = "16px system-ui, sans-serif";
  context.fillText(t("grid.text"), x + PADDING, y + 22);

  const bottom = y + TILE_HEIGHT - 20;
  const badge = badges[level] ?? badges.pass;
  context.fillStyle = badge;
  context.fillRect(x + PADDING, bottom - 10, 38, 20);
  context.strokeStyle = "rgb(0 0 0 / .5)";
  context.strokeRect(x + PADDING + 0.5, bottom - 9.5, 37, 19);
  context.fillStyle = labelColor(badge);
  context.font = "12px system-ui, sans-serif";
  context.textAlign = "center";
  context.fillText(level, x + PADDING + 19, bottom);

  context.fillStyle = labelColor(background.hex);
  context.font = "14px system-ui, sans-serif";
  context.textAlign = "right";
  context.fillText(formatNumber(ratio), x + TILE_WIDTH - PADDING, bottom);
  context.textAlign = "left";
}

// The whole grid as a PNG blob, on the page color of the current theme. Null if the browser fails.
export function drawGridImage(colors, hiddenLevels) {
  const columns = colors.foregroundColors;
  const rows = rowsOf(colors);
  const width = 2 * MARGIN + KEY_WIDTH + columns.length * TILE_WIDTH;
  const height = 2 * MARGIN + KEY_HEIGHT + rows.length * TILE_HEIGHT;
  const scale = Math.min(2, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_PIXELS / (width * height)));

  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const context = canvas.getContext("2d");
  if (!context) {
    return Promise.resolve(null);
  }
  context.scale(scale, scale);
  context.textBaseline = "middle";

  const page = getComputedStyle(document.body);
  // The --cg-badge-* colors from global.css, in hex as the label color is worked out from them.
  const badges = { pass: "#CCCCCC", Large: "#F5B800", Fail: "#D00000" };

  context.fillStyle = page.backgroundColor;
  context.fillRect(0, 0, width, height);

  context.fillStyle = page.color;
  context.font = "bold 14px system-ui, sans-serif";
  context.fillText(t("grid.background"), MARGIN + PADDING, MARGIN + KEY_HEIGHT - 16);
  context.textAlign = "right";
  context.fillText(t("grid.text"), MARGIN + KEY_WIDTH - PADDING, MARGIN + 16);
  context.textAlign = "left";

  const left = (index) => MARGIN + KEY_WIDTH + index * TILE_WIDTH;
  const top = (index) => MARGIN + KEY_HEIGHT + index * TILE_HEIGHT;
  const columnOf = new Map(columns.map((color, index) => [color.hex, index]));
  const rowOf = new Map(rows.map((color, index) => [color.hex, index]));

  columns.forEach((color, i) => drawKey(context, color, left(i), MARGIN, TILE_WIDTH, KEY_HEIGHT));
  rows.forEach((color, i) => drawKey(context, color, MARGIN, top(i), KEY_WIDTH, TILE_HEIGHT));
  for (const pair of listCombinations(colors, hiddenLevels)) {
    drawTile(context, pair, left(columnOf.get(pair.text.hex)), top(rowOf.get(pair.background.hex)), badges);
  }

  // Keeps white keys apart from a white page, and black ones from a dark page.
  context.strokeStyle = "#808080";
  context.strokeRect(MARGIN, MARGIN, width - 2 * MARGIN, height - 2 * MARGIN);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
