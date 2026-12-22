import { delegate, qs } from "../../shared/dom.js";
import { EVENTS, on } from "../../shared/events.js";
import { saveLanguage, setLanguage } from "../../shared/i18n.js";
import { getTheme, setTheme } from "../../shared/theme.js";

class PreferencesElement extends HTMLElement {
  #listeners;

  // The markup from preferences.html is already in the page, put there at build time.
  connectedCallback() {
    this.#listeners = new AbortController();
    const options = { signal: this.#listeners.signal };

    this.#check("cg-theme", getTheme());

    delegate(this, "change", '[name="cg-theme"]', (_, input) => setTheme(input.value), options);
    delegate(this, "change", '[name="cg-language"]', (_, input) => {
      saveLanguage(input.value);
      setLanguage(input.value);
    }, options);
    on(EVENTS.languageChanged, (language) => this.#check("cg-language", language), options);
  }

  disconnectedCallback() {
    this.#listeners.abort();
  }

  #check(name, value) {
    qs(`[name="${name}"][value="${value}"]`, this).checked = true;
  }
}

customElements.define("cg-preferences", PreferencesElement);
