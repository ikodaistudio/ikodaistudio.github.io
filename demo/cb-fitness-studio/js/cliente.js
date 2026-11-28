/* App della cliente: prenotazioni, lista d'attesa, carnet, profilo, iscrizione. */
(function () {
  "use strict";
  const A = window.App;
  const e = A.esc, f = A.fmt, I = A.icon;
  const IMG = "https://cb-fitness-studio.com/wp-content/uploads/2026/";

  function st() {
    if (!A.ui.c) {
      let day = 0;
      while (day < 7 && !A.S.lezioni.some(l => A.sameDay(l.inizio, A.addDays(A.S.oggi, day)) && l.inizio > A.S.now)) day++;
      A.ui.c = { auth: false, tab: "corsi", sub: "gruppo", day: day % 7, filtro: "tutti", servizio: null, dayApp: day % 7 || 1 };
    }
    return A.ui.c;
  }

  /* ---------- guscio ---------- */
  A.views.cliente = function (main) {
    const c = st();
    let screen;
    if (!c.auth) screen = c.reg ? registrazione() : benvenuto();
    else screen = appShell();
    main.innerHTML =
      '<div class="client-layout">' +
      '<aside class="guide" aria-labelledby="guideT">' +
      '<p class="eyebrow">Anteprima per Chiara Belotti</p>' +
      '<h1 id="guideT">L\'app di CB Fitness Studio</h1>' +
      '<p>Le clienti vedono la programmazione, prenotano in base ai posti liberi, entrano in lista d\'attesa e gestiscono carnet, documenti e pagamenti dal telefono.</p>' +
      '<h2 class="h3">Cosa provare</h2><ol class="steps">' +
      '<li>Prenotare una lezione usando il carnet.</li>' +
      '<li>Entrare nella lista d\'attesa di una lezione completa, poi simulare la disdetta di un\'altra cliente.</li>' +
      '<li>Chiedere un Reformer 1:1 con Laura, che conferma lei le richieste.</li>' +
      '<li>Disdire una lezione e vedere quando l\'ingresso torna sul carnet.</li>' +
      '<li>Fare una nuova iscrizione, poi aprire il pannello staff come Chiara e caricare la tessera.</li></ol>' +
      '<p class="small muted">Su questo schermo l\'app è mostrata dentro una cornice da telefono. Dal cellulare occupa tutto lo schermo e si installa come un\'app dalla schermata Home.</p>' +
      "</aside>" +
      '<div class="phone" id="phone">' + screen + "</div></div>";
  };

  function header(title, extra) {
    const me = A.me();
    const nonLette = A.S.notifiche.filter(n => n.cliente === me.id && !n.letta).length;
    return '<header class="app-head"><div class="brand-mini"><img src="' + IMG + '08/logo-icon-green.png" alt="" width="25" height="32"><div><p class="hello">Ciao ' + e(me.nome) + '</p><p class="app-title">' + e(title) + "</p></div></div>" +
      (extra || "") +
      '<button type="button" class="icon-btn bell" data-action="c-notifiche" aria-label="Notifiche' + (nonLette ? ", " + nonLette + " da leggere" : "") + '">' + I("bell") + (nonLette ? '<span class="dot">' + nonLette + "</span>" : "") + "</button></header>";
  }

  function appShell() {
    const c = st();
    const tabs = [["corsi", "Prenota", "cal"], ["mie", "Le mie lezioni", "list"], ["carnet", "Carnet", "ticket"], ["profilo", "Profilo", "user"]];
    const titoli = { corsi: "Prenota", mie: "Le mie lezioni", carnet: "Carnet e pagamenti", profilo: "Profilo e documenti" };
    let body = "";
    if (c.tab === "corsi") body = viewCorsi();
    if (c.tab === "mie") body = viewMie();
    if (c.tab === "carnet") body = viewCarnet();
    if (c.tab === "profilo") body = viewProfilo();
    return header(titoli[c.tab]) +
      '<div class="app-body" data-scroll="phone">' + bannerDocs() + body + "</div>" +
      '<nav class="tabbar" aria-label="Sezioni dell\'app">' +
      tabs.map(t => '<button type="button" data-action="c-tab" data-tab="' + t[0] + '" ' + (c.tab === t[0] ? 'aria-current="page"' : "") + ">" + I(t[2]) + "<span>" + t[1] + "</span></button>").join("") +
      "</nav>";
  }

  function bannerDocs() {
    const me = A.me();
    const d = A.docs(me);
    const offerte = A.S.offerte.filter(o => o.attiva && o.clienti.includes(me.id));
    let out = "";
    offerte.forEach(o => {
      const l = A.lezione(o.lezione);
      out += '<div class="banner accent" role="status"><p><strong>Posto disponibile per te</strong> ' + e(A.corso(l.corso).nome) + " · " + f.day(l.inizio) + " alle " + f.time(l.inizio) + ". " + (o.tutte ? "Va alla prima che conferma." : "Conferma entro le " + f.time(o.scade) + ".") + '</p><div class="row"><button type="button" class="btn sm dark" data-action="c-prenota" data-id="' + l.id + '">Conferma</button><button type="button" class="btn sm ghost" data-action="c-rinuncia" data-id="' + o.id + '">Rinuncio</button></div></div>';
    });
    if (!d.ok) out += '<div class="banner bad" role="status"><p><strong>Non puoi prenotare.</strong> ' + e(d.problemi.join(". ")) + '.</p><button type="button" class="btn sm dark" data-action="c-tab" data-tab="profilo">Aggiorna i documenti</button></div>';
    else if (me.tessera.stato === "da-caricare") out += '<div class="banner" role="status"><p>La tua iscrizione è completa. Lo studio sta caricando la tessera sul portale dell\'ente: riceverai una notifica appena è attiva. Nel frattempo puoi già prenotare.</p></div>';
    return out;
  }

  /* ---------- benvenuto ---------- */
  function benvenuto() {
    return '<div class="welcome" style="--hero:url(' + IMG + '07/hero.jpg)">' +
      '<div class="welcome-in"><img src="' + IMG + '07/logo-white.png" alt="CB Fitness Studio, Chiara Belotti" class="welcome-logo" width="180" height="136">' +
      '<p class="welcome-sub">Lezioni in miniclass fino a 5 persone, personal training e Reformer a Mazzano.</p>' +
      '<div class="welcome-actions"><button type="button" class="btn light" data-action="c-login">Entra come cliente già iscritta</button>' +
      '<button type="button" class="btn outline-light" data-action="c-nuova">Nuova iscrizione</button>' +
      '<p class="welcome-note">Nella versione definitiva qui si accede con email e password, oppure con Google o Apple.</p></div></div></div>';
  }

  /* ---------- prenotazioni di gruppo ---------- */
  function dayStrip(selected, action, from, count) {
    let h = '<div class="day-strip" role="group" aria-label="Scegli il giorno">';
    for (let i = from; i < from + count; i++) {
      const d = A.addDays(A.S.oggi, i);
      const dow = d.toLocaleDateString("it-IT", { weekday: "short" }).replace(".", "");
      h += '<button type="button" data-key="' + action + i + '" data-action="' + action + '" data-day="' + i + '" aria-pressed="' + (selected === i) + '" aria-label="' + e(f.day(d)) + '"><span>' + (i === 0 ? "oggi" : e(dow)) + "</span><strong>" + d.getDate() + "</strong></button>";
    }
    return h + "</div>";
  }

  function viewCorsi() {
    const c = st();
    let h = '<div class="seg full" role="group" aria-label="Tipo di prenotazione">' +
      '<button type="button" data-action="c-sub" data-sub="gruppo" aria-pressed="' + (c.sub === "gruppo") + '">Lezioni in miniclass</button>' +
      '<button type="button" data-action="c-sub" data-sub="app" aria-pressed="' + (c.sub === "app") + '">Appuntamenti 1:1</button></div>';
    if (c.sub === "app") return h + viewApp();
    h += dayStrip(c.day, "c-day", 0, 14);
    const gruppi = A.S.corsi.filter(x => x.tipo === "gruppo");
    h += '<div class="chips" role="group" aria-label="Filtra per corso"><button type="button" data-action="c-filtro" data-f="tutti" aria-pressed="' + (c.filtro === "tutti") + '">Tutti</button>' +
      gruppi.map(g => '<button type="button" data-action="c-filtro" data-f="' + g.id + '" aria-pressed="' + (c.filtro === g.id) + '">' + e(g.nome) + "</button>").join("") + "</div>";
    const giorno = A.addDays(A.S.oggi, c.day);
    const me = A.me();
    const lez = A.S.lezioni.filter(l => A.sameDay(l.inizio, giorno) && (c.filtro === "tutti" || l.corso === c.filtro) && l.inizio > A.S.now);
    h += '<h2 class="day-title">' + f.day(giorno) + "</h2>";
    if (!lez.length) return h + '<p class="empty">Nessuna lezione disponibile in questo giorno.</p>';
    h += '<ul class="cards">' + lez.map(l => lessonCard(l, me)).join("") + "</ul>";
    return h;
  }

  function lessonCard(l, me) {
    const corso = A.corso(l.corso);
    const doc = A.staffBy(l.docente);
    const s = A.statoPer(l, me.id);
    const lib = A.liberi(l);
    const off = A.S.offerte.find(o => o.attiva && o.lezione === l.id && o.clienti.includes(me.id));
    let posti = l.annullata ? '<span class="pill bad">Annullata</span>' : lib > 0 ? '<span class="pill ' + (lib === 1 ? "warn" : "ok") + '">' + (lib === 1 ? "1 posto libero" : lib + " posti liberi") + "</span>" : '<span class="pill">Completa' + (l.attesa.length ? " · " + l.attesa.length + " in attesa" : "") + "</span>";
    let act = "";
    if (off) act = '<button type="button" class="btn sm dark" data-action="c-prenota" data-id="' + l.id + '">Conferma il posto</button>';
    else if (s.k === "libera") act = '<button type="button" class="btn sm dark" data-key="p' + l.id + '" data-action="c-prenota" data-id="' + l.id + '">Prenota</button>';
    else if (s.k === "prenotata") act = '<span class="pill ok strong">' + I("check") + "Prenotata</span>" + '<button type="button" class="btn sm ghost" data-action="c-disdici" data-id="' + l.id + '">Disdici</button>';
    else if (s.k === "completa") act = '<button type="button" class="btn sm sage" data-key="w' + l.id + '" data-action="c-attesa" data-id="' + l.id + '">Entra in lista d\'attesa</button>';
    else if (s.k === "attesa") act = '<span class="pill warn">In lista · posizione ' + s.pos + '</span><button type="button" class="btn sm ghost" data-action="c-esci-attesa" data-id="' + l.id + '">Esci</button>';
    let demo = "";
    if (s.k === "attesa" && !off) demo = '<button type="button" class="demo-link" data-action="c-sim-disdetta" data-id="' + l.id + '">Simula: un\'altra cliente disdice</button>';
    return '<li class="card lesson' + (s.k === "prenotata" ? " mine" : "") + (off ? " offered" : "") + '"><div class="lesson-time"><strong>' + f.time(l.inizio) + "</strong><span>" + l.durata + " min</span></div>" +
      '<div class="lesson-main"><h3>' + e(corso.nome) + '</h3><p class="muted">con ' + e(doc.nome) + "</p>" + posti + '<div class="lesson-act">' + act + "</div>" + demo + "</div></li>";
  }

  /* ---------- appuntamenti 1:1 ---------- */
  function viewApp() {
    const c = st();
    const servizi = A.S.corsi.filter(x => x.tipo === "individuale");
    let h = '<ul class="svc">' + servizi.map(s => {
      const d = A.staffBy(s.docente);
      return '<li><button type="button" class="svc-btn" data-action="c-servizio" data-id="' + s.id + '" aria-pressed="' + (c.servizio === s.id) + '"><strong>' + e(s.nome) + "</strong><span>con " + e(d.nome) + " · " + s.durata + " min</span></button></li>";
    }).join("") + "</ul>";
    if (!c.servizio) return h + '<p class="empty">Scegli il tipo di appuntamento per vedere gli orari liberi.</p>';
    const s = A.corso(c.servizio);
    h += '<p class="note">' + e(s.descr) + (A.S.confermaManuale[s.docente] ? " Le richieste vengono confermate da " + e(A.staffBy(s.docente).nome) + ", di solito in giornata." : " La prenotazione è confermata subito.") + "</p>";
    h += dayStrip(c.dayApp, "c-day-app", 0, 14);
    const g = A.addDays(A.S.oggi, c.dayApp);
    const slot = A.slot(s.id, s.docente, g);
    h += '<h2 class="day-title">' + f.day(g) + "</h2>";
    if (!slot.length) return h + '<p class="empty">Nessun orario libero in questo giorno.</p>';
    h += '<div class="slots">' + slot.map(t => '<button type="button" data-action="c-slot" data-t="' + t.getTime() + '">' + f.time(t) + "</button>").join("") + "</div>";
    return h;
  }

  /* ---------- le mie lezioni ---------- */
  function viewMie() {
    const me = A.me();
    const prossime = A.S.lezioni.filter(l => l.iscritte.includes(me.id) && l.inizio > A.S.now && !l.annullata).map(l => ({ k: "l", d: l.inizio, o: l }))
      .concat(A.S.appuntamenti.filter(a => a.cliente === me.id && a.inizio > A.S.now && a.stato !== "annullato").map(a => ({ k: "a", d: a.inizio, o: a })))
      .sort((x, y) => x.d - y.d);
    const attese = A.S.lezioni.filter(l => l.attesa.includes(me.id) && l.inizio > A.S.now);
    const storico = A.S.lezioni.filter(l => l.inizio < A.S.now && l.iscritte.includes(me.id)).reverse();
    let h = '<h2 class="sec">In programma</h2>';
    if (!prossime.length) h += '<p class="empty">Nessuna prenotazione. <button type="button" class="link-btn" data-action="c-tab" data-tab="corsi">Vai al calendario</button></p>';
    else h += '<ul class="cards">' + prossime.map(x => {
      const corso = A.corso(x.o.corso);
      const doc = A.staffBy(x.o.docente);
      const daConf = x.k === "a" && x.o.stato === "da-confermare";
      return '<li class="card row-card"><div><p class="when">' + f.day(x.d) + " · " + f.range(x.d, x.o.durata) + "</p><h3>" + e(corso.nome) + '</h3><p class="muted">con ' + e(doc.nome) + "</p>" + (daConf ? '<span class="pill warn">In attesa di conferma</span>' : '<span class="pill ok">Confermata</span>') + "</div>" +
        '<button type="button" class="btn sm ghost" data-action="' + (x.k === "l" ? "c-disdici" : "c-disdici-app") + '" data-id="' + x.o.id + '">Disdici</button></li>';
    }).join("") + "</ul>";
    if (attese.length) {
      h += '<h2 class="sec">Liste d\'attesa</h2><ul class="cards">' + attese.map(l => '<li class="card row-card"><div><p class="when">' + f.day(l.inizio) + " · " + f.time(l.inizio) + "</p><h3>" + e(A.corso(l.corso).nome) + '</h3><span class="pill warn">Posizione ' + (l.attesa.indexOf(me.id) + 1) + '</span></div><button type="button" class="btn sm ghost" data-action="c-esci-attesa" data-id="' + l.id + '">Esci</button></li>').join("") + "</ul>";
    }
    h += '<h2 class="sec">Storico presenze</h2><p class="muted small">' + me.presenze + " lezioni frequentate dall'iscrizione.</p>";
    h += '<ul class="history">' + storico.slice(0, 6).map(l => "<li><span>" + f.dateMed(l.inizio) + "</span><span>" + e(A.corso(l.corso).nome) + "</span><span>" + (l.presenti.includes(me.id) ? "Presente" : "Assente") + "</span></li>").join("") + "</ul>";
    return h;
  }

  /* ---------- carnet ---------- */
  function viewCarnet() {
    const me = A.me();
    let h = '<h2 class="sec">I tuoi carnet</h2>';
    if (!me.entitlements.length) h += '<p class="empty">Nessun carnet attivo.</p>';
    h += '<ul class="cards">' + me.entitlements.map(en => {
      const gg = A.daysUntil(en.scadenza);
      const pct = Math.round((en.rimasti / en.totali) * 100);
      const scad = gg < 0 ? '<span class="pill bad">Scaduto</span>' : gg <= 7 ? '<span class="pill warn">Scade tra ' + gg + (gg === 1 ? " giorno" : " giorni") + "</span>" : '<span class="pill">Valido fino al ' + f.date(en.scadenza) + "</span>";
      return '<li class="card pass"><h3>' + e(en.nome) + '</h3><p class="big">' + en.rimasti + '<span> di ' + en.totali + ' lezioni</span></p><div class="bar" role="img" aria-label="' + en.rimasti + " lezioni rimaste su " + en.totali + '"><i style="width:' + pct + '%"></i></div>' + scad + (en.sospeso ? ' <span class="pill">Sospeso dallo studio</span>' : "") +
        (en.tipo === "abbonamento" ? '<label class="switch"><input type="checkbox" data-change="c-rinnovo" data-id="' + en.id + '" ' + (en.rinnovoAuto ? "checked" : "") + '><span>Rinnovo automatico ogni mese</span></label>' : "") + "</li>";
    }).join("") + "</ul>";
    h += '<h2 class="sec">Acquista</h2><ul class="shop">' + A.S.listino.filter(p => p.tipo === "carnet" || p.tipo === "abbonamento").map(p => '<li><div><strong>' + e(p.nome) + '</strong><span class="muted small">' + (p.tipo === "abbonamento" ? "Valido 30 giorni" : "Valido " + Math.round(p.validitaGiorni / 30) + " mesi") + '</span></div><button type="button" class="btn sm dark" data-action="c-compra" data-id="' + p.id + '">' + f.eur(p.prezzo) + "</button></li>").join("") + "</ul>";
    const mov = A.S.movimenti.filter(m => m.cliente === me.id).slice(0, 6);
    h += '<h2 class="sec">Pagamenti</h2>' + (mov.length ? '<ul class="history">' + mov.map(m => "<li><span>" + f.dateMed(m.data) + "</span><span>" + e(m.descr) + "</span><span>" + f.eur(m.importo) + "</span></li>").join("") + "</ul>" : '<p class="empty">Nessun pagamento registrato.</p>') + '<p class="small muted">Per ogni pagamento l\'app invia la ricevuta via email.</p>';
    return h;
  }

  /* ---------- profilo ---------- */
  function viewProfilo() {
    const me = A.me();
    const sem = A.semaforo(me);
    const cg = A.daysUntil(me.certificato.scadenza);
    let h = '<div class="card qr-card"><div class="qr">' + A.qrSvg("CBFS-DEMO-" + me.id, 168) + '</div><div><h2 class="h3">Il tuo codice d\'ingresso</h2><p class="muted small">Mostralo all\'arrivo: lo staff lo inquadra e registra la presenza.</p></div></div>';
    h += '<h2 class="sec">Documenti</h2><ul class="doclist">' +
      '<li><span class="state ' + (me.tessera.stato === "attiva" ? "ok" : "warn") + '" aria-hidden="true"></span><div><strong>Tessera dell\'ente</strong><p class="muted small">' + (me.tessera.stato === "attiva" ? "N. " + e(me.tessera.numero) + " · valida fino al " + f.date(me.tessera.scadenza) : "In caricamento da parte dello studio") + "</p></div></li>" +
      '<li><span class="state ' + (cg < 0 ? "bad" : cg <= 30 ? "warn" : "ok") + '" aria-hidden="true"></span><div><strong>Certificato medico</strong><p class="muted small">' + e(me.certificato.tipo) + " · " + (cg < 0 ? "scaduto il " : "valido fino al ") + f.date(me.certificato.scadenza) + '</p></div><button type="button" class="btn sm ghost" data-action="c-certificato">Aggiorna</button></li>' +
      '<li><span class="state ok" aria-hidden="true"></span><div><strong>Moduli firmati</strong><p class="muted small">Iscrizione, regolamento, informativa privacy</p></div></li></ul>' +
      '<p class="small ' + sem.cls + '-text">' + e(sem.label) + "</p>";
    h += '<h2 class="sec">Preferenze</h2>' +
      '<label class="switch"><input type="checkbox" data-change="c-foto" ' + (me.consensoFoto ? "checked" : "") + '><span>Consenso a comparire in foto e video dello studio</span></label>' +
      '<label class="switch"><input type="checkbox" checked><span>Promemoria il giorno prima e 3 ore prima della lezione</span></label>';
    h += '<h2 class="sec">I tuoi dati</h2><div class="stack">' +
      '<button type="button" class="btn ghost" data-action="c-privacy" data-k="export">' + I("download") + "Scarica una copia dei miei dati</button>" +
      '<button type="button" class="btn ghost" data-action="c-privacy" data-k="delete">Chiedi la cancellazione dell\'account</button>' +
      '<button type="button" class="btn ghost" data-action="c-logout">Esci</button></div>';
    h += '<p class="small muted contact">CB Fitness Studio · Viale Conti Emili 4, Mazzano (BS) · <a href="https://wa.me/393519575897">WhatsApp 351 957 5897</a></p>';
    return h;
  }

  /* ---------- prenotazione: scelta del pagamento ---------- */
  function phone() { return document.getElementById("phone"); }

  function sheetPrenota(target) {
    // target: {kind:'l', l} oppure {kind:'a', corso, docente, inizio}
    const me = A.me();
    const corso = A.corso(target.kind === "l" ? target.l.corso : target.corso);
    const inizio = target.kind === "l" ? target.l.inizio : target.inizio;
    const doc = A.staffBy(target.kind === "l" ? target.l.docente : target.docente);
    const docs = A.docs(me, inizio);
    let body = '<div class="summary"><p class="when">' + f.day(inizio) + " · " + f.range(inizio, corso.durata) + "</p><h3>" + e(corso.nome) + '</h3><p class="muted">con ' + e(doc.nome) + " · CB Fitness Studio, Mazzano</p></div>";
    if (!docs.ok) {
      body += '<div class="banner bad"><p>' + e(docs.problemi.join(". ")) + '. Per prenotare carica un certificato valido.</p></div><button type="button" class="btn dark full" data-action="c-certificato">Carica il certificato</button>';
      return A.sheet({ host: phone(), title: "Prenotazione", body });
    }
    const usabili = A.usabili(me.id, corso.categoria, inizio);
    const singola = A.S.listino.find(p => p.tipo === "singola" && p.categoria === corso.categoria);
    body += '<form data-submit="c-conferma-pren"><fieldset><legend>Come vuoi pagare</legend>';
    usabili.forEach((u, i) => {
      body += '<label class="opt"><input type="radio" name="pag" value="ent:' + u.id + '" ' + (i === 0 ? "checked" : "") + '><span><strong>' + e(u.nome) + '</strong><span class="muted small">Usa 1 lezione · ne restano ' + u.rimasti + "</span></span></label>";
    });
    body += '<label class="opt"><input type="radio" name="pag" value="paga" ' + (!usabili.length ? "checked" : "") + '><span><strong>Paga ora ' + f.eur(singola.prezzo) + '</strong><span class="muted small">Carta, Apple Pay o Google Pay</span></span></label>';
    body += '<label class="opt"><input type="radio" name="pag" value="studio"><span><strong>Pago in studio</strong><span class="muted small">Con POS o contanti, il giorno della lezione</span></span></label></fieldset>';
    const ore = A.sogliaDisdetta(corso.tipo);
    body += '<p class="note">Disdetta gratuita fino a ' + ore + " ore prima. Dopo, la lezione viene conteggiata." + (target.kind === "a" && A.S.confermaManuale[doc.id] ? " " + e(doc.nome) + " conferma la richiesta e ricevi una notifica." : "") + "</p>";
    body += '<button type="submit" class="btn dark full">' + (target.kind === "a" && A.S.confermaManuale[doc.id] ? "Invia la richiesta" : "Conferma la prenotazione") + "</button></form>";
    A.ui.target = target;
    A.sheet({ host: phone(), title: "Prenotazione", body });
  }

  function checkout(titolo, importo, onPaid) {
    const body = '<div class="checkout"><p class="muted">' + e(titolo) + '</p><p class="amount">' + f.eur(importo) + "</p>" +
      '<button type="button" class="btn pay apple" data-action="c-paga">Paga con Apple Pay</button>' +
      '<button type="button" class="btn pay gpay" data-action="c-paga">Paga con Google Pay</button>' +
      '<button type="button" class="btn ghost full" data-action="c-paga">' + I("card") + "Carta di credito o debito</button>" +
      '<p class="secure">' + I("lock") + "Nella versione definitiva il pagamento avviene sulla pagina protetta di Stripe. I dati della carta non passano mai dall'app né dai server dello studio. In questa demo nessun pagamento è reale.</p></div>";
    A.ui.onPaid = onPaid;
    A.sheet({ host: phone(), title: "Pagamento", body });
  }

  /* ---------- handler ---------- */
  A.on("c-login", () => { const c = st(); c.auth = true; c.tab = "corsi"; A.render(); });
  A.on("c-logout", () => { const c = st(); c.auth = false; c.reg = null; A.S.meId = "c1"; A.render(); });
  A.on("c-tab", el => { const c = st(); c.tab = el.dataset.tab; A.closeSheet(true); A.ui.resetScroll = true; A.render(); });
  A.on("c-sub", el => { st().sub = el.dataset.sub; A.render(); });
  A.on("c-day", el => { st().day = +el.dataset.day; A.render(); });
  A.on("c-day-app", el => { st().dayApp = +el.dataset.day; A.render(); });
  A.on("c-filtro", el => { st().filtro = el.dataset.f; A.render(); });
  A.on("c-servizio", el => { st().servizio = el.dataset.id; A.render(); });

  A.on("c-prenota", el => sheetPrenota({ kind: "l", l: A.lezione(el.dataset.id) }));
  A.on("c-slot", el => { const s = A.corso(st().servizio); sheetPrenota({ kind: "a", corso: s.id, docente: s.docente, inizio: new Date(+el.dataset.t) }); });

  function concludi(pag) {
    const t = A.ui.target;
    const me = A.me();
    if (t.kind === "l") {
      const ok = A.prenota(t.l.id, me.id, pag);
      A.closeSheet(true);
      if (!ok) { A.toast("Il posto non è più disponibile."); A.render(); return; }
      A.notifica(me.id, "Prenotazione confermata", A.corso(t.l.corso).nome + " · " + f.day(t.l.inizio) + " alle " + f.time(t.l.inizio) + ". Riceverai un promemoria il giorno prima.");
    } else {
      const a = A.prenotaApp(me.id, t.corso, t.docente, t.inizio, pag);
      A.closeSheet(true);
      if (a.stato === "da-confermare") A.notifica(me.id, "Richiesta inviata", A.corso(t.corso).nome + " · " + f.day(t.inizio) + " alle " + f.time(t.inizio) + ". " + A.staffBy(t.docente).nome + " la conferma a breve.");
      else A.notifica(me.id, "Appuntamento confermato", A.corso(t.corso).nome + " · " + f.day(t.inizio) + " alle " + f.time(t.inizio) + ".");
    }
    A.render();
  }

  A.on("c-conferma-pren", form => {
    const v = new FormData(form).get("pag");
    const t = A.ui.target;
    const corso = A.corso(t.kind === "l" ? t.l.corso : t.corso);
    if (v && v.startsWith("ent:")) return concludi({ tipo: "ent", entId: v.slice(4) });
    if (v === "studio") return concludi({ tipo: "in-studio" });
    const singola = A.S.listino.find(p => p.tipo === "singola" && p.categoria === corso.categoria);
    checkout(singola.nome, singola.prezzo, () => concludi({ tipo: "pagamento", prodotto: singola.id, metodo: "app" }));
  });

  A.on("c-paga", el => {
    const sh = el.closest(".sheet-body");
    sh.innerHTML = '<div class="checkout"><div class="spinner" aria-hidden="true"></div><p role="status">Pagamento in corso…</p></div>';
    setTimeout(() => { const fn = A.ui.onPaid; A.ui.onPaid = null; if (fn) fn(); A.toast("Pagamento simulato completato. Ricevuta inviata via email."); }, 900);
  });

  A.on("c-compra", el => {
    const p = A.prodotto(el.dataset.id);
    checkout(p.nome, p.prezzo, () => { A.acquista(A.S.meId, p.id, "app"); A.closeSheet(true); A.render(); });
  });

  A.on("c-rinnovo", el => { const en = A.me().entitlements.find(x => x.id === el.dataset.id); en.rinnovoAuto = el.checked; A.toast(el.checked ? "Rinnovo automatico attivato. Puoi disattivarlo quando vuoi." : "Rinnovo automatico disattivato."); });
  A.on("c-foto", el => { A.me().consensoFoto = el.checked; A.toast("Preferenza salvata."); });

  A.on("c-disdici", el => {
    const l = A.lezione(el.dataset.id);
    const ore = A.oreAlla(l);
    const soglia = A.sogliaDisdetta("gruppo");
    const inTempo = ore >= soglia;
    const body = '<div class="summary"><p class="when">' + f.day(l.inizio) + " · " + f.time(l.inizio) + "</p><h3>" + e(A.corso(l.corso).nome) + "</h3></div>" +
      '<div class="banner ' + (inTempo ? "" : "bad") + '"><p>' + (inTempo ? "Mancano più di " + soglia + " ore: la disdetta è gratuita e la lezione torna sul carnet." : "Mancano meno di " + soglia + " ore: la lezione verrà comunque conteggiata.") + "</p></div>" +
      '<button type="button" class="btn dark full" data-action="c-disdici-ok" data-id="' + l.id + '">Disdici la lezione</button>' +
      (inTempo ? "" : '<button type="button" class="demo-link" data-action="c-disdici-ok" data-id="' + l.id + '" data-forza="1">Solo per la demo, nessuna differenza: conferma comunque</button>');
    A.sheet({ host: phone(), title: "Disdici", body });
  });
  A.on("c-disdici-ok", el => {
    const r = A.disdici(el.dataset.id, A.S.meId);
    A.closeSheet(true);
    A.toast("Lezione disdetta. " + r.esito);
    A.render();
  });
  A.on("c-disdici-app", el => {
    const r = A.disdiciApp(el.dataset.id);
    A.toast("Appuntamento disdetto. " + r.esito);
    A.render();
  });

  A.on("c-attesa", el => {
    A.entraAttesa(el.dataset.id, A.S.meId);
    const l = A.lezione(el.dataset.id);
    A.toast("Sei in lista d'attesa, posizione " + (l.attesa.indexOf(A.S.meId) + 1) + ". Se si libera un posto ricevi una notifica.");
    A.render();
  });
  A.on("c-esci-attesa", el => { A.esciAttesa(el.dataset.id, A.S.meId); A.toast("Sei uscita dalla lista d'attesa."); A.render(); });
  A.on("c-sim-disdetta", el => {
    const l = A.lezione(el.dataset.id);
    // le clienti davanti in lista rinunciano, così la demo arriva subito a Giulia
    const davanti = l.attesa.slice(0, l.attesa.indexOf(A.S.meId));
    l.attesa = l.attesa.filter(x => !davanti.includes(x));
    const altra = l.iscritte.find(x => x !== A.S.meId);
    if (altra) { l.iscritte = l.iscritte.filter(x => x !== altra); A.liberaPosto(l); }
    A.render();
  });
  A.on("c-rinuncia", el => { A.rinuncia(el.dataset.id, A.S.meId); A.toast("Hai lasciato il posto alla prossima in lista."); A.render(); });

  A.on("c-notifiche", () => {
    const me = A.me();
    const list = A.S.notifiche.filter(n => n.cliente === me.id);
    list.forEach(n => (n.letta = true));
    const body = list.length ? '<ul class="notif">' + list.map(n => "<li><strong>" + e(n.titolo) + "</strong><p>" + e(n.testo) + '</p><span class="muted small">' + f.dateMed(n.data) + "</span></li>").join("") + "</ul>" : '<p class="empty">Nessuna notifica.</p>';
    A.sheet({ host: phone(), title: "Notifiche", body });
    const b = document.querySelector(".bell .dot"); if (b) b.remove();
  });

  A.on("c-certificato", () => {
    const body = '<form data-submit="c-cert-ok"><p class="muted">Carica il nuovo certificato medico per l\'attività sportiva non agonistica. Lo vede solo la titolare dello studio.</p>' +
      '<label class="field"><span>Data di rilascio</span><input type="date" name="data" required value="' + A.S.oggi.toISOString().slice(0, 10) + '"></label>' +
      '<button type="button" class="btn ghost full" data-action="c-file">' + I("file") + '<span id="fileLbl">Allega il file (simulato)</span></button>' +
      '<p class="small muted">Formati accettati PDF o foto. Il file viene cifrato e conservato solo per il tempo necessario.</p>' +
      '<button type="submit" class="btn dark full">Salva il certificato</button></form>';
    A.sheet({ host: phone(), title: "Certificato medico", body });
  });
  A.on("c-file", () => { const l = document.getElementById("fileLbl"); if (l) l.textContent = "certificato-medico.pdf allegato"; if (st().reg) st().reg.d.certFile = true; });
  A.on("c-cert-ok", form => {
    const d = new Date(new FormData(form).get("data"));
    const me = A.me();
    me.certificato = { tipo: "Non agonistico", scadenza: A.addDays(d, 365), file: "certificato-medico.pdf", nuovo: true };
    A.closeSheet(true);
    A.toast("Certificato salvato, valido fino al " + f.date(me.certificato.scadenza) + ".");
    A.render();
  });
  A.on("c-privacy", el => {
    A.toast(el.dataset.k === "export" ? "Nella versione definitiva ricevi via email un file con tutti i tuoi dati." : "Nella versione definitiva la richiesta arriva alla titolare, che la gestisce entro i tempi di legge.");
  });

  /* ---------- nuova iscrizione ---------- */
  const PASSI = ["Dati personali", "Certificato medico", "Moduli e firma", "Quota di iscrizione"];
  A.on("c-nuova", () => { st().reg = { step: 0, d: {} }; A.render(); });
  A.on("c-reg-back", () => { const r = st().reg; if (r.step === 0) st().reg = null; else r.step--; A.render(); });
  A.on("c-reg-esempio", () => {
    st().reg.d = Object.assign(st().reg.d, { nome: "Martina", cognome: "Rossi", nascita: "1994-05-12", luogo: "Brescia", cf: "XXXXXXXXXXXXXXXX", indirizzo: "Via di esempio 1, Mazzano (BS)", tel: "000 000 0000", email: "martina.rossi@esempio.it" });
    A.render();
  });

  function registrazione() {
    const r = st().reg;
    const d = r.d;
    let h = '<header class="app-head reg-head"><button type="button" class="icon-btn" data-action="c-reg-back" aria-label="Indietro">' + I("back") + '</button><div><p class="hello">Nuova iscrizione · passo ' + (r.step + 1) + " di 4</p><p class=\"app-title\">" + PASSI[r.step] + "</p></div></header>" +
      '<div class="progress" aria-hidden="true"><i style="width:' + ((r.step + 1) * 25) + '%"></i></div><div class="app-body" data-scroll="phone">';
    if (r.step === 0) {
      h += '<form data-submit="c-reg-next" class="form"><p class="muted small">Servono per il tesseramento all\'ente di promozione sportiva. <button type="button" class="link-btn" data-action="c-reg-esempio">Compila con dati di esempio</button></p>' +
        fld("nome", "Nome", d.nome, "text", "given-name") + fld("cognome", "Cognome", d.cognome, "text", "family-name") +
        fld("nascita", "Data di nascita", d.nascita, "date", "bday") + fld("luogo", "Luogo di nascita", d.luogo, "text") +
        fld("cf", "Codice fiscale", d.cf, "text", "", 'maxlength="16" minlength="16" pattern="[A-Za-z0-9]{16}" style="text-transform:uppercase"') +
        fld("indirizzo", "Indirizzo di residenza", d.indirizzo, "text", "street-address") + fld("tel", "Telefono", d.tel, "tel", "tel") + fld("email", "Email", d.email, "email", "email") +
        '<button type="submit" class="btn dark full">Continua</button></form>';
    }
    if (r.step === 1) {
      h += '<form data-submit="c-reg-next" class="form"><p class="muted small">Per frequentare lo studio serve un certificato medico per attività sportiva non agonistica in corso di validità.</p>' +
        '<label class="field"><span>Tipo di certificato</span><select name="certTipo"><option>Non agonistico</option><option>Agonistico</option></select></label>' +
        fld("certData", "Data di rilascio", d.certData || A.S.oggi.toISOString().slice(0, 10), "date") +
        '<button type="button" class="btn ghost full" data-action="c-file">' + I("file") + '<span id="fileLbl">' + (d.certFile ? "certificato-medico.pdf allegato" : "Allega il file (simulato)") + "</span></button>" +
        '<p class="small muted">Il certificato è un dato sanitario: viene cifrato e lo vede solo la titolare dello studio.</p>' +
        '<button type="submit" class="btn dark full">Continua</button></form>';
    }
    if (r.step === 2) {
      h += '<form data-submit="c-reg-next" class="form">' +
        '<details class="doc"><summary>Regolamento dello studio</summary><ul class="small"><li>Le lezioni si prenotano dall\'app fino a esaurimento posti.</li><li>Disdetta gratuita fino a ' + A.S.impostazioni.disdettaGruppoOre + " ore prima per le miniclass e " + A.S.impostazioni.disdettaIndividualeOre + " ore prima per gli appuntamenti individuali.</li><li>Carnet e abbonamenti sono personali e valgono fino alla data indicata.</li><li>Si accede alla sala con scarpe pulite e asciugamano.</li></ul></details>" +
        '<label class="check"><input type="checkbox" name="reg" required><span>Ho letto e accetto il regolamento</span></label>' +
        '<label class="check"><input type="checkbox" name="priv" required><span>Ho letto l\'informativa sul trattamento dei dati personali</span></label>' +
        '<label class="check"><input type="checkbox" name="sanit" required><span>Acconsento al trattamento dei dati relativi alla salute (certificato medico), necessario per l\'iscrizione</span></label>' +
        '<label class="check"><input type="checkbox" name="foto"><span>Acconsento a comparire in foto e video pubblicati dallo studio (facoltativo)</span></label>' +
        '<div class="field"><span id="firmaL">Firma qui con il dito</span><canvas id="firma" class="firma" width="600" height="200" aria-labelledby="firmaL" role="img"></canvas><div class="row"><button type="button" class="link-btn" data-action="c-firma-clear">Cancella la firma</button></div></div>' +
        '<label class="field"><span>Oppure scrivi nome e cognome come firma</span><input name="firmaTxt" autocomplete="off"></label>' +
        '<p class="small muted" id="firmaErr" role="alert"></p>' +
        '<button type="submit" class="btn dark full">Continua</button></form>';
    }
    if (r.step === 3) {
      const q = A.prodotto("iscrizione");
      h += '<div class="form"><div class="summary"><h3>' + e(q.nome) + '</h3><p class="amount">' + f.eur(q.prezzo) + '</p><p class="muted small">Comprende l\'assicurazione della tessera. Vale per l\'anno in corso.</p></div>' +
        '<button type="button" class="btn dark full" data-action="c-reg-paga">Paga ora</button>' +
        '<button type="button" class="btn ghost full" data-action="c-reg-fine" data-studio="1">Pago in studio al primo ingresso</button></div>';
    }
    return h + "</div>";
  }
  function fld(n, l, v, t, ac, extra) {
    return '<label class="field"><span>' + l + '</span><input name="' + n + '" type="' + t + '" required value="' + e(v || "") + '" ' + (ac ? 'autocomplete="' + ac + '" ' : "") + (extra || "") + "></label>";
  }

  let firmaTratti = 0;
  A.views.mountFirma = function () {
    const cv = document.getElementById("firma");
    if (!cv || cv.dataset.on) return;
    cv.dataset.on = "1";
    firmaTratti = 0;
    const ctx = cv.getContext("2d");
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#262B22";
    let down = false;
    const pos = ev => { const b = cv.getBoundingClientRect(); return [(ev.clientX - b.left) * (cv.width / b.width), (ev.clientY - b.top) * (cv.height / b.height)]; };
    cv.addEventListener("pointerdown", ev => { down = true; cv.setPointerCapture(ev.pointerId); const [x, y] = pos(ev); ctx.beginPath(); ctx.moveTo(x, y); });
    cv.addEventListener("pointermove", ev => { if (!down) return; const [x, y] = pos(ev); ctx.lineTo(x, y); ctx.stroke(); firmaTratti++; });
    cv.addEventListener("pointerup", () => (down = false));
  };
  A.on("c-firma-clear", () => { const cv = document.getElementById("firma"); cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); firmaTratti = 0; });

  A.on("c-reg-next", form => {
    const r = st().reg;
    const fd = new FormData(form);
    if (r.step === 2) {
      if (firmaTratti < 8 && !(fd.get("firmaTxt") || "").trim()) { document.getElementById("firmaErr").textContent = "Manca la firma."; return; }
      r.d.foto = !!fd.get("foto");
    } else fd.forEach((v, k) => (r.d[k] = v));
    r.step++;
    A.ui.resetScroll = true;
    A.render();
  });
  A.on("c-reg-paga", () => {
    const q = A.prodotto("iscrizione");
    checkout(q.nome, q.prezzo, () => { A.closeSheet(true); fineReg(false); });
  });
  A.on("c-reg-fine", () => fineReg(true));

  function fineReg(inStudio) {
    const d = st().reg.d;
    const id = "c" + (A.S.clienti.length + 1);
    const c = {
      id, nome: d.nome || "Nuova", cognome: d.cognome || "Cliente", email: d.email, telefono: d.tel, cf: (d.cf || "").toUpperCase(),
      nascita: d.nascita ? new Date(d.nascita) : null, luogoNascita: d.luogo, indirizzo: d.indirizzo,
      iscrittaIl: new Date(A.S.now),
      certificato: { tipo: d.certTipo || "Non agonistico", scadenza: A.addDays(new Date(d.certData || A.S.oggi), 365), file: "certificato-medico.pdf" },
      tessera: { stato: "da-caricare", numero: "", scadenza: null },
      consensoFoto: !!d.foto, firme: true, quotaPagata: !inStudio, entitlements: [], presenze: 0, note: inStudio ? "Quota di iscrizione da incassare in studio" : "", nuova: true
    };
    A.S.clienti.push(c);
    if (!inStudio) A.movimento(id, A.prodotto("iscrizione"), "app");
    A.S.meId = id;
    const s = st();
    s.reg = null; s.auth = true; s.tab = "corsi";
    A.notifica(id, "Benvenuta in CB Fitness Studio", "La tua iscrizione è completa. Lo studio caricherà la tessera sul portale dell'ente e riceverai una notifica.");
    A.render();
  }

  // monta la firma dopo ogni render del passo 3
  const baseRender = A.render;
  A.render = function () { baseRender(); if (A.mode === "cliente" && A.ui.c && A.ui.c.reg && A.ui.c.reg.step === 2) A.views.mountFirma(); };
})();
