/* finance os — comportamento compartilhado: tema, menu e navegação */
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

  function updateToggleLabels() {
    var label = currentTheme() === "dark" ? "modo claro" : "modo escuro";
    Array.prototype.forEach.call(document.querySelectorAll("[data-action='toggle-theme']"), function (b) {
      b.textContent = label;
    });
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
      return;
    }
    if (ev.target.closest(".nav a")) {
      var n2 = document.querySelector(".nav");
      if (n2) n2.setAttribute("data-open", "false");
    }
  });
  updateToggleLabels();

  // — navegação central (uma fonte só, para todas as páginas) —
  var NAV = [
    ["index.html", "dashboard"],
    ["projecao.html", "projeção"],
    ["clientes.html", "clientes"],
    ["receitas.html", "receitas"],
    ["despesas.html", "despesas"],
    ["dividas.html", "dívidas"],
    ["conexoes.html", "conexões"]
  ];
  var PARENT = {
    "nova-divida.html": "dividas.html", "divida.html": "dividas.html",
    "nova-receita.html": "receitas.html", "receita.html": "receitas.html",
    "novo-lancamento.html": "despesas.html", "categoria.html": "despesas.html",
    "conta.html": "conexoes.html", "onboarding.html": "index.html",
    "nova-cliente.html": "clientes.html", "cliente.html": "clientes.html"
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  (function buildNav() {
    var nav = document.querySelector(".nav");
    if (!nav) return;
    var here = (location.pathname.split("/").pop() || "index.html") || "index.html";
    var active = PARENT[here] || here;
    nav.innerHTML = NAV.map(function (n) {
      var cur = n[0] === active ? ' aria-current="page"' : '';
      return '<a href="' + n[0] + '"' + cur + '>' + esc(n[1]) + '</a>';
    }).join("");
  })();

  // O estado vazio e o alternador "ver exemplo / limpar" são controlados por store.js.
})();
