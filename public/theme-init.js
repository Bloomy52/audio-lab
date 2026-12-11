// Applies the saved theme before the app loads, so the page doesn't flash the
// default theme first. The storage key and default match src/theme/themes.ts;
// an unknown saved value is ignored there and gets the default styles here.
(() => {
  let theme = "refined";
  try {
    const saved = localStorage.getItem("audio-lab-theme");
    if (saved && /^[a-z]+$/.test(saved)) theme = saved;
  } catch {
    // Storage unavailable: use the default theme.
  }
  document.documentElement.dataset.theme = theme;
})();
