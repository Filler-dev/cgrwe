import { toCss, toCsv, toJson } from "../../export/formats.js";
import { drawGridImage } from "../../export/grid-image.js";
import { delegate, qs, qsa } from "../../shared/dom.js";
import { EVENTS, emit, on } from "../../shared/events.js";
import { formatNumber, t } from "../../shared/i18n.js";

const FORMATS = {
  css: (colors) => new Blob([toCss(colors)], { type: "text/css" }),
  json: (colors, hidden) => new Blob([toJson(colors, hidden)], { type: "application/json" }),
  csv: (colors, hidden) =>
    new Blob(
      [toCsv(colors, hidden, { header: t("export.csvHeader"), separator: t("export.csvSeparator"), formatNumber })],
      { type: "text/csv" },
    ),
  png: drawGridImage,
};

function download(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Not at once, as the browser may still be reading it.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

class ExportElement extends HTMLElement {
  #colors;
  #hiddenLevels = [];
  #error;
  #listeners;

  // The markup from export.html is already in the page, put there at build time.
  connectedCallback() {
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };
    this.#error = qs(".cg-export__error", this);

    on(EVENTS.colorsChanged, (colors) => {
      this.#colors = colors;
      this.#error.textContent = "";
      qsa("[data-format]", this).forEach((button) => {
        button.disabled = colors.foregroundColors.length === 0;
      });
    }, options);
    on(EVENTS.hiddenLevelsChanged, (levels) => {
      this.#hiddenLevels = levels;
    }, options);
    on(EVENTS.languageChanged, () => {
      this.#error.textContent = "";
    }, options);

    delegate(this, "click", "[data-format]", (_, button) => this.#export(button.dataset.format), options);
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }

  async #export(format) {
    emit(EVENTS.flushEdits);
    if (this.#colors.foregroundColors.length === 0) {
      return;
    }
    const blob = await FORMATS[format](this.#colors, this.#hiddenLevels);

    if (blob) {
      download(blob, `contrast-grid.${format}`);
    } else {
      this.#error.textContent = t("export.failed");
    }
  }
}

customElements.define("cg-export", ExportElement);
