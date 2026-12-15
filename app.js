/* finance os — comportamento compartilhado: tema + menu */
(function () {
  "use strict";

  // — tema (creme / preto) —
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem("fos-theme");
    if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);
  } catch (e) {}

  function currentTheme() {
    var attr = root.getAttribute("data-theme");
    if (attr) return attr;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-action='toggle-theme']");
    if (t) {
      var next = currentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("fos-theme", next); } catch (e) {}
      updateToggleLabels();
      return;
    }
    var m = ev.target.closest("[data-action='toggle-menu']");
    if (m) {
      var nav = document.querySelector(".nav");
      if (nav) nav.setAttribute("data-open", nav.getAttribute("data-open") === "true" ? "false" : "true");
    }
  });

  function updateToggleLabels() {
    var label = currentTheme() === "dark" ? "modo claro" : "modo escuro";
    Array.prototype.forEach.call(document.querySelectorAll("[data-action='toggle-theme']"), function (b) {
      b.textContent = label;
    });
  }
  updateToggleLabels();

  // O estado vazio e o alternador "ver exemplo / limpar" são controlados por store.js,
  // que decide por página se há dados e semeia/zera o store.

  // fecha o menu mobile ao navegar
  Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) {
    a.addEventListener("click", function () {
      var nav = document.querySelector(".nav");
      if (nav) nav.setAttribute("data-open", "false");
    });
  });
})();
