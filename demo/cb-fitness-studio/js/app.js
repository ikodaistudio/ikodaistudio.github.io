/* Nucleo della demo: stato, regole di prenotazione, utilità comuni. Tutto resta in memoria nel browser. */
(function () {
  "use strict";
  const { addDays, startOfDay, DAY } = window.DemoData;
  const HOUR = 3600000;

  const App = {
    S: null,
    mode: "cliente",
    role: "chiara",
    handlers: {},
    views: {},
    ui: {}
  };

  /* ---------- formattazione ---------- */
  const fDay = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long" });
  const fDayShort = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric" });
  const fDate = new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });
  const fDateMed = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short" });
  const fTime = new Intl.DateTimeFormat("it-IT", { hour: "2-digit", minute: "2-digit" });
  const fEur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  App.fmt = {
    day: d => cap(fDay.format(d)),
    dayShort: d => fDayShort.format(d),
    date: d => (d ? fDate.format(d) : "—"),
    dateMed: d => fDateMed.format(d),
    time: d => fTime.format(d),
    eur: n => fEur.format(n),
    range: (d, min) => fTime.format(d) + "–" + fTime.format(new Date(d.getTime() + min * 60000))
  };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  App.cap = cap;

  App.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };

  App.sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();
  App.daysUntil = d => Math.round((startOfDay(d) - startOfDay(App.S.now)) / DAY);

  /* ---------- accesso ai dati ---------- */
  App.corso = id => App.S.corsi.find(c => c.id === id);
  App.staffBy = id => App.S.staff.find(s => s.id === id);
  App.cliente = id => App.S.clienti.find(c => c.id === id);
  App.me = () => App.cliente(App.S.meId);
  App.lezione = id => App.S.lezioni.find(l => l.id === id);
  App.prodotto = id => App.S.listino.find(p => p.id === id);
  App.nomeCompleto = c => c.nome + " " + c.cognome;
  App.liberi = l => l.posti - l.iscritte.length;

  App.docs = function (c, quando) {
    const d = quando || App.S.now;
    const out = { ok: true, problemi: [], avvisi: [] };
    if (!c.certificato || !c.certificato.scadenza) { out.ok = false; out.problemi.push("Certificato medico mancante"); }
    else if (c.certificato.scadenza < startOfDay(d)) { out.ok = false; out.problemi.push("Certificato medico scaduto il " + App.fmt.date(c.certificato.scadenza)); }
    else if (App.daysUntil(c.certificato.scadenza) <= 30) out.avvisi.push("Certificato in scadenza il " + App.fmt.date(c.certificato.scadenza));
    if (c.tessera.stato === "da-caricare") out.avvisi.push("Tessera in fase di caricamento");
    else if (c.tessera.scadenza && c.tessera.scadenza < d) { out.ok = false; out.problemi.push("Tessera scaduta"); }
    if (!c.firme) { out.ok = false; out.problemi.push("Moduli da firmare"); }
    return out;
  };
  App.semaforo = function (c) {
    const d = App.docs(c);
    if (!d.ok) return { cls: "bad", label: "Documenti da sistemare" };
    if (d.avvisi.length) return { cls: "warn", label: d.avvisi[0] };
    return { cls: "ok", label: "Documenti in regola" };
  };

  App.usabili = function (cid, categoria, quando) {
    const c = App.cliente(cid);
    return c.entitlements.filter(e => e.categoria === categoria && !e.sospeso && e.rimasti > 0 && e.scadenza >= startOfDay(quando || App.S.now));
  };

  /* Stato di una lezione di gruppo dal punto di vista di una cliente */
  App.statoPer = function (l, cid) {
    if (l.annullata) return { k: "annullata" };
    if (l.inizio < App.S.now) return { k: l.iscritte.includes(cid) ? "svolta" : "passata" };
    if (l.iscritte.includes(cid)) return { k: "prenotata" };
    const pos = l.attesa.indexOf(cid);
    if (pos >= 0) return { k: "attesa", pos: pos + 1 };
    if (App.liberi(l) <= 0) return { k: "completa" };
    return { k: "libera" };
  };

  App.oreAlla = l => (l.inizio - App.S.now) / HOUR;
  App.sogliaDisdetta = tipo => (tipo === "gruppo" ? App.S.impostazioni.disdettaGruppoOre : App.S.impostazioni.disdettaIndividualeOre);

  /* ---------- azioni sulle prenotazioni ---------- */
  App.prenota = function (lezioneId, cid, pag) {
    const l = App.lezione(lezioneId);
    if (!l || l.iscritte.includes(cid)) return false;
    const off = App.S.offerte.find(o => o.lezione === l.id && o.attiva && o.clienti.includes(cid));
    if (App.liberi(l) <= 0) return false;
    // un posto offerto alla lista d'attesa resta riservato a chi l'ha ricevuto
    const riservati = App.S.offerte.filter(o => o.lezione === l.id && o.attiva && !o.tutte).length;
    if (!off && riservati >= App.liberi(l)) return false;
    l.iscritte.push(cid);
    l.attesa = l.attesa.filter(x => x !== cid);
    if (off) { off.attiva = false; App.S.offerte.filter(o => o.lezione === l.id && o.tutte && o.attiva).forEach(o => (o.attiva = false)); }
    App.S.usi[l.id + "|" + cid] = App.applicaPagamento(cid, pag, App.corso(l.corso));
    App.log("prenotazione", cid, l.id);
    return true;
  };

  App.applicaPagamento = function (cid, pag, corso) {
    if (!pag) return null;
    if (pag.tipo === "ent") {
      const e = App.cliente(cid).entitlements.find(x => x.id === pag.entId);
      if (e) e.rimasti -= 1;
      return { tipo: "ent", entId: pag.entId };
    }
    if (pag.tipo === "pagamento") {
      const p = App.prodotto(pag.prodotto);
      App.movimento(cid, p, pag.metodo || "app");
      return { tipo: "pagamento", prodotto: p.id, importo: p.prezzo };
    }
    if (pag.tipo === "in-studio") return { tipo: "in-studio" };
    return null;
  };

  App.movimento = function (cid, p, metodo, descr) {
    App.S.movimenti.unshift({ id: "m" + Date.now() + Math.random(), data: new Date(App.S.now), cliente: cid, prodotto: p.id, descr: descr || p.nome, importo: p.prezzo, metodo });
  };

  App.acquista = function (cid, prodottoId, metodo) {
    const p = App.prodotto(prodottoId);
    const c = App.cliente(cid);
    App.movimento(cid, p, metodo);
    if (p.tipo === "carnet" || p.tipo === "abbonamento") {
      const e = { id: "e" + Date.now(), prodotto: p.id, nome: p.nome, categoria: p.categoria, tipo: p.tipo, totali: p.ingressi, rimasti: p.ingressi, scadenza: addDays(App.S.oggi, p.validitaGiorni), sospeso: false, rinnovoAuto: false };
      c.entitlements.unshift(e);
      return e;
    }
    if (p.tipo === "quota") c.quotaPagata = true;
    return null;
  };

  App.disdici = function (lezioneId, cid) {
    const l = App.lezione(lezioneId);
    const ore = App.oreAlla(l);
    const inTempo = ore >= App.sogliaDisdetta("gruppo");
    l.iscritte = l.iscritte.filter(x => x !== cid);
    const uso = App.S.usi[l.id + "|" + cid];
    let esito = "";
    if (inTempo) {
      if (uso && uso.tipo === "ent") {
        const e = App.cliente(cid).entitlements.find(x => x.id === uso.entId);
        if (e) e.rimasti += 1;
        esito = "L'ingresso è stato restituito al carnet.";
      } else if (uso && uso.tipo === "pagamento") {
        esito = "La lezione pagata resta come credito da usare entro 30 giorni.";
      } else esito = "Nessun ingresso è stato scalato.";
    } else esito = "La disdetta è arrivata oltre il limite, quindi la lezione viene conteggiata.";
    delete App.S.usi[l.id + "|" + cid];
    App.log("disdetta", cid, l.id);
    App.liberaPosto(l);
    return { inTempo, esito };
  };

  /* Quando si libera un posto: notifica alla prima in lista, oppure a tutte se manca poco */
  App.liberaPosto = function (l) {
    if (!l.attesa.length || App.liberi(l) <= 0) return null;
    const imp = App.S.impostazioni;
    const ore = App.oreAlla(l);
    const tutte = ore < imp.attesaTutteSottoOre;
    const giaOfferti = App.S.offerte.filter(o => o.lezione === l.id && o.attiva).flatMap(o => o.clienti);
    const candidate = l.attesa.filter(x => !giaOfferti.includes(x));
    if (!candidate.length) return null;
    const dest = tutte ? candidate : [candidate[0]];
    const off = { id: "o" + Date.now() + Math.random(), lezione: l.id, clienti: dest, tutte, attiva: true, scade: new Date(App.S.now.getTime() + imp.attesaMinuti * 60000) };
    App.S.offerte.push(off);
    const corso = App.corso(l.corso);
    dest.forEach(cid => {
      App.notifica(cid, "Si è liberato un posto", corso.nome + " · " + App.fmt.day(l.inizio) + " alle " + App.fmt.time(l.inizio) + ". " + (tutte ? "Il posto va alla prima che conferma." : "Hai " + imp.attesaMinuti + " minuti per confermare."), { offerta: off.id });
    });
    return off;
  };

  App.rinuncia = function (offId, cid) {
    const off = App.S.offerte.find(o => o.id === offId);
    if (!off) return;
    const l = App.lezione(off.lezione);
    l.attesa = l.attesa.filter(x => x !== cid);
    off.clienti = off.clienti.filter(x => x !== cid);
    if (!off.clienti.length) off.attiva = false;
    App.liberaPosto(l);
  };

  App.scadeOfferta = function (offId) {
    const off = App.S.offerte.find(o => o.id === offId);
    if (!off || !off.attiva) return;
    off.attiva = false;
    const l = App.lezione(off.lezione);
    if (!off.tutte) l.attesa = l.attesa.filter(x => !off.clienti.includes(x));
    App.liberaPosto(l);
  };

  App.entraAttesa = function (lid, cid) { const l = App.lezione(lid); if (!l.attesa.includes(cid)) l.attesa.push(cid); };
  App.esciAttesa = function (lid, cid) { const l = App.lezione(lid); l.attesa = l.attesa.filter(x => x !== cid); };

  /* ---------- appuntamenti individuali ---------- */
  App.slot = function (corsoId, docenteId, giorno) {
    const corso = App.corso(corsoId);
    const dow = ((giorno.getDay() + 6) % 7) + 1;
    const finestre = (App.S.disponibilita[docenteId] || {})[dow] || [];
    const out = [];
    const occupati = []
      .concat(App.S.appuntamenti.filter(a => a.docente === docenteId && a.stato !== "annullato").map(a => [a.inizio, a.durata]))
      .concat(App.S.lezioni.filter(l => l.docente === docenteId && !l.annullata).map(l => [l.inizio, l.durata]));
    finestre.forEach(([da, a]) => {
      const [h1, m1] = da.split(":").map(Number); const [h2, m2] = a.split(":").map(Number);
      const t = new Date(giorno); t.setHours(h1, m1, 0, 0);
      const fine = new Date(giorno); fine.setHours(h2, m2, 0, 0);
      while (t.getTime() + corso.durata * 60000 <= fine.getTime()) {
        const s = new Date(t), e = new Date(t.getTime() + corso.durata * 60000);
        const libero = !occupati.some(([oi, od]) => s < new Date(oi.getTime() + od * 60000) && e > oi);
        if (libero && s - App.S.now > 2 * HOUR) out.push(s);
        t.setMinutes(t.getMinutes() + 60);
      }
    });
    return out;
  };

  App.prenotaApp = function (cid, corsoId, docenteId, inizio, pag) {
    const corso = App.corso(corsoId);
    const a = { id: "a" + Date.now(), cliente: cid, corso: corsoId, docente: docenteId, inizio, durata: corso.durata, stato: App.S.confermaManuale[docenteId] ? "da-confermare" : "confermato", presente: false };
    App.S.appuntamenti.push(a);
    App.S.usi[a.id + "|" + cid] = App.applicaPagamento(cid, pag, corso);
    return a;
  };

  App.disdiciApp = function (aid) {
    const a = App.S.appuntamenti.find(x => x.id === aid);
    const ore = (a.inizio - App.S.now) / HOUR;
    const inTempo = ore >= App.S.impostazioni.disdettaIndividualeOre;
    a.stato = "annullato";
    const uso = App.S.usi[a.id + "|" + a.cliente];
    let esito = inTempo ? "Nessun costo." : "La disdetta è arrivata oltre il limite, quindi l'appuntamento viene conteggiato.";
    if (inTempo && uso && uso.tipo === "ent") {
      const e = App.cliente(a.cliente).entitlements.find(x => x.id === uso.entId);
      if (e) { e.rimasti += 1; esito = "L'ingresso è stato restituito al carnet."; }
    }
    return { inTempo, esito };
  };

  /* ---------- notifiche e registro ---------- */
  App.notifica = function (cid, titolo, testo, extra) {
    App.S.notifiche.unshift(Object.assign({ id: "n" + Date.now() + Math.random(), cliente: cid, titolo, testo, data: new Date(App.S.now), letta: false }, extra || {}));
    if (cid === App.S.meId && App.mode === "cliente") App.toast(titolo + ". " + testo);
  };
  App.log = function () { /* in produzione: registro degli accessi e delle modifiche */ };

  /* ---------- interfaccia comune ---------- */
  App.toast = function (msg) {
    const z = document.getElementById("toasts");
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    while (z.children.length >= 2) z.firstChild.remove();
    z.appendChild(t);
    setTimeout(() => t.classList.add("out"), 4200);
    setTimeout(() => t.remove(), 4800);
  };

  let lastFocus = null;
  App.sheet = function (opts) {
    App.closeSheet(true);
    lastFocus = document.activeElement;
    const host = opts.host || document.body;
    const wrap = document.createElement("div");
    wrap.className = "sheet-wrap" + (opts.side ? " drawer" : "");
    wrap.innerHTML = '<div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">' +
      '<div class="sheet-head"><h2 id="sheetTitle">' + App.esc(opts.title) + '</h2>' +
      '<button type="button" class="icon-btn" data-action="close-sheet" aria-label="Chiudi">' + App.icon("x") + '</button></div>' +
      '<div class="sheet-body">' + opts.body + "</div></div>";
    host.appendChild(wrap);
    App.ui.sheet = wrap;
    App.ui.sheetOpts = opts;
    requestAnimationFrame(() => {
      wrap.classList.add("in");
      const f = wrap.querySelector("[autofocus], .sheet-body button, .sheet-body input, .sheet-body select") || wrap.querySelector(".sheet .icon-btn");
      if (f) f.focus();
    });
    if (opts.onMount) opts.onMount(wrap);
    return wrap;
  };
  App.closeSheet = function (silent) {
    const w = App.ui.sheet;
    if (!w) return;
    App.ui.sheet = null;
    w.remove();
    if (!silent && lastFocus && document.body.contains(lastFocus)) lastFocus.focus();
  };

  App.icon = function (n) {
    const p = {
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      cal: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
      list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
      ticket: '<path d="M4 7.5A1.5 1.5 0 015.5 6h13A1.5 1.5 0 0120 7.5V10a2 2 0 000 4v2.5a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 16.5V14a2 2 0 000-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
      user: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
      bell: '<path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/>',
      check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
      clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><path d="M15.5 5.5a3.5 3.5 0 010 6.5M17.5 14.8c2 .6 3.4 2.2 4 4.7"/>',
      chev: '<path d="M9 6l6 6-6 6"/>',
      back: '<path d="M15 6l-6 6 6 6"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2"/>',
      home: '<path d="M4 11l8-6.5 8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
      id: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14.5 10h3.5M14.5 13h3.5"/>',
      alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
      euro: '<path d="M17 6.5A6.5 6.5 0 007.3 12 6.5 6.5 0 0017 17.5M5 10.5h8M5 13.5h8"/>',
      cog: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
      copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0014.5 4h-9A1.5 1.5 0 004 5.5v9A1.5 1.5 0 005.5 16H8"/>',
      file: '<path d="M7 3.5h7l4.5 4.5v12.5H7z"/><path d="M14 3.5V8h4.5"/>',
      lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
      card: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5h18M7 15h4"/>',
      download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>'
    }[n] || "";
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + p + "</svg>";
  };

  App.qrSvg = function (text, size) {
    if (!window.qrcode) return "";
    const q = window.qrcode(0, "M");
    q.addData(text);
    q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += "M" + c + " " + r + "h1v1h-1z";
    return '<svg viewBox="-2 -2 ' + (n + 4) + " " + (n + 4) + '" width="' + size + '" height="' + size + '" role="img" aria-label="Codice QR personale per il check-in"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#FFFDF9"/><path d="' + d + '" fill="#262B22"/></svg>';
  };

  /* ---------- ciclo di vita ---------- */
  App.on = function (name, fn) { App.handlers[name] = fn; };

  App.render = function () {
    const main = document.getElementById("main");
    const active = document.activeElement;
    const key = active && active.getAttribute && active.getAttribute("data-key");
    const scrollers = {};
    main.querySelectorAll("[data-scroll]").forEach(el => (scrollers[el.getAttribute("data-scroll")] = el.scrollTop));
    if (App.mode === "cliente") App.views.cliente(main); else App.views.staff(main);
    main.querySelectorAll("[data-scroll]").forEach(el => { const k = el.getAttribute("data-scroll"); if (k in scrollers && !App.ui.resetScroll) el.scrollTop = scrollers[k]; });
    App.ui.resetScroll = false;
    if (key) { const el = main.querySelector('[data-key="' + key + '"]'); if (el) { el.focus(); if (el.tagName === "INPUT" && el.type === "search") { const n = el.value.length; el.setSelectionRange(n, n); } } }
    document.querySelectorAll('.mode-bar [data-action="mode"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mode === App.mode)));
    document.getElementById("rolePick").hidden = App.mode !== "staff";
  };

  App.reset = function () {
    App.S = window.DemoData.build(new Date());
    App.S.offerte = [];
    App.S.usi = {};
    const me = App.me();
    const pren = App.S.lezioni.find(l => l.iscritte.includes(me.id) && l.inizio > App.S.now);
    if (pren) App.S.usi[pren.id + "|" + me.id] = { tipo: "ent", entId: me.entitlements[0].id };
    App.S.notifiche = [];
    if (pren) App.S.notifiche.push({ id: "n1", cliente: me.id, titolo: "Promemoria", testo: App.corso(pren.corso).nome + " · " + App.fmt.day(pren.inizio) + " alle " + App.fmt.time(pren.inizio) + ".", data: App.addDays(App.S.now, -1), letta: false });
    App.S.notifiche.push({ id: "n2", cliente: me.id, titolo: "Carnet in scadenza", testo: "Il carnet Reformer 1:1 scade tra 5 giorni e ha ancora 1 lezione.", data: App.addDays(App.S.now, -2), letta: false });
    App.ui = {};
  };
  App.addDays = addDays;
  App.startOfDay = startOfDay;
  App.HOUR = HOUR;

  function setTop() {
    const band = document.querySelector(".demo-band"), bar = document.querySelector(".mode-bar");
    bar.style.top = band.offsetHeight + "px";
    document.documentElement.style.setProperty("--top", band.offsetHeight + bar.offsetHeight + "px");
  }

  App.start = function () {
    App.reset();
    setTop();
    window.addEventListener("resize", setTop);
    document.addEventListener("click", function (ev) {
      const el = ev.target.closest("[data-action]");
      if (!el) return;
      const a = el.getAttribute("data-action");
      if (a === "mode") { App.mode = el.dataset.mode; App.closeSheet(true); App.ui.resetScroll = true; App.render(); window.scrollTo(0, 0); return; }
      if (a === "reset-demo") { App.closeSheet(true); App.reset(); App.render(); App.toast("Demo ripristinata."); return; }
      if (a === "close-sheet") { App.closeSheet(); return; }
      const h = App.handlers[a];
      if (h) { ev.preventDefault(); h(el, ev); }
    });
    document.addEventListener("change", function (ev) {
      const el = ev.target.closest("[data-change]");
      if (el && App.handlers[el.getAttribute("data-change")]) App.handlers[el.getAttribute("data-change")](el, ev);
    });
    document.addEventListener("submit", function (ev) {
      const f = ev.target.closest("[data-submit]");
      if (!f) return;
      ev.preventDefault();
      const h = App.handlers[f.getAttribute("data-submit")];
      if (h) h(f, ev);
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && App.ui.sheet) App.closeSheet();
      if (ev.key === "Tab" && App.ui.sheet) {
        const f = [...App.ui.sheet.querySelectorAll(".sheet button, .sheet input, .sheet select, .sheet textarea, .sheet a[href], .sheet [tabindex='0'], .sheet canvas")].filter(x => !x.disabled && x.offsetParent !== null);
        if (!f.length) return;
        if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
        else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
      }
    });
    document.getElementById("roleSel").addEventListener("change", function (ev) { App.role = ev.target.value; App.ui.staffView = "oggi"; App.render(); App.toast("Ora vedi il pannello come " + App.staffBy(App.role).nome + "."); });
    App.render();
  };

  window.App = App;
})();
