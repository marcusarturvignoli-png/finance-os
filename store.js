/* ==========================================================================
   finance os — camada de dados com backend (Supabase)
   - Cache local (localStorage) para a UI ler de forma síncrona.
   - Sincroniza com Supabase: puxa ao entrar, grava a cada mutação.
   - Segurança por RLS: cada usuário só acessa os próprios registros.
   Chave publishable e URL são públicas (feitas para o frontend).
   ========================================================================== */
(function () {
  "use strict";

  var CFG = {
    url: "https://jdjktovizwvonwmljhfo.supabase.co",
    key: "sb_publishable_6220xfkUAcnXYfBqVtFT6g_e8Skgtl2",
    ref: "jdjktovizwvonwmljhfo"
  };
  var LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
  var AUTH_STORAGE = "sb-" + CFG.ref + "-auth-token";
  var COLLS = ["accounts", "incomes", "transactions", "debts", "clients"];

  // ---- sessão (leitura síncrona do token guardado pelo supabase-js) ----
  function rawSession() {
    try {
      var raw = localStorage.getItem(AUTH_STORAGE);
      if (!raw) return null;
      var s = JSON.parse(raw);
      return s && s.currentSession ? s.currentSession : s;
    } catch (e) { return null; }
  }
  function currentUser() { var s = rawSession(); return s && s.user ? s.user : null; }
  var uid = (currentUser() || {}).id || null;
  var KEY = "fos-data" + (uid ? ":" + uid : "");

  // ---- guarda de sessão: sem login, vai para a tela de entrada ----
  var path = location.pathname;
  var isLogin = /(^|\/)login\.html$/.test(path);
  if (!uid && !isLogin) { location.replace("login.html"); }

  // ---- cliente supabase (carregado sob demanda) ----
  var sb = null, clientPromise = null;
  function client() {
    if (clientPromise) return clientPromise;
    clientPromise = new Promise(function (resolve) {
      function mk() {
        try {
          sb = window.supabase.createClient(CFG.url, CFG.key, {
            auth: { storageKey: AUTH_STORAGE, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
          });
        } catch (e) { sb = null; }
        resolve(sb);
      }
      if (window.supabase && window.supabase.createClient) return mk();
      var s = document.createElement("script"); s.src = LIB;
      s.onload = mk; s.onerror = function () { resolve(null); };
      document.head.appendChild(s);
    });
    return clientPromise;
  }

  // ---- dados ----
  function emptyData() { return { accounts: [], incomes: [], transactions: [], debts: [], clients: [], settings: {}, _settingsId: null }; }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return emptyData();
      var d = JSON.parse(raw);
      COLLS.forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
      if (!d.settings) d.settings = {};
      return d;
    } catch (e) { return emptyData(); }
  }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function newId() { try { return crypto.randomUUID(); } catch (e) { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10) + "-x"; } }
  function stripId(r) { var o = {}; for (var k in r) if (k !== "id") o[k] = r[k]; return o; }

  // ---- helpers de calendário (ganho e parcela por mês) ----
  var MES_ABBR = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function curKey() { var n = new Date(); return n.getFullYear() + "-" + p2(n.getMonth() + 1); }
  function addKey(key, k) { var p = key.split("-"); var y = +p[0], m = (+p[1]) - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + p2(m + 1); }
  function keyLabel(key) { var p = key.split("-"); return MES_ABBR[(+p[1]) - 1] + "/" + p[0]; }
  // mês (YYYY-MM) a partir de um texto de data "dd/mm" ou "dd/mm/aaaa"; null se não houver
  function dateToKey(str) {
    var s = String(str || "");
    var m = s.match(/(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?/);
    if (!m) return null;
    var mo = +m[2]; if (mo < 1 || mo > 12) return null;
    var yr = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null;
    if (!yr) { var n = new Date(); yr = n.getFullYear(); if (mo < n.getMonth() + 1) yr++; }
    return yr + "-" + p2(mo);
  }
  function incStartKey(inc) { return dateToKey(inc.date); } // sem data => recorrente desde sempre
  // gastos no mês = fixos recorrentes (todo mês) + despesas pontuais no mês da data
  function expenseInMonth(txs, key) {
    return txs.reduce(function (a, t) {
      if (t.type === "receita") return a;
      var amt = t.amount || 0;
      if (t.recurring) return a + amt;
      var sk = dateToKey(t.date) || curKey();
      return a + (sk === key ? amt : 0);
    }, 0);
  }
  function incomeInMonth(incomes, key) {
    return incomes.reduce(function (a, i) {
      var amt = i.amount || 0, sk = incStartKey(i);
      if (i.recurrence === "eventual") return a + (sk === key ? amt : 0);
      // mensal / variável: recorrente a partir do mês de início (sem data => conta sempre)
      return a + (!sk || key >= sk ? amt : 0);
    }, 0);
  }
  function debtInMonth(debts, key) {
    return debts.reduce(function (a, x) {
      var rest = (x.total || 0) - (x.pagas || 0); if (rest <= 0) return a;
      var s = x.start || curKey();
      return a + (key >= s && key <= addKey(s, rest - 1) ? (x.parcela || 0) : 0);
    }, 0);
  }

  // ---- fila de gravação (para esvaziar antes de navegar) ----
  var pending = Promise.resolve();
  function enqueue(fn) {
    pending = pending.then(function () {
      return client().then(function (c) { if (c && uid) return fn(c); });
    }).catch(function (e) { try { console.warn("[fos sync]", e && e.message || e); } catch (x) {} });
    return pending;
  }

  // ---- sincronização ----
  function pull() {
    if (!uid) return Promise.resolve(false);
    return client().then(function (c) {
      if (!c) return false;
      return c.from("fos_items").select("id,kind,data").then(function (res) {
        if (res.error) { try { console.warn("[fos pull]", res.error.message); } catch (x) {} return false; }
        var d = emptyData();
        (res.data || []).forEach(function (row) {
          if (row.kind === "settings") { d.settings = row.data || {}; d._settingsId = row.id; }
          else if (COLLS.indexOf(row.kind) >= 0) { d[row.kind].push(Object.assign({ id: row.id }, row.data || {})); }
        });
        var sigBefore = sigOf(load());
        save(d);
        return sigBefore !== sigOf(d);
      });
    });
  }
  function sigOf(d) {
    return COLLS.map(function (k) { return k + ":" + d[k].length + ":" + d[k].map(function (r) { return r.id; }).sort().join(","); }).join("|") + "|s:" + JSON.stringify(d.settings || {});
  }

  var FOS = {
    userId: uid,
    userEmail: (currentUser() || {}).email || null,

    all: load,
    list: function (coll) { return load()[coll] || []; },
    get: function (coll, id) { return (load()[coll] || []).filter(function (r) { return r.id === id; })[0] || null; },
    add: function (coll, rec) {
      var d = load(); rec = Object.assign({ id: newId() }, rec);
      d[coll] = d[coll] || []; d[coll].push(rec); save(d);
      var data = stripId(rec);
      enqueue(function (c) { return c.from("fos_items").upsert({ id: rec.id, user_id: uid, kind: coll, data: data }); });
      return rec;
    },
    update: function (coll, id, patch) {
      var d = load(); (d[coll] || []).forEach(function (r) { if (r.id === id) Object.assign(r, patch); }); save(d);
      var rec = this.get(coll, id);
      if (rec) enqueue(function (c) { return c.from("fos_items").upsert({ id: id, user_id: uid, kind: coll, data: stripId(rec) }); });
      return rec;
    },
    remove: function (coll, id) {
      var d = load(); d[coll] = (d[coll] || []).filter(function (r) { return r.id !== id; }); save(d);
      enqueue(function (c) { return c.from("fos_items").delete().eq("id", id); });
    },
    settings: function (patch) {
      var d = load();
      if (patch) {
        d.settings = Object.assign({}, d.settings, patch);
        if (!d._settingsId) d._settingsId = newId();
        save(d);
        var sid = d._settingsId, sdata = d.settings;
        enqueue(function (c) { return c.from("fos_items").upsert({ id: sid, user_id: uid, kind: "settings", data: sdata }); });
      }
      return d.settings;
    },
    flush: function () { return pending; },
    go: function (url) {
      var t = new Promise(function (r) { setTimeout(r, 1800); });
      Promise.race([pending, t]).then(function () { location.href = url; });
    },

    hasData: function () { var d = load(); return !!(d.accounts.length || d.incomes.length || d.transactions.length || d.debts.length); },

    // ---- ganho / parcela por mês (chave "YYYY-MM") ----
    curMonth: curKey,
    addMonth: addKey,
    monthLabel: keyLabel,
    incomeAt: function (key) { return incomeInMonth(load().incomes, key); },
    debtAt: function (key) { return debtInMonth(load().debts.filter(function (x) { return x.sit !== "quitada"; }), key); },
    expenseAt: function (key) { return expenseInMonth(load().transactions, key); },
    payAt: function (key) { var d = load(); return debtInMonth(d.debts.filter(function (x) { return x.sit !== "quitada"; }), key) + expenseInMonth(d.transactions, key); },

    reset: function () {
      save(emptyData());
      return enqueue(function (c) { return c.from("fos_items").delete().eq("user_id", uid); });
    },

    seed: function () {
      var d = buildSeed();
      save(d);
      var rows = [];
      COLLS.forEach(function (coll) { d[coll].forEach(function (r) { rows.push({ id: r.id, user_id: uid, kind: coll, data: stripId(r) }); }); });
      rows.push({ id: d._settingsId, user_id: uid, kind: "settings", data: d.settings });
      return enqueue(function (c) { return c.from("fos_items").upsert(rows); });
    },

    signOut: function () {
      return client().then(function (c) { if (c) return c.auth.signOut(); }).then(function () {
        try { localStorage.removeItem(KEY); } catch (e) {}
        location.replace("login.html");
      });
    },

    // ---- derivados do painel ----
    dashboard: function () {
      var d = load();
      var sum = function (arr, f) { return arr.reduce(function (a, r) { return a + (f(r) || 0); }, 0); };
      var saldo = sum(d.accounts, function (a) { return a.balance; });
      var _ck = curKey(), _nk = addKey(_ck, 1);
      // a receber no mês = receitas previstas para este mês (respeitando a data de início de cada cliente)
      var renda = incomeInMonth(d.incomes, _ck);
      var recebida = sum(d.incomes.filter(function (i) { return i.received; }), function (i) { return i.amount; });
      var despesasList = d.transactions.filter(function (t) { return t.type !== "receita"; });
      var despesas = expenseInMonth(d.transactions, _ck); // fixos recorrentes + pontuais que caem neste mês
      var recorrentes = sum(despesasList.filter(function (t) { return t.recurring; }), function (t) { return t.amount; });
      var variaveis = despesas - recorrentes;
      var ativas = d.debts.filter(function (x) { return x.sit !== "quitada"; });
      // a pagar no mês: parcela que VENCE no mês atual (e no próximo)
      var debtParc = debtInMonth(ativas, _ck);
      var debtProx = debtInMonth(ativas, _nk) + expenseInMonth(d.transactions, _nk);
      var proxLabel = keyLabel(_nk);
      var saldoDevedor = sum(ativas, function (x) { return x.saldo; });
      var comprometido = debtParc + recorrentes;
      var totalSaidas = despesas + debtParc;
      var sobra = renda - totalSaidas;
      var livre = Math.max(0, renda - comprometido - variaveis);
      var pct = renda > 0 ? Math.round(comprometido / renda * 100) : 0;
      var meta = (d.settings && d.settings.meta) || 70;
      var health = pct >= 85 ? "crit" : pct >= meta ? "warn" : "good";
      var byCat = {};
      despesasList.forEach(function (t) { byCat[t.category] = (byCat[t.category] || 0) + t.amount; });
      var cats = Object.keys(byCat).map(function (k) { return { n: k, v: byCat[k] }; }).sort(function (a, b) { return b.v - a.v; });
      return {
        saldo: saldo, renda: renda, recebida: recebida, aReceber: renda - recebida,
        despesas: despesas, recorrentes: recorrentes, variaveis: variaveis,
        debtParc: debtParc, debtProx: debtProx, proxLabel: proxLabel, saldoDevedor: saldoDevedor, comprometido: comprometido,
        totalSaidas: totalSaidas, sobra: sobra, livre: livre, pct: pct, meta: meta, health: health,
        cats: cats,
        counts: { accounts: d.accounts.length, incomes: d.incomes.length, transactions: d.transactions.length, debts: ativas.length }
      };
    },

    brl: function (v, cents) {
      var s = Math.abs(Math.round((v || 0) * (cents ? 100 : 1)) / (cents ? 100 : 1));
      var txt = cents ? s.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(s).toLocaleString("pt-BR");
      return (v < 0 ? "− R$ " : "R$ ") + txt;
    },
    esc: function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); },

    applyEmptyUI: function (pageHasData) {
      if (document.body) document.body.setAttribute("data-empty", pageHasData ? "false" : "true");
      var global = this.hasData();
      Array.prototype.forEach.call(document.querySelectorAll("[data-action='toggle-empty']"), function (b) {
        b.textContent = global ? "limpar dados" : "ver dados de exemplo";
      });
    }
  };

  function buildSeed() {
    var d = emptyData();
    d.settings = { meta: 70, rendaTipo: "mista" };
    d._settingsId = newId();
    d.accounts = [
      { id: newId(), name: "Nubank", type: "Conta de pagamento", mark: "nu", balance: 4230 },
      { id: newId(), name: "Itaú", type: "Conta corrente", mark: "it", balance: 12840 },
      { id: newId(), name: "Inter", type: "Conta digital", mark: "in", balance: 2115 }
    ];
    d.incomes = [
      { id: newId(), source: "Salário líquido", type: "salário", recurrence: "mensal", amount: 8500, date: "dia 05", account: "Itaú", received: true },
      { id: newId(), source: "Rendimentos", type: "rendimentos", recurrence: "mensal", amount: 350, date: "dia 10", account: "Itaú", received: true },
      { id: newId(), source: "Comissão de vendas", type: "comissões", recurrence: "variavel", amount: 1200, date: "dia 28", account: "Nubank", received: false },
      { id: newId(), source: "Aluguel de quitinete", type: "receita extra", recurrence: "mensal", amount: 1200, date: "dia 08", account: "Inter", received: true }
    ];
    d.transactions = [
      { id: newId(), desc: "Aluguel", amount: 2400, category: "moradia", account: "Itaú", date: "05/11", recurring: true, type: "despesa" },
      { id: newId(), desc: "Pão de Açúcar", amount: 342, category: "supermercado", account: "Itaú", date: "15/11", type: "despesa" },
      { id: newId(), desc: "Carrefour", amount: 288, category: "supermercado", account: "Itaú", date: "09/11", type: "despesa" },
      { id: newId(), desc: "iFood · Jardins", amount: 78, category: "restaurantes", account: "Nubank", date: "28/11", type: "despesa" },
      { id: newId(), desc: "Outback", amount: 164, category: "restaurantes", account: "Itaú", date: "24/11", type: "despesa" },
      { id: newId(), desc: "Posto Shell", amount: 210, category: "combustível", account: "Itaú", date: "18/11", type: "despesa" },
      { id: newId(), desc: "Uber", amount: 62, category: "transporte", account: "Nubank", date: "25/11", type: "despesa" },
      { id: newId(), desc: "Netflix", amount: 55.9, category: "assinaturas", account: "Nubank", date: "12/11", recurring: true, type: "despesa" },
      { id: newId(), desc: "Spotify", amount: 21.9, category: "assinaturas", account: "Nubank", date: "13/11", recurring: true, type: "despesa" },
      { id: newId(), desc: "Academia", amount: 129, category: "academia", account: "Inter", date: "03/11", recurring: true, type: "despesa" },
      { id: newId(), desc: "Drogasil", amount: 64, category: "saúde", account: "Nubank", date: "20/11", type: "despesa" },
      { id: newId(), desc: "Amazon", amount: 189, category: "compras", account: "Nubank", date: "24/11", type: "despesa" }
    ];
    d.debts = [
      { id: newId(), name: "Financiamento de veículo", inst: "Banco Itaú", type: "financiamento", mark: "it", contratado: 52000, original: 48000, jm: 1.42, total: 60, pagas: 28, parcela: 1180, dia: 10, saldo: 34200, antecipa: true, sit: "ativa" },
      { id: newId(), name: "Empréstimo pessoal", inst: "Nubank", type: "empréstimo", mark: "nu", contratado: 15000, original: 15000, jm: 2.19, total: 24, pagas: 14, parcela: 680, dia: 15, saldo: 8100, antecipa: true, sit: "ativa" },
      { id: newId(), name: "Reforma (CDC)", inst: "Inter", type: "empréstimo", mark: "in", contratado: 7000, original: 7000, jm: 1.89, total: 18, pagas: 9, parcela: 390, dia: 20, saldo: 3510, antecipa: true, sit: "ativa" },
      { id: newId(), name: "Notebook parcelado", inst: "Cartão Itaú", type: "parcelado", mark: "it", contratado: 4200, original: 4200, jm: 0, total: 10, pagas: 6, parcela: 420, dia: 5, saldo: 1680, antecipa: true, sit: "ativa" }
    ];
    return d;
  }

  // ---- alternador exemplo/limpar (grava no backend antes de recarregar) ----
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-action='toggle-empty']")) {
      var p = FOS.hasData() ? FOS.reset() : FOS.seed();
      var t = new Promise(function (r) { setTimeout(r, 2000); });
      Promise.race([Promise.resolve(p), t]).then(function () { location.reload(); });
      return;
    }
    if (ev.target.closest("[data-action='logout']")) { FOS.signOut(); return; }
    if (ev.target.closest("[data-action='refresh-now']")) { location.reload(); return; }
  });

  // ---- realtime: aplica mudanças vindas de outras abas/aparelhos ----
  function isEditing() { var a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
  function showToast() {
    if (document.querySelector(".fos-toast") || !document.body) return;
    var t = document.createElement("div"); t.className = "fos-toast";
    t.innerHTML = 'Dados atualizados em outro dispositivo. <button data-action="refresh-now">atualizar</button>';
    document.body.appendChild(t);
  }
  function onExternalChange() { if (isEditing()) showToast(); else location.reload(); }
  function applyRealtime(payload) {
    var d = load(), changed = false;
    var ev = payload.eventType || payload.event;
    if (ev === "DELETE") {
      var oid = payload.old && payload.old.id;
      if (oid) {
        COLLS.forEach(function (coll) { var n = d[coll].length; d[coll] = d[coll].filter(function (r) { return r.id !== oid; }); if (d[coll].length !== n) changed = true; });
        if (d._settingsId === oid) { d.settings = {}; d._settingsId = null; changed = true; }
      }
    } else {
      var row = payload.new; if (!row) return;
      if (row.kind === "settings") {
        if (JSON.stringify(d.settings) !== JSON.stringify(row.data || {})) { d.settings = row.data || {}; changed = true; }
        d._settingsId = row.id;
      } else if (COLLS.indexOf(row.kind) >= 0) {
        var rec = Object.assign({ id: row.id }, row.data || {});
        var arr = d[row.kind], found = false;
        for (var i = 0; i < arr.length; i++) { if (arr[i].id === row.id) { found = true; if (JSON.stringify(arr[i]) !== JSON.stringify(rec)) { arr[i] = rec; changed = true; } break; } }
        if (!found) { arr.push(rec); changed = true; }
      }
    }
    if (changed) { save(d); onExternalChange(); }
  }
  function startRealtime() {
    client().then(function (c) {
      if (!c || !uid) return;
      try { var tk = (rawSession() || {}).access_token; if (tk && c.realtime && c.realtime.setAuth) c.realtime.setAuth(tk); } catch (e) {}
      try {
        c.channel("fos-" + uid)
          .on("postgres_changes", { event: "*", schema: "public", table: "fos_items", filter: "user_id=eq." + uid }, applyRealtime)
          .subscribe();
      } catch (e) { try { console.warn("[fos realtime]", e && e.message || e); } catch (x) {} }
    });
  }

  // ---- barra lateral: e-mail do usuário + botão sair ----
  function decorateSidebar() {
    var foot = document.querySelector(".side-foot");
    if (!foot || !uid) return;
    var email = FOS.userEmail || "";
    var person = foot.querySelector(".person");
    if (person) {
      var b = person.querySelector("b"), sp = person.querySelector("span"), av = person.querySelector(".ava");
      if (b) b.textContent = email.split("@")[0] || "você";
      if (sp) sp.textContent = email;
      if (av) av.textContent = (email.slice(0, 2) || "me").toUpperCase();
    }
    if (!foot.querySelector("[data-action='logout']")) {
      var out = document.createElement("button");
      out.className = "theme-toggle"; out.setAttribute("data-action", "logout"); out.textContent = "sair";
      foot.appendChild(out);
    }
  }
  decorateSidebar();

  window.FOS = FOS;

  // ---- puxa do backend ao entrar; recarrega uma vez se os dados mudaram ----
  if (uid && !isLogin) {
    pull().then(function (changed) {
      if (changed && sessionStorage.getItem("fos-pulled") !== path) {
        try { sessionStorage.setItem("fos-pulled", path); } catch (e) {}
        location.reload();
        return;
      }
      startRealtime();
    });
  }
})();
