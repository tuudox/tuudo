try {
  const preference = JSON.parse(localStorage.getItem("tuudo.ui-preferences.v1") || "{}");
  const theme = preference.appearanceVersion === 2 && preference.theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#0d171f" : "#174E69";
} catch {
  document.documentElement.dataset.theme = "dark";
  document.documentElement.style.colorScheme = "dark";
}
