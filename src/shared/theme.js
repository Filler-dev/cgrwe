import { load, save } from "./storage.js";

// Also read by public/theme.js, which applies the saved theme before the first paint.
const KEY = "cg-theme";

export function getTheme() {
  const theme = load(KEY);
  return theme === "light" || theme === "dark" ? theme : "system";
}

// "system" is the absence of a choice, so nothing is stored for it.
export function setTheme(theme) {
  const root = document.documentElement;

  if (theme === "system") {
    delete root.dataset.theme;
    save(KEY, null);
  } else {
    root.dataset.theme = theme;
    save(KEY, theme);
  }
}
