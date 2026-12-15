/* ==========================================================================
   finance os — camada de dados (persistência local)
   Guarda no navegador o que o usuário cadastra/edita/exclui. Sem backend:
   os dados vivem em localStorage, por navegador.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "fos-data";

  function emptyData() {
    return { accounts: [], incomes: [], transactions: [], debts: [], settings: {}, seeded: false };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return emptyData();
      var d = JSON.parse(raw);
      ["accounts", "incomes", "transactions", "debts"].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
      if (!d.settings) d.settings = {};
      return d;
    } catch (e) { return emptyData(); }
  }

  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }

  function uid() { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var FOS = {
    // ---- coleções ----
    all: function () { return load(); },
    list: function (coll) { return load()[coll] || []; },
    get: function (coll, id) { return (load()[coll] || []).filter(function (r) { return r.id === id; })[0] || null; },
    add: function (coll, rec) {
      var d = load(); rec = Object.assign({ id: uid() }, rec);
      d[coll] = d[coll] || []; d[coll].push(rec); save(d); return rec;
    },
    update: function (coll, id, patch) {
      var d = load(); (d[coll] || []).forEach(function (r) { if (r.id === id) Object.assign(r, patch); }); save(d); return this.get(coll, id);
    },
    remove: function (coll, id) {
      var d = load(); d[coll] = (d[coll] || []).filter(function (r) { return r.id !== id; }); save(d);
    },
    settings: function (patch) {
      var d = load(); if (patch) { d.settings = Object.assign({}, d.settings, patch); save(d); } return d.settings;
    },

    // ---- estado ----
    hasData: function () {
      var d = load();
      return !!(d.accounts.length || d.incomes.length || d.transactions.length || d.debts.length);
    },
    reset: function () { save(emptyData()); },

    // ---- exemplo ----
    seed: function () {
      var d = emptyData();
      d.seeded = true;
      d.settings = { meta: 70, rendaTipo: "mista" };
      d.accounts = [
        { id: uid(), name: "Nubank", type: "Conta de pagamento", mark: "nu", balance: 4230 },
        { id: uid(), name: "Itaú", type: "Conta corrente", mark: "it", balance: 12840 },
        { id: uid(), name: "Inter", type: "Conta digital", mark: "in", balance: 2115 }
      ];
      d.incomes = [
        { id: uid(), source: "Salário líquido", type: "salário", recurrence: "mensal", amount: 8500, date: "dia 05", account: "Itaú", received: true },
        { id: uid(), source: "Rendimentos", type: "rendimentos", recurrence: "mensal", amount: 350, date: "dia 10", account: "Itaú", received: true },
        { id: uid(), source: "Comissão de vendas", type: "comissões", recurrence: "variavel", amount: 1200, date: "dia 28", account: "Nubank", received: false },
        { id: uid(), source: "Aluguel de quitinete", type: "receita extra", recurrence: "mensal", amount: 1200, date: "dia 08", account: "Inter", received: true }
      ];
      d.transactions = [
        { id: uid(), desc: "Aluguel", amount: 2400, category: "moradia", account: "Itaú", date: "05/11", recurring: true, type: "despesa" },
        { id: uid(), desc: "Pão de Açúcar", amount: 342, category: "supermercado", account: "Itaú", date: "15/11", type: "despesa" },
        { id: uid(), desc: "Carrefour", amount: 288, category: "supermercado", account: "Itaú", date: "09/11", type: "despesa" },
        { id: uid(), desc: "iFood · Jardins", amount: 78, category: "restaurantes", account: "Nubank", date: "28/11", type: "despesa" },
        { id: uid(), desc: "Outback", amount: 164, category: "restaurantes", account: "Itaú", date: "24/11", type: "despesa" },
        { id: uid(), desc: "Posto Shell", amount: 210, category: "combustível", account: "Itaú", date: "18/11", type: "despesa" },
        { id: uid(), desc: "Uber", amount: 62, category: "transporte", account: "Nubank", date: "25/11", type: "despesa" },
        { id: uid(), desc: "Netflix", amount: 55.9, category: "assinaturas", account: "Nubank", date: "12/11", recurring: true, type: "despesa" },
        { id: uid(), desc: "Spotify", amount: 21.9, category: "assinaturas", account: "Nubank", date: "13/11", recurring: true, type: "despesa" },
        { id: uid(), desc: "Academia", amount: 129, category: "academia", account: "Inter", date: "03/11", recurring: true, type: "despesa" },
        { id: uid(), desc: "Drogasil", amount: 64, category: "saúde", account: "Nubank", date: "20/11", type: "despesa" },
        { id: uid(), desc: "Amazon", amount: 189, category: "compras", account: "Nubank", date: "24/11", type: "despesa" }
      ];
      d.debts = [
        { id: uid(), name: "Financiamento de veículo", inst: "Banco Itaú", type: "financiamento", mark: "it", contratado: 52000, original: 48000, jm: 1.42, total: 60, pagas: 28, parcela: 1180, dia: 10, saldo: 34200, antecipa: true, sit: "ativa" },
        { id: uid(), name: "Empréstimo pessoal", inst: "Nubank", type: "empréstimo", mark: "nu", contratado: 15000, original: 15000, jm: 2.19, total: 24, pagas: 14, parcela: 680, dia: 15, saldo: 8100, antecipa: true, sit: "ativa" },
        { id: uid(), name: "Reforma (CDC)", inst: "Inter", type: "empréstimo", mark: "in", contratado: 7000, original: 7000, jm: 1.89, total: 18, pagas: 9, parcela: 390, dia: 20, saldo: 3510, antecipa: true, sit: "ativa" },
        { id: uid(), name: "Notebook parcelado", inst: "Cartão Itaú", type: "parcelado", mark: "it", contratado: 4200, original: 4200, jm: 0, total: 10, pagas: 6, parcela: 420, dia: 5, saldo: 1680, antecipa: true, sit: "ativa" }
      ];
      save(d);
    },

    // ---- derivados do painel ----
    dashboard: function () {
      var d = load();
      var sum = function (arr, f) { return arr.reduce(function (a, r) { return a + (f(r) || 0); }, 0); };
      var saldo = sum(d.accounts, function (a) { return a.balance; });
      var renda = sum(d.incomes, function (i) { return i.amount; });
      var recebida = sum(d.incomes, function (i) { return i.received ? i.amount : 0; });
      var despesasList = d.transactions.filter(function (t) { return t.type !== "receita"; });
      var despesas = sum(despesasList, function (t) { return t.amount; });
      var recorrentes = sum(despesasList.filter(function (t) { return t.recurring; }), function (t) { return t.amount; });
      var variaveis = despesas - recorrentes;
      var ativas = d.debts.filter(function (x) { return x.sit !== "quitada"; });
      var debtParc = sum(ativas, function (x) { return x.parcela; });
      var saldoDevedor = sum(ativas, function (x) { return x.saldo; });
      var comprometido = debtParc + recorrentes;
      var totalSaidas = despesas + debtParc;
      var sobra = renda - totalSaidas;
      var livre = Math.max(0, renda - comprometido - variaveis);
      var pct = renda > 0 ? Math.round(comprometido / renda * 100) : 0;
      var meta = (d.settings && d.settings.meta) || 70;
      var health = pct >= 85 ? "crit" : pct >= meta ? "warn" : "good";

      // despesas por categoria
      var byCat = {};
      despesasList.forEach(function (t) { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
      var cats = Object.keys(byCat).map(function (k) { return { n: k, v: byCat[k] }; }).sort(function (a, b) { return b.v - a.v; });

      return {
        saldo: saldo, renda: renda, recebida: recebida, aReceber: renda - recebida,
        despesas: despesas, recorrentes: recorrentes, variaveis: variaveis,
        debtParc: debtParc, saldoDevedor: saldoDevedor, comprometido: comprometido,
        totalSaidas: totalSaidas, sobra: sobra, livre: livre, pct: pct, meta: meta, health: health,
        cats: cats,
        counts: { accounts: d.accounts.length, incomes: d.incomes.length, transactions: d.transactions.length, debts: ativas.length }
      };
    },

    // ---- utilitários ----
    brl: function (v, cents) {
      var s = Math.abs(Math.round((v || 0) * (cents ? 100 : 1)) / (cents ? 100 : 1));
      var txt = cents ? s.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(s).toLocaleString("pt-BR");
      return (v < 0 ? "− R$ " : "R$ ") + txt;
    },
    esc: function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); },

    // ---- UI de estado vazio + alternador ----
    applyEmptyUI: function (pageHasData) {
      if (document.body) document.body.setAttribute("data-empty", pageHasData ? "false" : "true");
      var global = this.hasData();
      Array.prototype.forEach.call(document.querySelectorAll("[data-action='toggle-empty']"), function (b) {
        b.textContent = global ? "limpar dados" : "ver dados de exemplo";
      });
    }
  };

  // alternador: semeia exemplo ou limpa tudo, depois recarrega
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-action='toggle-empty']")) {
      if (FOS.hasData()) FOS.reset(); else FOS.seed();
      location.reload();
    }
  });

  window.FOS = FOS;
})();
