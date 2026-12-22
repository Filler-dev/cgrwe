import { delegate, qs } from "../../shared/dom.js";
import { EVENTS, emit, on } from "../../shared/events.js";
import { t } from "../../shared/i18n.js";
import { toQuery } from "../color-form/url-state.js";
import { PALETTES_KEY, loadPalettes, sameName, savePalettes } from "./palettes-store.js";

class PalettesElement extends HTMLElement {
  #name;
  #status;
  #undoButton;
  #list;
  #itemTemplate;
  #undo;
  // The text of the color fields, kept current by the form.
  #text = { foreground: "", background: "" };
  #hasColors = false;
  #listeners;

  // The markup from palettes.html is already in the page, put there at build time.
  connectedCallback() {
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };

    this.#name = qs(".cg-palettes__name", this);
    this.#status = qs(".cg-palettes__status", this);
    this.#undoButton = qs(".cg-palettes__undo", this);
    this.#list = qs(".cg-palettes__list", this);
    this.#itemTemplate = qs(".cg-palettes__item-template", this);

    on(EVENTS.colorsChanged, ({ foregroundColors, text }) => {
      // An undo offered earlier would now throw away the newer edit.
      if (text.foreground !== this.#text.foreground || text.background !== this.#text.background) {
        this.#show("");
      }
      this.#text = text;
      this.#hasColors = foregroundColors.length > 0;
    }, options);
    on(EVENTS.languageChanged, () => {
      this.#show("");
      this.#render();
    }, options);
    on(EVENTS.palettesChanged, (source) => {
      if (source !== this) {
        this.#show("");
        this.#render();
      }
    }, options);
    // Fired for changes made in another tab.
    window.addEventListener("storage", (event) => {
      if (event.key === PALETTES_KEY || event.key === null) {
        this.#show("");
        this.#render();
      }
    }, options);

    qs(".cg-palettes__form", this).addEventListener("submit", (event) => {
      event.preventDefault();
      this.#save();
    }, options);
    this.#undoButton.addEventListener("click", () => {
      const undo = this.#undo;
      this.#show("");
      undo();
      qs(".cg-palettes__title", this).focus();
    }, options);

    const onItem = (selector, handler) =>
      delegate(this.#list, "click", selector, (_, button) => handler(button.closest(".cg-palettes__item")), options);
    onItem(".cg-palettes__load", (item) => this.#load(item.dataset.name));
    onItem(".cg-palettes__share", (item) => this.#share(item.dataset.name));
    onItem(".cg-palettes__rename", (item) => this.#startRenaming(item));
    onItem(".cg-palettes__remove", (item) => this.#remove(item.dataset.name));

    this.#render();
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }

  // With `undo`, a button next to the message takes the change back.
  #show(message, { undo, error = false } = {}) {
    this.#status.textContent = message;
    this.#status.toggleAttribute("data-error", error);
    this.#undo = undo;
    this.#undoButton.hidden = !undo;
  }

  #store(palettes) {
    if (!savePalettes(palettes, this)) {
      this.#show(t("palettes.failed"), { error: true });
      return false;
    }
    this.#render();
    return true;
  }

  #save() {
    const name = this.#name.value.trim();
    if (!name) {
      this.#show(t("palettes.nameMissing"), { error: true });
      this.#name.focus();
      return;
    }

    emit(EVENTS.flushEdits);
    if (!this.#hasColors) {
      this.#show(t("palettes.noColors"), { error: true });
      return;
    }

    const before = loadPalettes();
    const index = before.findIndex((palette) => sameName(palette.name, name));
    const palette = { name, ...this.#text };

    if (index < 0) {
      if (this.#store([...before, palette])) {
        this.#show(t("palettes.saved", name));
      }
    } else if (this.#store(before.with(index, palette))) {
      this.#show(t("palettes.updated", name), { undo: () => this.#store(before) });
    }
  }

  #load(name) {
    const palette = loadPalettes().find((entry) => entry.name === name);
    if (!palette) {
      return;
    }

    emit(EVENTS.flushEdits);
    const previousText = this.#text;
    const previousName = this.#name.value;

    emit(EVENTS.applyPalette, palette);
    // Saving again then updates this palette.
    this.#name.value = name;
    this.#show(t("palettes.loaded", name), {
      undo: () => {
        emit(EVENTS.applyPalette, previousText);
        this.#name.value = previousName;
      },
    });
  }

  // Leaves the colors on screen alone.
  async #share(name) {
    const palette = loadPalettes().find((entry) => entry.name === name);
    if (!palette) {
      return;
    }

    try {
      await navigator.clipboard.writeText(new URL("/" + toQuery(palette), location.href).href);
      this.#show(t("palettes.linkCopied", name));
    } catch {
      this.#show(t("palettes.linkFailed"), { error: true });
    }
  }

  #remove(name) {
    const before = loadPalettes();
    if (this.#store(before.filter((palette) => palette.name !== name))) {
      this.#show(t("palettes.removed", name), { undo: () => this.#store(before) });
      this.#undoButton.focus();
    }
  }

  // Enter and leaving the field confirm, Escape cancels.
  #startRenaming(item) {
    const loadButton = qs(".cg-palettes__load", item);
    if (!loadButton) {
      return; // Already being renamed.
    }

    const field = document.createElement("input");
    field.type = "text";
    field.className = "cg-palettes__field";
    field.maxLength = this.#name.maxLength;
    field.value = item.dataset.name;
    field.setAttribute("aria-label", t("palettes.name"));

    let done = false;
    const finish = ({ confirm, refocus }) => {
      // Taking the field off the page fires another blur.
      if (done) {
        return;
      }
      done = true;
      if (confirm) {
        this.#rename(item, field.value.trim());
      }
      // Only this entry changes, so a click that ended the renaming still hits its target.
      field.replaceWith(loadButton);
      if (refocus) {
        loadButton.focus();
      }
    };

    field.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === "Escape") {
        event.preventDefault();
        finish({ confirm: event.key === "Enter", refocus: true });
      }
    });
    field.addEventListener("blur", () => finish({ confirm: true, refocus: false }));

    loadButton.replaceWith(field);
    field.select();
    field.focus();
  }

  #rename(item, name) {
    const oldName = item.dataset.name;
    if (!name || name === oldName) {
      return;
    }

    const palettes = loadPalettes();
    if (palettes.some((palette) => palette.name !== oldName && sameName(palette.name, name))) {
      this.#show(t("palettes.nameTaken", name), { error: true });
      return;
    }

    const renamed = palettes.map((palette) => (palette.name === oldName ? { ...palette, name } : palette));
    if (!savePalettes(renamed, this)) {
      this.#show(t("palettes.failed"), { error: true });
      return;
    }
    if (this.#name.value === oldName) {
      this.#name.value = name;
    }
    this.#fillItem(item, name);
    this.#show(t("palettes.renamed", name));
  }

  #fillItem(item, name) {
    item.dataset.name = name;

    for (const [action, label] of [
      ["share", t("palettes.share", name)],
      ["rename", t("palettes.rename", name)],
      ["remove", t("palettes.remove", name)],
    ]) {
      const button = qs(`.cg-palettes__${action}`, item);
      button.setAttribute("aria-label", label);
      button.title = label;
    }

    // While renaming, the button is off the page but still belongs to the entry.
    item.loadButton.textContent = name;
    item.loadButton.title = t("palettes.load", name);
  }

  #render() {
    this.#name.placeholder = t("palettes.name");
    const palettes = loadPalettes();

    // Screen readers would announce an empty list.
    this.#list.hidden = palettes.length === 0;
    this.#list.replaceChildren(
      ...palettes.map(({ name }) => {
        const item = document.importNode(this.#itemTemplate.content.firstElementChild, true);
        item.loadButton = qs(".cg-palettes__load", item);
        this.#fillItem(item, name);
        return item;
      }),
    );
  }
}

customElements.define("cg-palettes", PalettesElement);
