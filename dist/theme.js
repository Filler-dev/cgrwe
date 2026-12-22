// Loaded as a blocking script in the head, so a saved theme applies before the first paint.
// A file of its own, as the Content Security Policy rules out inline scripts.
// The key and the attribute are the ones src/shared/theme.js writes.
try {
  const theme = localStorage.getItem("cg-theme");
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
  }
} catch {
  // Storage is blocked: the page follows the system.
}
