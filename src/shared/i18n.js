import { qsa } from "./dom.js";
import { EVENTS, emit } from "./events.js";
import { MESSAGES } from "./messages.js";
import { load, save } from "./storage.js";

const KEY = "cg-language";

// The language of the markup, until setLanguage() is called.
let current = "en";

export function t(key, ...values) {
  const message = MESSAGES[current][key];
  return typeof message === "function" ? message(...values) : message;
}

export const formatNumber = (value) =>
  current === "de" ? String(value).replace(".", ",") : String(value);

// The saved choice, else the first browser language there is a translation for.
export function preferredLanguage(saved = load(KEY), browserLanguages = navigator.languages) {
  const candidates = [saved, ...browserLanguages.map((tag) => tag.slice(0, 2).toLowerCase())];
  return candidates.find((language) => Object.hasOwn(MESSAGES, language)) ?? "en";
}

export const saveLanguage = (language) => save(KEY, language);

// `data-i18n` names the message for an element's text, `data-i18n-label` the one for its
// aria-label. Texts written by script are redrawn by their component on the event.
export function setLanguage(language) {
  current = language;
  document.documentElement.lang = language;

  qsa("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  qsa("[data-i18n-label]").forEach((element) => {
    const label = t(element.dataset.i18nLabel);
    element.setAttribute("aria-label", label);
    if (element.hasAttribute("data-i18n-title")) {
      element.title = label;
    }
  });

  emit(EVENTS.languageChanged, language);
}
