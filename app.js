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

  // — dados limpos por padrão; exemplo é opt-in —
  // Sem preferência salva, o app abre LIMPO (data-empty=true), mostrando onde inserir os dados.
  function emptyOn() { try { return localStorage.getItem("fos-empty") !== "0"; } catch (e) { return true; } }
  function applyEmpty() {
    var on = emptyOn();
    if (document.body) document.body.setAttribute("data-empty", on ? "true" : "false");
    Array.prototype.forEach.call(document.querySelectorAll("[data-action='toggle-empty']"), function (b) {
      b.textContent = on ? "ver dados de exemplo" : "limpar dados";
    });
  }
  applyEmpty();
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-action='toggle-empty']")) {
      try { localStorage.setItem("fos-empty", emptyOn() ? "0" : "1"); } catch (e) {}
      applyEmpty();
    }
  });

  // fecha o menu mobile ao navegar
  Array.prototype.forEach.call(document.querySelectorAll(".nav a"), function (a) {
    a.addEventListener("click", function () {
      var nav = document.querySelector(".nav");
      if (nav) nav.setAttribute("data-open", "false");
    });
  });
})();
