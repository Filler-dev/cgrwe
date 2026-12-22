import { qs } from "../../shared/dom.js";
import { EVENTS, emit, on } from "../../shared/events.js";
import { t } from "../../shared/i18n.js";
import { PALETTES_KEY, freeName, loadPalettes, sameColors, savePalettes } from "../palettes/palettes-store.js";

const SAVED_MESSAGE_MS = 3000;

// Offers to save a palette opened from a link. Nothing is stored without a click.
class SharedPaletteElement extends HTMLElement {
  #text;
  #button;
  // { name, foreground, background }, until it is saved or its colors are edited.
  #shared = null;
  // Only while the confirmation shows; after that the palette is just one in the list.
  #savedAs = null;
  #confirmationTimer;
  #listeners;

  // The markup from shared-palette.html is already in the page, put there at build time.
  connectedCallback() {
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };

    this.#text = qs(".cg-shared-palette__text", this);
    this.#button = qs(".cg-shared-palette__save", this);

    on(EVENTS.paletteShared, (palette) => {
      this.#shared = palette;
      this.#render();
    }, options);
    on(EVENTS.colorsChanged, ({ text }) => {
      if (
        this.#shared &&
        (text.foreground !== this.#shared.foreground || text.background !== this.#shared.background)
      ) {
        this.#shared = null;
        this.#render();
      }
    }, options);
    on(EVENTS.languageChanged, () => this.#render(), options);
    on(EVENTS.palettesChanged, (source) => {
      if (source !== this) {
        this.#reconsider();
      }
    }, options);
    // Fired for changes made in another tab.
    window.addEventListener("storage", (event) => {
      if (event.key === PALETTES_KEY || event.key === null) {
        this.#reconsider();
      }
    }, options);

    this.#button.addEventListener("click", () => this.#save(), options);
  }

  disconnectedCallback() {
    this.#listeners.abort();
    clearTimeout(this.#confirmationTimer);
  }

  // Ends the confirmation, or the offer if the palette has been saved elsewhere.
  #reconsider() {
    this.#savedAs = null;
    this.#render();
  }

  #save() {
    const palettes = loadPalettes();
    const name = freeName(this.#shared.name, palettes);

    if (!savePalettes([...palettes, { ...this.#shared, name }], this)) {
      this.#show(t("palettes.failed"), { button: this.#button.textContent, error: true });
      return;
    }
    this.#savedAs = name;
    this.#keep();
    this.#render();
    this.#text.focus();

    clearTimeout(this.#confirmationTimer);
    this.#confirmationTimer = setTimeout(() => this.#reconsider(), SAVED_MESSAGE_MS);
  }

  #keep() {
    this.#shared = null;
    emit(EVENTS.sharedPaletteKept);
  }

  #render() {
    if (this.#savedAs) {
      this.#show(t("palettes.saved", this.#savedAs));
      return;
    }
    if (!this.#shared) {
      this.#show("");
      return;
    }

    const palettes = loadPalettes();
    if (palettes.some((palette) => sameColors(palette, this.#shared))) {
      this.#keep();
      this.#show("");
      return;
    }

    const { name } = this.#shared;
    const free = freeName(name, palettes);
    this.#show(t("shared.offer", name), {
      button: free === name ? t("palettes.save") : t("shared.saveAs", free),
    });
  }

  #show(message, { button = "", error = false } = {}) {
    this.#text.textContent = message;
    this.#text.toggleAttribute("data-error", error);
    this.#button.textContent = button;
    this.#button.hidden = !button;
  }
}

customElements.define("cg-shared-palette", SharedPaletteElement);
