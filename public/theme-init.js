(function () {
  try {
    var saved = localStorage.getItem("vipassana_theme_v1");
    var prefersDark =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    var isDark = saved === "dark" || (!saved && prefersDark);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (isDark) {
      document.documentElement.classList.add("dark");
      if (meta) meta.setAttribute("content", "#f3f2ed");
    } else if (meta) {
      meta.setAttribute("content", "#ffffff");
    }
  } catch (e) {}
})();
