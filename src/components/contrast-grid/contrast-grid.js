import { qs, qsa, delegate } from "../../shared/dom.js";
import { EVENTS, emit, on } from "../../shared/events.js";
import { formatNumber, t } from "../../shared/i18n.js";
import {
  getContrastRatioForHex,
  getLevel,
} from "../../color/contrast.js";
import { getNextLevel, suggestTextColor } from "../../color/suggest.js";
import { enableDragging } from "./drag.js";

const COPIED_FEEDBACK_MS = 1500;

const MOVE_STEPS = { left: -1, up: -1, right: 1, down: 1 };

const SORTED_EVENTS = {
  foreground: EVENTS.foregroundSorted,
  background: EVENTS.backgroundSorted,
};

// importNode rather than cloneNode, so the icons inside are upgraded as custom elements.
const instantiate = (templateElement) =>
  document.importNode(templateElement.content.firstElementChild, true);

class ContrastGridElement extends HTMLElement {
  #grid;
  #gridContent;
  #foregroundKey;
  #status;
  #foregroundKeyCellTemplate;
  #contentRowTemplate;
  #contentCellTemplate;
  #colors;
  #hiddenLevels = new Set();
  #listeners;

  // The markup from contrast-grid.html is already in the page, put there at build time.
  connectedCallback() {
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };

    this.#grid = qs(".cg-contrast-grid", this);
    this.#gridContent = qs(".cg-contrast-grid__content", this);
    this.#foregroundKey = qs(".cg-contrast-grid__foreground-key", this);
    this.#status = qs(".cg-contrast-grid__status", this);
    this.#foregroundKeyCellTemplate = qs(".cg-contrast-grid__foreground-key-cell-template", this);
    this.#contentRowTemplate = qs(".cg-contrast-grid__content-row-template", this);
    this.#contentCellTemplate = qs(".cg-contrast-grid__content-cell-template", this);

    this.#bindEvents(options);
    enableDragging(this, this.#grid, (colorset) =>
      emit(SORTED_EVENTS[colorset], this.#extractColors(colorset)),
    options);
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }

  #applyLevelFilter() {
    qsa(".cg-contrast-grid__tile", this).forEach((tile) => this.#showOrHide(tile));
  }

  #showOrHide(tile) {
    tile.style.display = this.#hiddenLevels.has(tile.dataset.level) ? "none" : "";
  }

  #bindEvents(options) {
    on(EVENTS.colorsChanged, (colors) => this.#updateGrid(colors), options);
    on(EVENTS.hiddenLevelsChanged, (levels) => {
      this.#hiddenLevels = new Set(levels);
      this.#applyLevelFilter();
    }, options);
    on(EVENTS.tileSizeChanged, (tileSize) => this.#changeTileSize(tileSize), options);

    on(EVENTS.languageChanged, () => {
      this.#status.textContent = "";
      // Nothing is drawn yet when the language is first set.
      if (this.#colors) {
        this.#updateGrid(this.#colors);
      }
    }, options);

    delegate(
      this,
      "click",
      ".cg-contrast-grid__key-swatch-remove",
      (event, action) => {
        event.preventDefault();
        emit(EVENTS.removeColor, action.dataset.hex, action.dataset.colorset);
      },
      options,
    );

    // Only has an effect on touch screens, see the hover media query in the CSS.
    delegate(this, "click", ".cg-contrast-grid__key-swatch, .cg-contrast-grid__tile", (_, tapped) => {
      qs(".cg-contrast-grid--revealed", this)?.classList.remove("cg-contrast-grid--revealed");
      tapped.classList.add("cg-contrast-grid--revealed");
    }, options);

    delegate(this, "click", ".cg-contrast-grid__key-swatch-copy", (_, action) =>
      this.#copy(action),
    options);

    delegate(this, "click", ".cg-contrast-grid__key-swatch-move", (_, action) =>
      this.#move(action),
    options);

    delegate(this, "click", ".cg-contrast-grid__suggest", (_, action) =>
      this.#suggest(action.closest(".cg-contrast-grid__tile")),
    options);
  }

  async #copy(action) {
    const { hex } = action.dataset;

    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      this.#status.textContent = t("grid.copyFailed", hex);
      return;
    }

    this.#status.textContent = t("grid.copied", hex);
    action.classList.add("cg-contrast-grid__key-swatch-copy--done");
    setTimeout(
      () => action.classList.remove("cg-contrast-grid__key-swatch-copy--done"),
      COPIED_FEEDBACK_MS,
    );
  }

  #suggest(tile) {
    const { foreground, background } = tile.dataset;
    const suggestion = suggestTextColor(foreground, background);
    if (!suggestion) {
      return;
    }

    if (this.#colors.foregroundColors.some((c) => c.hex === suggestion.hex)) {
      this.#status.textContent = t("grid.alreadyListed", suggestion.hex);
      return;
    }

    this.#status.textContent = t("grid.suggested", suggestion.hex, suggestion.level);
    emit(EVENTS.suggestColor, foreground, suggestion.hex, suggestion.level);
  }

  // A keyboard and single-click alternative to dragging (WCAG 2.1.1, 2.5.7).
  #move(action) {
    if (action.getAttribute("aria-disabled") === "true") {
      return;
    }

    const swatch = action.closest(".cg-contrast-grid__key-swatch");
    const colorset = swatch.classList.contains("cg-contrast-grid__key-swatch--foreground")
      ? "foreground"
      : "background";
    const { hex } = swatch.dataset;
    const { direction } = action.dataset;

    const order = this.#extractColors(colorset);
    const from = order.indexOf(hex);
    const to = from + MOVE_STEPS[direction];
    [order[from], order[to]] = [order[to], order[from]];

    // The grid is rebuilt synchronously, so the button has to be found again.
    emit(SORTED_EVENTS[colorset], order);
    qs(
      `.cg-contrast-grid__key-swatch--${colorset}[data-hex="${hex}"] .cg-contrast-grid__key-swatch-move[data-direction="${direction}"]`,
      this,
    )?.focus();

    this.#status.textContent = t("grid.moved", action.dataset.name, to + 1, order.length);
  }

  #fillMoveActions(swatch, color, index, count) {
    const name = color.label ?? color.hex;

    qsa(".cg-contrast-grid__key-swatch-move", swatch).forEach((action) => {
      const { direction } = action.dataset;
      const target = index + MOVE_STEPS[direction];

      const label = t(`grid.move.${direction}`, name);

      action.dataset.name = name;
      action.setAttribute("aria-label", label);
      action.setAttribute("aria-disabled", String(target < 0 || target >= count));
      action.title = label;
    });
  }

  #extractColors(colorset) {
    return qsa(`.cg-contrast-grid__key-swatch--${colorset}`, this).map(
      (swatch) => swatch.dataset.hex,
    );
  }

  #getBackgroundColors() {
    return this.#colors.backgroundColors.length
      ? this.#colors.backgroundColors
      : this.#colors.foregroundColors;
  }

  #fillKeySwatch(swatch, hex, colorset) {
    swatch.style.backgroundColor = hex;
    swatch.dataset.hex = hex;
    this.#markContrastClasses(swatch, hex);

    const removeAction = qs(".cg-contrast-grid__key-swatch-remove", swatch);
    removeAction.dataset.hex = hex;
    removeAction.dataset.colorset = colorset;
    removeAction.setAttribute("aria-label", t("grid.remove", hex));

    const copyAction = qs(".cg-contrast-grid__key-swatch-copy", swatch);
    copyAction.dataset.hex = hex;
    copyAction.setAttribute("aria-label", t("grid.copy", hex));
    copyAction.title = t("grid.copy", hex);

    return {
      text: qs(".cg-contrast-grid__key-swatch-label-text", swatch),
      hex: qs(".cg-contrast-grid__key-swatch-label-hex", swatch),
    };
  }

  #generateForegroundKey() {
    const colors = this.#colors.foregroundColors;
    // With one shared list the row keys already carry the labels.
    const showLabels = this.#colors.backgroundColors.length > 0;

    colors.forEach((color, index) => {
      const cell = instantiate(this.#foregroundKeyCellTemplate);
      const swatch = qs(".cg-contrast-grid__key-swatch", cell);
      const label = color.label ?? color.hex;
      const labels = this.#fillKeySwatch(swatch, color.hex, "foreground");
      this.#fillMoveActions(swatch, color, index, colors.length);

      if (showLabels) {
        labels.text.textContent = label;
        if (color.hex !== label) {
          labels.hex.textContent = color.hex;
        }
      } else {
        labels.text.textContent = color.hex;
      }

      this.#foregroundKey.append(cell);
    });
  }

  #generateContentRows() {
    const foregroundColors = this.#colors.foregroundColors;
    const backgroundColors = this.#getBackgroundColors();

    backgroundColors.forEach((background, index) => {
      const row = instantiate(this.#contentRowTemplate);
      const swatch = qs(".cg-contrast-grid__key-swatch", row);
      const label = background.label ?? background.hex;
      const labels = this.#fillKeySwatch(swatch, background.hex, "background");
      this.#fillMoveActions(swatch, background, index, backgroundColors.length);

      labels.text.textContent = label;
      if (label !== background.hex) {
        labels.hex.textContent = background.hex;
      }

      for (const foreground of foregroundColors) {
        const cell = instantiate(this.#contentCellTemplate);

        if (background.hex === foreground.hex) {
          const spacer = document.createElement("div");
          spacer.className = "cg-contrast-grid__tile-spacer";
          cell.replaceChildren(spacer);
        } else {
          this.#fillTile(qs(".cg-contrast-grid__tile", cell), background.hex, foreground.hex);
        }

        row.append(cell);
      }

      this.#gridContent.append(row);
    });
  }

  // Labels and controls take black or white, whichever contrasts more; pure white and black get an outline.
  #markContrastClasses(element, backgroundColor) {
    const withWhite = getContrastRatioForHex("#FFFFFF", backgroundColor);
    const withBlack = getContrastRatioForHex("#000000", backgroundColor);

    element.classList.toggle("cg-contrast-grid--white-swatch", withWhite === 1);
    element.classList.toggle("cg-contrast-grid--black-swatch", withBlack === 1);
    element.classList.toggle("cg-contrast-grid--dark-label", withBlack > withWhite);
  }

  // From the colors as entered, not as rendered: a Windows contrast theme replaces the rendered ones.
  #fillTile(tile, background, foreground) {
    const ratio = getContrastRatioForHex(foreground, background);
    const level = getLevel(ratio);
    const badge = qs(".cg-contrast-grid__level-badge", tile);

    tile.style.backgroundColor = background;
    tile.style.color = foreground;
    tile.dataset.foreground = foreground;
    tile.dataset.background = background;
    tile.dataset.level = level.toLowerCase();
    this.#showOrHide(tile);
    this.#markContrastClasses(tile, background);

    qs(".cg-contrast-grid__contrast-ratio", tile).textContent = formatNumber(ratio);
    badge.textContent = level;
    badge.classList.add(`cg-contrast-grid__level-badge--${tile.dataset.level}`);

    this.#prepareSuggestion(qs(".cg-contrast-grid__suggest", tile), foreground, background);
  }

  // Only whether the next level is reachable; the search itself waits for a click.
  #prepareSuggestion(button, foreground, background) {
    const next = getNextLevel(foreground, background);

    button.hidden = !next;
    if (!next) {
      return;
    }

    const label = next.reachable
      ? t("grid.suggest", next.level)
      : t("grid.outOfReach", next.level);
    button.setAttribute("aria-label", label);
    button.setAttribute("aria-disabled", String(!next.reachable));
    button.title = label;
  }

  #markSingleColor() {
    const singleColor =
      this.#colors.foregroundColors.length <= 1 &&
      this.#colors.backgroundColors.length <= 1;

    this.#grid.classList.toggle("cg-contrast-grid--single-color", singleColor);
  }

  #reset() {
    qsa(".cg-contrast-grid__content-row", this).forEach((row) => row.remove());
    qsa(".cg-contrast-grid__foreground-key-cell", this).forEach((cell) =>
      cell.remove(),
    );
  }

  #generate() {
    this.#generateForegroundKey();
    this.#generateContentRows();
    this.#markSingleColor();
  }

  #updateGrid(colors) {
    this.#colors = colors;
    this.#reset();
    this.#generate();
  }

  #changeTileSize(size) {
    this.#grid.style.setProperty("--tile-size", `${size}px`);
  }
}

customElements.define("cg-contrast-grid", ContrastGridElement);
