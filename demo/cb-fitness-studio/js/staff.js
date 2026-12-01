/* Pannello dello staff: calendario, clienti, tesseramenti, scadenze, check-in, incassi, impostazioni. */
(function () {
  "use strict";
  const A = window.App;
  const e = A.esc, f = A.fmt, I = A.icon;

  function st() {
    if (!A.ui.s) A.ui.s = { view: "oggi", week: 0, q: "", filtro: "tutte" };
    if (!A.ui.staffView) A.ui.staffView = A.ui.s.view;
    A.ui.s.view = A.ui.staffView;
    return A.ui.s;
  }
  const isTitolare = () => A.role === "chiara";
  const io = () => A.staffBy(A.role);

  function voci() {
    const daCaricare = A.S.clienti.filter(c => c.tessera.stato === "da-caricare").length;
    const scad = scadenze().length;
    const richieste = A.S.appuntamenti.filter(a => a.stato === "da-confermare" && (isTitolare() || a.docente === A.role)).length;
    const v = [
      ["oggi", "Oggi", "home"],
      ["calendario", "Calendario", "cal"],
      ["disponibilita", "Appuntamenti 1:1", "clock", richieste],
      ["checkin", "Check-in", "qr"],
      ["clienti", "Clienti", "users"]
    ];
    if (isTitolare()) v.push(["tesseramenti", "Tesseramenti", "id", daCaricare], ["scadenze", "Scadenze", "alert", scad], ["incassi", "Incassi", "euro"], ["impostazioni", "Impostazioni", "cog"]);
    return v;
  }

  A.views.staff = function (main) {
    const s = st();
    const v = voci();
    if (!v.find(x => x[0] === s.view)) s.view = A.ui.staffView = "oggi";
    const me = io();
    let body = { oggi, calendario, disponibilita, checkin, clienti, tesseramenti, scadenzeView, incassi, impostazioni }[s.view === "scadenze" ? "scadenzeView" : s.view]();
    main.innerHTML = '<div class="staff">' +
      '<nav class="side" aria-label="Sezioni del pannello"><div class="side-brand"><img src="https://cb-fitness-studio.com/wp-content/uploads/2026/07/logo-white.png" alt="CB Fitness Studio" width="120" height="90"></div>' +
      '<p class="side-user">' + e(me.nome) + " · " + e(me.ruolo) + "</p><ul>" +
      v.map(x => '<li><button type="button" data-action="s-view" data-v="' + x[0] + '" ' + (s.view === x[0] ? 'aria-current="page"' : "") + ">" + I(x[2]) + "<span>" + x[1] + "</span>" + (x[3] ? '<em class="badge" aria-label="' + x[3] + ' da gestire">' + x[3] + "</em>" : "") + "</button></li>").join("") +
      "</ul></nav>" +
      '<section class="staff-main" aria-labelledby="sTitle">' + body + "</section></div>";
  };

  function titolo(t, sub, azioni) {
    return '<div class="s-head"><div><h1 id="sTitle">' + e(t) + "</h1>" + (sub ? '<p class="muted">' + sub + "</p>" : "") + "</div>" + (azioni || "") + "</div>";
  }

  /* ---------- OGGI ---------- */
  function oggi() {
    const mie = l => isTitolare() || l.docente === A.role;
    const lez = A.S.lezioni.filter(l => A.sameDay(l.inizio, A.S.now) && !l.annullata && mie(l));
    const app = A.S.appuntamenti.filter(a => A.sameDay(a.inizio, A.S.now) && a.stato !== "annullato" && mie(a));
    const attese = lez.reduce((n, l) => n + l.iscritte.length, 0) + app.length;
    const daCaricare = A.S.clienti.filter(c => c.tessera.stato === "da-caricare");
    const richieste = A.S.appuntamenti.filter(a => a.stato === "da-confermare" && mie(a));
    let h = titolo("Buongiorno " + io().nome, f.day(A.S.now));
    h += '<div class="kpis"><div class="kpi"><span>Lezioni oggi</span><strong>' + (lez.length + app.length) + '</strong></div><div class="kpi"><span>Presenze previste</span><strong>' + attese + "</strong></div>";
    if (isTitolare()) h += '<div class="kpi"><span>Tessere da caricare</span><strong>' + daCaricare.length + '</strong></div><div class="kpi"><span>Scadenze entro 30 giorni</span><strong>' + scadenze().length + "</strong></div>";
    h += "</div>";
    const todo = [];
    if (isTitolare() && daCaricare.length) todo.push(["tesseramenti", daCaricare.length + (daCaricare.length === 1 ? " nuova iscritta da tesserare" : " nuove iscritte da tesserare") + " sul portale dell'ente"]);
    if (richieste.length) todo.push(["disponibilita", richieste.length + (richieste.length === 1 ? " richiesta 1:1 da confermare" : " richieste 1:1 da confermare")]);
    if (isTitolare() && scadenze().length) todo.push(["scadenze", scadenze().length + " documenti o carnet in scadenza"]);
    if (todo.length) h += '<h2 class="sec">Da fare</h2><ul class="todo">' + todo.map(t => '<li><button type="button" data-action="s-view" data-v="' + t[0] + '">' + e(t[1]) + I("chev") + "</button></li>").join("") + "</ul>";
    h += '<h2 class="sec">Programma di oggi</h2>';
    const items = lez.map(l => ({ d: l.inizio, h: lezRow(l) })).concat(app.map(a => ({ d: a.inizio, h: appRow(a) }))).sort((x, y) => x.d - y.d);
    h += items.length ? '<ul class="s-list">' + items.map(x => x.h).join("") + "</ul>" : '<p class="empty">Nessuna lezione oggi.</p>';
    return h;
  }
  function lezRow(l) {
    const c = A.corso(l.corso);
    return '<li><button type="button" class="s-row" data-action="s-lezione" data-id="' + l.id + '"><span class="t">' + f.range(l.inizio, l.durata) + '</span><span class="n"><strong>' + e(c.nome) + "</strong> · " + e(A.staffBy(l.docente).nome) + '</span><span class="p">' + l.iscritte.length + "/" + l.posti + (l.attesa.length ? " · " + l.attesa.length + " in attesa" : "") + (l.presenti.length ? " · " + l.presenti.length + " presenti" : "") + "</span>" + I("chev") + "</button></li>";
  }
  function appRow(a) {
    const c = A.corso(a.corso), cl = A.cliente(a.cliente);
    return '<li><div class="s-row static"><span class="t">' + f.range(a.inizio, a.durata) + '</span><span class="n"><strong>' + e(c.nome) + "</strong> · " + e(A.nomeCompleto(cl)) + " · " + e(A.staffBy(a.docente).nome) + '</span><span class="p">' + (a.stato === "da-confermare" ? '<span class="pill warn">Da confermare</span>' : a.presente ? '<span class="pill ok">Presente</span>' : "Confermato") + "</span></div></li>";
  }

  /* ---------- CALENDARIO ---------- */
  function calendario() {
    const s = st();
    const lun = A.addDays(A.S.oggi, -((A.S.oggi.getDay() + 6) % 7) + s.week * 7);
    const giorni = [...Array(6)].map((_, i) => A.addDays(lun, i));
    let h = titolo("Calendario", "Settimana dal " + f.date(giorni[0]) + " al " + f.date(giorni[5]),
      '<div class="row"><button type="button" class="icon-btn" data-action="s-week" data-d="-1" aria-label="Settimana precedente">' + I("back") + '</button><button type="button" class="btn sm ghost" data-action="s-week" data-d="0">Questa settimana</button><button type="button" class="icon-btn" data-action="s-week" data-d="1" aria-label="Settimana successiva">' + I("chev") + '</button><button type="button" class="btn sm dark" data-action="s-nuova">' + I("plus") + "Nuova lezione</button></div>");
    h += '<p class="small muted legend">' + A.S.staff.map(p => '<span><i style="background:' + p.colore + '"></i>' + e(p.nome) + "</span>").join("") + (isTitolare() ? "" : "<span>Puoi modificare solo le tue lezioni.</span>") + "</p>";
    h += '<div class="week">' + giorni.map(g => {
      const lez = A.S.lezioni.filter(l => A.sameDay(l.inizio, g));
      const app = A.S.appuntamenti.filter(a => A.sameDay(a.inizio, g) && a.stato !== "annullato");
      const items = lez.map(l => ({ d: l.inizio, h: calLez(l) })).concat(app.map(a => ({ d: a.inizio, h: calApp(a) }))).sort((x, y) => x.d - y.d);
      return '<div class="wday' + (A.sameDay(g, A.S.now) ? " today" : "") + '"><h2>' + e(f.dayShort(g)) + "</h2>" + (items.length ? items.map(x => x.h).join("") : '<p class="muted small">Nessuna lezione</p>') + "</div>";
    }).join("") + "</div>";
    return h;
  }
  function calLez(l) {
    const c = A.corso(l.corso), d = A.staffBy(l.docente);
    const pieno = A.liberi(l) <= 0;
    return '<button type="button" class="ev' + (l.annullata ? " off" : "") + (l.inizio < A.S.now ? " past" : "") + '" style="--c:' + d.colore + '" data-action="s-lezione" data-id="' + l.id + '"><span class="ev-t">' + f.time(l.inizio) + "</span><strong>" + e(c.nome) + "</strong><span>" + e(d.nome) + " · " + (l.annullata ? "annullata" : l.iscritte.length + "/" + l.posti + (pieno && l.attesa.length ? " · +" + l.attesa.length : "")) + "</span></button>";
  }
  function calApp(a) {
    const c = A.corso(a.corso), d = A.staffBy(a.docente), cl = A.cliente(a.cliente);
    return '<div class="ev one" style="--c:' + d.colore + '"><span class="ev-t">' + f.time(a.inizio) + "</span><strong>" + e(c.nome) + "</strong><span>" + e(cl.nome + " " + cl.cognome.charAt(0) + ".") + (a.stato === "da-confermare" ? " · da confermare" : "") + "</span></div>";
  }

  function puoModificare(l) { return isTitolare() || l.docente === A.role; }

  function drawerLezione(l) {
    const c = A.corso(l.corso), d = A.staffBy(l.docente);
    const mod = puoModificare(l);
    const iniziata = l.inizio - A.S.now < 2 * A.HOUR;
    let b = '<p class="when">' + f.day(l.inizio) + " · " + f.range(l.inizio, l.durata) + '</p><p class="muted">' + e(c.nome) + " con " + e(d.nome) + (l.annullata ? " · annullata" : "") + "</p>";
    if (mod && !l.annullata) b += '<div class="row cap"><span>Posti</span><button type="button" class="icon-btn" data-action="s-posti" data-id="' + l.id + '" data-d="-1" aria-label="Un posto in meno">−</button><strong>' + l.posti + '</strong><button type="button" class="icon-btn" data-action="s-posti" data-id="' + l.id + '" data-d="1" aria-label="Un posto in più">' + I("plus") + "</button></div>";
    b += '<h3 class="sec">Iscritte (' + l.iscritte.length + "/" + l.posti + ")</h3>";
    b += l.iscritte.length ? '<ul class="people">' + l.iscritte.map(id => {
      const cl = A.cliente(id), sem = A.semaforo(cl);
      const pres = l.presenti.includes(id);
      return '<li><span class="state ' + sem.cls + '" title="' + e(sem.label) + '"></span><span class="pn">' + e(A.nomeCompleto(cl)) + '<span class="muted small">' + e(sem.label) + "</span></span>" +
        (iniziata && !l.annullata ? '<button type="button" class="btn sm ' + (pres ? "sage" : "ghost") + '" data-action="s-presente" data-id="' + l.id + '" data-c="' + id + '" aria-pressed="' + pres + '">' + (pres ? "Presente" : "Segna presente") + "</button>" : "") +
        (mod && !l.annullata && l.inizio > A.S.now ? '<button type="button" class="icon-btn" data-action="s-togli" data-id="' + l.id + '" data-c="' + id + '" aria-label="Togli ' + e(cl.nome) + ' dalla lezione">' + I("x") + "</button>" : "") + "</li>";
    }).join("") + "</ul>" : '<p class="muted">Nessuna iscritta.</p>';
    if (l.attesa.length) b += '<h3 class="sec">Lista d\'attesa</h3><ol class="people">' + l.attesa.map(id => "<li>" + e(A.nomeCompleto(A.cliente(id))) + "</li>").join("") + "</ol>";
    if (mod && !l.annullata && l.inizio > A.S.now) {
      const fuori = A.S.clienti.filter(x => !l.iscritte.includes(x.id));
      b += '<form class="row add" data-submit="s-aggiungi" data-id="' + l.id + '"><label class="sr" for="addC">Aggiungi una cliente</label><select id="addC" name="c">' + fuori.map(x => '<option value="' + x.id + '">' + e(A.nomeCompleto(x)) + "</option>").join("") + '</select><button type="submit" class="btn sm dark">Aggiungi</button></form>';
      b += '<div class="danger-zone"><button type="button" class="btn ghost danger" data-action="s-annulla" data-id="' + l.id + '">Annulla questa lezione</button><p class="small muted">Le iscritte ricevono una notifica e le lezioni tornano sui loro carnet.</p></div>';
    }
    A.sheet({ title: c.nome, body: b, side: true });
  }

  /* ---------- APPUNTAMENTI 1:1 ---------- */
  const GIORNI = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
  function disponibilita() {
    const docenti = A.S.staff.filter(p => isTitolare() || p.id === A.role);
    const ric = A.S.appuntamenti.filter(a => a.stato === "da-confermare" && docenti.some(d => d.id === a.docente));
    let h = titolo("Appuntamenti 1:1", "Personal training e allenamento di coppia. Le clienti prenotano negli orari che indichi qui.");
    h += '<h2 class="sec">Richieste da confermare</h2>';
    h += ric.length ? '<ul class="s-list">' + ric.map(a => {
      const cl = A.cliente(a.cliente);
      return '<li><div class="s-row static"><span class="t">' + f.dateMed(a.inizio) + " " + f.time(a.inizio) + '</span><span class="n"><strong>' + e(A.corso(a.corso).nome) + "</strong> · " + e(A.nomeCompleto(cl)) + '</span><span class="row"><button type="button" class="btn sm dark" data-action="s-conferma-app" data-id="' + a.id + '">Conferma</button><button type="button" class="btn sm ghost" data-action="s-rifiuta-app" data-id="' + a.id + '">Rifiuta</button></span></div></li>';
    }).join("") + "</ul>" : '<p class="empty">Nessuna richiesta in sospeso.</p>';
    docenti.forEach(d => {
      const disp = A.S.disponibilita[d.id] || {};
      h += '<div class="panel"><div class="panel-head"><h2 class="h3">Disponibilità di ' + e(d.nome) + '</h2><label class="switch"><input type="checkbox" data-change="s-manuale" data-d="' + d.id + '" ' + (A.S.confermaManuale[d.id] ? "checked" : "") + "><span>Confermo io ogni richiesta</span></label></div>";
      h += '<ul class="avail">' + [1, 2, 3, 4, 5, 6].map(g => '<li><span class="g">' + GIORNI[g] + "</span><span>" + ((disp[g] || []).length ? disp[g].map((w, i) => '<span class="win">' + w[0] + "–" + w[1] + '<button type="button" data-action="s-win-del" data-d="' + d.id + '" data-g="' + g + '" data-i="' + i + '" aria-label="Elimina la fascia ' + w[0] + " " + w[1] + " di " + GIORNI[g] + '">' + I("x") + "</button></span>").join("") : '<span class="muted small">Non disponibile</span>') + "</span></li>").join("") + "</ul>";
      h += '<form class="row add" data-submit="s-win-add" data-d="' + d.id + '"><label class="sr" for="g' + d.id + '">Giorno</label><select id="g' + d.id + '" name="g">' + [1, 2, 3, 4, 5, 6].map(g => '<option value="' + g + '">' + GIORNI[g] + "</option>").join("") + '</select><label class="sr" for="da' + d.id + '">Dalle</label><input id="da' + d.id + '" type="time" name="da" value="09:00" step="1800"><label class="sr" for="a' + d.id + '">Alle</label><input id="a' + d.id + '" type="time" name="a" value="12:00" step="1800"><button type="submit" class="btn sm dark">Aggiungi fascia</button></form></div>';
    });
    return h;
  }

  /* ---------- CHECK-IN ---------- */
  function checkin() {
    const lez = A.S.lezioni.filter(l => A.sameDay(l.inizio, A.S.now) && !l.annullata && (isTitolare() || l.docente === A.role));
    const attesi = [];
    lez.forEach(l => l.iscritte.forEach(id => attesi.push({ l, id, pres: l.presenti.includes(id) })));
    let h = titolo("Check-in", "Inquadra il codice QR della cliente all'ingresso: la presenza si registra da sola e resta nello storico.");
    h += '<div class="scan"><div class="cam" aria-hidden="true"><span></span></div><div><p>Nella versione definitiva qui si apre la fotocamera del telefono o del tablet dello studio.</p><button type="button" class="btn dark" data-action="s-scan">' + I("qr") + "Simula la scansione di un QR</button></div></div>";
    h += '<h2 class="sec">Attese oggi</h2>';
    h += attesi.length ? '<ul class="people wide">' + attesi.map(x => '<li><span class="pn">' + e(A.nomeCompleto(A.cliente(x.id))) + '<span class="muted small">' + e(A.corso(x.l.corso).nome) + " · " + f.time(x.l.inizio) + "</span></span>" + '<button type="button" class="btn sm ' + (x.pres ? "sage" : "ghost") + '" data-action="s-presente" data-id="' + x.l.id + '" data-c="' + x.id + '" aria-pressed="' + x.pres + '">' + (x.pres ? "Presente" : "Segna presente") + "</button></li>").join("") + "</ul>" : '<p class="empty">Nessuna presenza prevista oggi.</p>';
    return h;
  }

  /* ---------- CLIENTI ---------- */
  function clienti() {
    const s = st();
    const q = s.q.trim().toLowerCase();
    let list = A.S.clienti.filter(c => !q || A.nomeCompleto(c).toLowerCase().includes(q));
    if (s.filtro === "docs") list = list.filter(c => A.semaforo(c).cls !== "ok");
    if (s.filtro === "carnet") list = list.filter(c => !c.entitlements.some(x => x.rimasti > 0 && x.scadenza >= A.S.oggi));
    let h = titolo("Clienti", A.S.clienti.length + " iscritte");
    h += '<div class="toolbar"><label class="search"><span class="sr">Cerca una cliente</span><input type="search" data-key="cerca" placeholder="Cerca per nome" value="' + e(s.q) + '" oninput="App.handlers[\'s-cerca\'](this)"></label>' +
      '<div class="chips" role="group" aria-label="Filtra le clienti"><button type="button" data-action="s-filtro" data-f="tutte" aria-pressed="' + (s.filtro === "tutte") + '">Tutte</button><button type="button" data-action="s-filtro" data-f="docs" aria-pressed="' + (s.filtro === "docs") + '">Documenti da sistemare</button><button type="button" data-action="s-filtro" data-f="carnet" aria-pressed="' + (s.filtro === "carnet") + '">Senza carnet attivo</button></div></div>';
    h += '<div class="table-wrap" tabindex="0" role="region" aria-label="Tabella scorrevole"><table class="tbl"><thead><tr><th scope="col">Cliente</th><th scope="col">Documenti</th><th scope="col">Carnet attivo</th><th scope="col">Presenze</th><th scope="col"><span class="sr">Apri</span></th></tr></thead><tbody>' +
      list.map(c => {
        const sem = A.semaforo(c);
        const en = c.entitlements.find(x => x.rimasti > 0 && x.scadenza >= A.S.oggi);
        return "<tr><th scope=\"row\">" + e(A.nomeCompleto(c)) + (c.nuova ? ' <span class="pill accent">Nuova</span>' : "") + '</th><td><span class="state ' + sem.cls + '" aria-hidden="true"></span>' + e(sem.label) + "</td><td>" + (en ? e(en.nome.replace("Carnet ", "").replace("Abbonamento ", "Abb. ")) + " · " + en.rimasti + " rimaste" : '<span class="muted">Nessuno</span>') + "</td><td>" + c.presenze + '</td><td><button type="button" class="btn sm ghost" data-action="s-cliente" data-id="' + c.id + '">Apri</button></td></tr>';
      }).join("") + "</tbody></table></div>";
    return h;
  }

  function drawerCliente(c) {
    const sem = A.semaforo(c);
    let b = '<p><span class="state ' + sem.cls + '"></span>' + e(sem.label) + "</p>";
    if (isTitolare()) {
      b += '<dl class="dl"><dt>Email</dt><dd>' + e(c.email) + "</dd><dt>Telefono</dt><dd>" + e(c.telefono) + "</dd><dt>Iscritta dal</dt><dd>" + f.date(c.iscrittaIl) + "</dd><dt>Tessera</dt><dd>" + (c.tessera.stato === "attiva" ? e(c.tessera.numero) + " · fino al " + f.date(c.tessera.scadenza) : "Da caricare sul portale") + "</dd><dt>Certificato</dt><dd>" + e(c.certificato.tipo) + " · fino al " + f.date(c.certificato.scadenza) + "</dd><dt>Consenso foto</dt><dd>" + (c.consensoFoto ? "Sì" : "No") + "</dd></dl>";
      if (c.note) b += '<p class="banner">' + e(c.note) + "</p>";
    } else b += '<p class="small muted">Come istruttrice vedi nome, stato dei documenti e carnet. Dati personali, certificati e pagamenti li vede solo la titolare.</p>';
    b += '<h3 class="sec">Carnet e abbonamenti</h3>';
    b += c.entitlements.length ? '<ul class="passes">' + c.entitlements.map(x => '<li><div><strong>' + e(x.nome) + '</strong><span class="muted small">' + x.rimasti + " di " + x.totali + " · fino al " + f.date(x.scadenza) + (x.sospeso ? " · sospeso" : "") + "</span></div>" +
      (isTitolare() ? '<div class="row"><button type="button" class="icon-btn" data-action="s-ingresso" data-c="' + c.id + '" data-e="' + x.id + '" data-d="-1" aria-label="Togli una lezione">−</button><button type="button" class="icon-btn" data-action="s-ingresso" data-c="' + c.id + '" data-e="' + x.id + '" data-d="1" aria-label="Aggiungi una lezione">' + I("plus") + '</button><button type="button" class="btn sm ghost" data-action="s-sospendi" data-c="' + c.id + '" data-e="' + x.id + '">' + (x.sospeso ? "Riattiva" : "Sospendi") + "</button></div>" : "") + "</li>").join("") + "</ul>" : '<p class="muted">Nessun carnet.</p>';
    if (isTitolare()) {
      b += '<h3 class="sec">Registra un pagamento in studio</h3><form class="stack" data-submit="s-pos" data-c="' + c.id + '"><label class="field"><span>Prodotto</span><select name="p">' + A.S.listino.map(p => '<option value="' + p.id + '">' + e(p.nome) + " · " + f.eur(p.prezzo) + "</option>").join("") + '</select></label><fieldset class="inline"><legend>Metodo</legend><label><input type="radio" name="m" value="pos" checked> POS</label><label><input type="radio" name="m" value="contanti"> Contanti</label></fieldset><button type="submit" class="btn dark">Registra pagamento</button></form>';
    }
    A.sheet({ title: A.nomeCompleto(c), body: b, side: true });
  }

  /* ---------- TESSERAMENTI ---------- */
  function tesseramenti() {
    const da = A.S.clienti.filter(c => c.tessera.stato === "da-caricare");
    let h = titolo("Tesseramenti", "Nuove iscritte da caricare sul portale dell'ente di promozione sportiva.",
      da.length ? '<button type="button" class="btn sm ghost" data-action="s-csv-tess">' + I("download") + "Scarica i dati in CSV</button>" : "");
    h += '<p class="note">L\'ente non permette un collegamento automatico con un\'app esterna. Per questo l\'app raccoglie in anticipo tutti i dati e i documenti, controllati e completi: basta copiarli nel portale e inserire qui il numero di tessera. Da quel momento l\'app segue le scadenze.</p>';
    if (!da.length) return h + '<p class="empty">Nessuna tessera da caricare.</p>';
    da.forEach(c => {
      const campi = [["Cognome", c.cognome], ["Nome", c.nome], ["Codice fiscale", c.cf], ["Data di nascita", c.nascita ? f.date(c.nascita) : ""], ["Luogo di nascita", c.luogoNascita], ["Residenza", c.indirizzo], ["Email", c.email], ["Telefono", c.telefono], ["Certificato medico", c.certificato.tipo + ", valido fino al " + f.date(c.certificato.scadenza)]];
      h += '<article class="panel tess"><div class="panel-head"><h2 class="h3">' + e(A.nomeCompleto(c)) + '</h2><span class="muted small">Iscritta il ' + f.date(c.iscrittaIl) + "</span></div>" +
        '<dl class="copyl">' + campi.map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + e(v || "—") + '</dd><dd><button type="button" class="icon-btn" data-action="s-copia" data-v="' + e(v || "") + '" aria-label="Copia ' + k + '">' + I("copy") + "</button></dd></div>").join("") + "</dl>" +
        '<div class="row files"><button type="button" class="btn sm ghost" data-action="s-file">' + I("file") + 'Certificato medico.pdf</button><button type="button" class="btn sm ghost" data-action="s-file">' + I("file") + "Modulo di iscrizione firmato.pdf</button></div>" +
        '<form class="row add" data-submit="s-tessera" data-c="' + c.id + '"><label class="field grow"><span>Numero di tessera assegnato dal portale</span><input name="n" required placeholder="Es. 1234567"></label><button type="submit" class="btn dark">Segna come tesserata</button></form></article>';
    });
    return h;
  }

  /* ---------- SCADENZE ---------- */
  function scadenze() {
    const out = [];
    A.S.clienti.forEach(c => {
      const g = A.daysUntil(c.certificato.scadenza);
      if (g <= 30) out.push({ c, cosa: "Certificato medico", data: c.certificato.scadenza, g });
      if (c.tessera.scadenza && A.daysUntil(c.tessera.scadenza) < 0) out.push({ c, cosa: "Tessera dell'ente", data: c.tessera.scadenza, g: A.daysUntil(c.tessera.scadenza) });
      c.entitlements.forEach(x => { const gg = A.daysUntil(x.scadenza); if (gg <= 10 && gg >= -5 && x.rimasti > 0) out.push({ c, cosa: x.nome + " (" + x.rimasti + " rimaste)", data: x.scadenza, g: gg }); });
    });
    return out.sort((a, b) => a.g - b.g);
  }
  function scadenzeView() {
    const list = scadenze();
    let h = titolo("Scadenze", "Certificati, tessere e carnet in scadenza nei prossimi 30 giorni o già scaduti.",
      list.length ? '<button type="button" class="btn sm dark" data-action="s-promemoria-tutte">Invia un promemoria a tutte</button>' : "");
    const tess = A.S.clienti.filter(c => c.tessera.scadenza && A.daysUntil(c.tessera.scadenza) >= 0 && A.daysUntil(c.tessera.scadenza) <= 45);
    if (tess.length) h += '<div class="panel"><h2 class="h3">Rinnovo annuale delle tessere</h2><p>Il ' + f.date(tess[0].tessera.scadenza) + " scadono " + tess.length + " tessere. Prima della scadenza l'app chiede a ogni cliente di confermare il rinnovo e prepara i dati da ricaricare sul portale dell'ente, come per le nuove iscritte.</p></div>";
    h += '<p class="note">I promemoria partono in automatico ' + A.S.impostazioni.avvisoScadenzeGiorni.join(" e ") + " giorni prima della scadenza, alla cliente e a te. Da qui puoi mandarne uno in più.</p>";
    if (!list.length) return h + '<p class="empty">Nessuna scadenza in arrivo.</p>';
    h += '<div class="table-wrap" tabindex="0" role="region" aria-label="Tabella scorrevole"><table class="tbl"><thead><tr><th scope="col">Cliente</th><th scope="col">Cosa scade</th><th scope="col">Data</th><th scope="col">Stato</th><th scope="col"><span class="sr">Azioni</span></th></tr></thead><tbody>' +
      list.map(x => "<tr><th scope=\"row\">" + e(A.nomeCompleto(x.c)) + "</th><td>" + e(x.cosa) + "</td><td>" + f.date(x.data) + "</td><td>" + (x.g < 0 ? '<span class="pill bad">Scaduto</span>' : '<span class="pill warn">Tra ' + x.g + (x.g === 1 ? " giorno" : " giorni") + "</span>") + '</td><td><button type="button" class="btn sm ghost" data-action="s-promemoria" data-c="' + x.c.id + '">Promemoria</button></td></tr>').join("") +
      "</tbody></table></div>";
    return h;
  }

  /* ---------- INCASSI ---------- */
  function incassi() {
    const mese = A.S.movimenti.filter(m => m.data.getMonth() === A.S.now.getMonth() && m.data.getFullYear() === A.S.now.getFullYear());
    const tot = mese.reduce((n, m) => n + m.importo, 0);
    const app = mese.filter(m => m.metodo === "app").reduce((n, m) => n + m.importo, 0);
    const cat = {};
    mese.forEach(m => { const p = A.prodotto(m.prodotto); const k = p.tipo === "quota" ? "Iscrizioni" : p.categoria === "gruppo" ? "Matwork, Barre e Yoga" : p.categoria === "reformer" ? "Reformer" : "Personal e coppia"; cat[k] = (cat[k] || 0) + m.importo; });
    const max = Math.max(1, ...Object.values(cat));
    const meseNome = A.S.now.toLocaleDateString("it-IT", { month: "long", year: "numeric" });
    let h = titolo("Incassi", "Visibili solo alla titolare. Mese di " + meseNome + ".", '<button type="button" class="btn sm ghost" data-action="s-csv-incassi">' + I("download") + "Esporta per il commercialista</button>");
    h += '<div class="kpis"><div class="kpi"><span>Totale del mese</span><strong>' + f.eur(tot) + '</strong></div><div class="kpi"><span>Pagato in app</span><strong>' + f.eur(app) + '</strong></div><div class="kpi"><span>POS e contanti</span><strong>' + f.eur(tot - app) + '</strong></div><div class="kpi"><span>Movimenti</span><strong>' + mese.length + "</strong></div></div>";
    h += '<div class="panel"><h2 class="h3">Per tipo di attività</h2><ul class="bars">' + Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => '<li><span>' + e(k) + '</span><span class="track"><i style="width:' + Math.round((v / max) * 100) + '%"></i></span><strong>' + f.eur(v) + "</strong></li>").join("") + "</ul></div>";
    h += '<h2 class="sec">Ultimi movimenti</h2><div class="table-wrap" tabindex="0" role="region" aria-label="Tabella scorrevole"><table class="tbl"><thead><tr><th scope="col">Data</th><th scope="col">Cliente</th><th scope="col">Descrizione</th><th scope="col">Metodo</th><th scope="col" class="num">Importo</th></tr></thead><tbody>' +
      mese.slice(0, 14).map(m => "<tr><td>" + f.date(m.data) + "</td><th scope=\"row\">" + e(A.nomeCompleto(A.cliente(m.cliente))) + "</th><td>" + e(m.descr) + "</td><td>" + (m.metodo === "app" ? "App" : m.metodo === "pos" ? "POS" : "Contanti") + '</td><td class="num">' + f.eur(m.importo) + "</td></tr>").join("") + "</tbody></table></div>";
    h += '<p class="small muted">Il tipo di ricevuta dipende dalla forma giuridica dello studio e va concordato con il commercialista prima della messa online.</p>';
    return h;
  }

  /* ---------- IMPOSTAZIONI ---------- */
  function impostazioni() {
    const imp = A.S.impostazioni;
    let h = titolo("Impostazioni", "Regole dello studio, listino e permessi dello staff.");
    h += '<form class="panel" data-submit="s-salva-regole"><h2 class="h3">Disdette e lista d\'attesa</h2><div class="grid2">' +
      num("disdettaGruppoOre", "Disdetta gratuita per le lezioni di gruppo fino a (ore prima)", imp.disdettaGruppoOre) +
      num("disdettaIndividualeOre", "Disdetta gratuita per gli appuntamenti 1:1 fino a (ore prima)", imp.disdettaIndividualeOre) +
      num("attesaMinuti", "Tempo per confermare un posto dalla lista d'attesa (minuti)", imp.attesaMinuti) +
      num("attesaTutteSottoOre", "Sotto queste ore dalla lezione, avvisa tutta la lista insieme", imp.attesaTutteSottoOre) +
      '</div><label class="field"><span>Validità della tessera</span><select name="validitaTessera"><option value="anno-solare" ' + (imp.validitaTessera === "anno-solare" ? "selected" : "") + '>Anno solare (fino al 31 dicembre)</option><option value="stagione" ' + (imp.validitaTessera === "stagione" ? "selected" : "") + ">Stagione sportiva (fino al 31 agosto)</option></select></label>" +
      '<button type="submit" class="btn dark">Salva le regole</button></form>';
    h += '<form class="panel" data-submit="s-salva-listino"><h2 class="h3">Listino</h2><p class="small muted">Prezzi di esempio da sostituire con quelli dello studio.</p><ul class="price-list">' +
      A.S.listino.map(p => '<li><label for="pr' + p.id + '">' + e(p.nome) + '</label><span class="eur"><input id="pr' + p.id + '" name="' + p.id + '" type="number" min="0" step="1" value="' + p.prezzo + '"> €</span></li>').join("") + '</ul><button type="submit" class="btn dark">Salva il listino</button></form>';
    h += '<div class="panel"><h2 class="h3">Staff e permessi</h2><div class="table-wrap" tabindex="0" role="region" aria-label="Tabella scorrevole"><table class="tbl"><thead><tr><th scope="col">Persona</th><th scope="col">Lezioni</th><th scope="col">Clienti</th><th scope="col">Documenti sanitari</th><th scope="col">Incassi</th><th scope="col">Google Calendar</th></tr></thead><tbody>' +
      A.S.staff.map(p => "<tr><th scope=\"row\">" + e(p.nome) + ' <span class="muted small">' + e(p.ruolo) + "</span></th><td>" + (p.ruolo === "titolare" ? "Tutte" : "Solo le proprie") + "</td><td>" + (p.ruolo === "titolare" ? "Scheda completa" : "Nome e stato documenti") + "</td><td>" + (p.ruolo === "titolare" ? "Sì" : "No") + "</td><td>" + (p.ruolo === "titolare" ? "Sì" : "No") + '</td><td><label class="switch"><input type="checkbox" data-change="s-gcal" data-p="' + p.id + '" ' + (imp.googleCalendar[p.id] ? "checked" : "") + '><span class="sr">Sincronizza il calendario di ' + e(p.nome) + "</span></label></td></tr>").join("") +
      "</tbody></table></div></div>";
    h += '<div class="panel"><h2 class="h3">Sicurezza e privacy</h2><ul class="small checklist"><li>Dati conservati su server in Unione Europea, con backup giornalieri.</li><li>Certificati medici cifrati, visibili solo alla titolare.</li><li>Pagamenti gestiti da Stripe: lo studio non vede né conserva i dati delle carte.</li><li>Registro di chi ha consultato o modificato i dati.</li><li>Ogni cliente può scaricare o far cancellare i propri dati dall\'app.</li></ul></div>';
    return h;
  }
  function num(n, l, v) { return '<label class="field"><span>' + l + '</span><input type="number" name="' + n + '" min="0" step="1" value="' + v + '" required></label>'; }

  /* ---------- handler ---------- */
  A.on("s-view", el => { A.ui.staffView = el.dataset.v; A.closeSheet(true); A.ui.resetScroll = true; A.render(); const h = document.getElementById("sTitle"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); } });
  A.on("s-week", el => { const s = st(); s.week = el.dataset.d === "0" ? 0 : s.week + +el.dataset.d; A.render(); });
  A.on("s-lezione", el => drawerLezione(A.lezione(el.dataset.id)));
  A.on("s-posti", el => {
    const l = A.lezione(el.dataset.id);
    const n = l.posti + +el.dataset.d;
    if (n < Math.max(1, l.iscritte.length)) { A.toast("Ci sono già " + l.iscritte.length + " iscritte."); return; }
    l.posti = n;
    if (+el.dataset.d > 0) { const o = A.liberaPosto(l); if (o) A.toast("Posto in più: avvisata la lista d'attesa."); }
    A.render(); drawerLezione(l);
  });
  A.on("s-presente", el => {
    const l = A.lezione(el.dataset.id), id = el.dataset.c;
    if (l.presenti.includes(id)) { l.presenti = l.presenti.filter(x => x !== id); A.cliente(id).presenze--; }
    else { l.presenti.push(id); A.cliente(id).presenze++; }
    const inSheet = !!el.closest(".sheet");
    A.render(); if (inSheet) drawerLezione(l);
  });
  A.on("s-togli", el => {
    const l = A.lezione(el.dataset.id);
    const id = el.dataset.c;
    l.iscritte = l.iscritte.filter(x => x !== id);
    const uso = A.S.usi[l.id + "|" + id];
    if (uso && uso.tipo === "ent") { const en = A.cliente(id).entitlements.find(x => x.id === uso.entId); if (en) en.rimasti++; }
    A.notifica(id, "Prenotazione annullata dallo studio", A.corso(l.corso).nome + " · " + f.day(l.inizio) + ". La lezione è tornata sul carnet.");
    A.liberaPosto(l);
    A.render(); drawerLezione(l);
  });
  A.on("s-aggiungi", form => {
    const l = A.lezione(form.dataset.id);
    const id = new FormData(form).get("c");
    if (A.liberi(l) <= 0) l.posti++;
    l.iscritte.push(id);
    l.attesa = l.attesa.filter(x => x !== id);
    A.notifica(id, "Prenotazione aggiunta dallo studio", A.corso(l.corso).nome + " · " + f.day(l.inizio) + " alle " + f.time(l.inizio) + ".");
    A.render(); drawerLezione(l);
  });
  A.on("s-annulla", el => {
    const l = A.lezione(el.dataset.id);
    l.annullata = true;
    l.iscritte.forEach(id => {
      const uso = A.S.usi[l.id + "|" + id];
      if (uso && uso.tipo === "ent") { const en = A.cliente(id).entitlements.find(x => x.id === uso.entId); if (en) en.rimasti++; }
      A.notifica(id, "Lezione annullata", A.corso(l.corso).nome + " · " + f.day(l.inizio) + " alle " + f.time(l.inizio) + " è stata annullata. La lezione è tornata sul carnet.");
    });
    A.closeSheet(true);
    A.toast("Lezione annullata. Avvisate " + l.iscritte.length + " clienti.");
    A.render();
  });

  A.on("s-nuova", () => {
    const corsi = A.S.corsi.filter(c => c.tipo === "gruppo");
    const docenti = A.S.staff.filter(p => isTitolare() || p.id === A.role);
    const oggiISO = A.S.oggi.toISOString().slice(0, 10);
    const b = '<form class="stack" data-submit="s-crea"><label class="field"><span>Corso</span><select name="corso">' + corsi.map(c => '<option value="' + c.id + '">' + e(c.nome) + "</option>").join("") + '</select></label>' +
      '<label class="field"><span>Docente</span><select name="docente">' + docenti.map(d => '<option value="' + d.id + '">' + e(d.nome) + "</option>").join("") + "</select></label>" +
      '<div class="grid2"><label class="field"><span>Data</span><input type="date" name="data" required value="' + oggiISO + '"></label><label class="field"><span>Ora</span><input type="time" name="ora" required value="18:30" step="900"></label>' +
      '<label class="field"><span>Durata (minuti)</span><input type="number" name="durata" min="15" step="5" value="55"></label><label class="field"><span>Posti</span><input type="number" name="posti" min="1" max="12" value="6"></label></div>' +
      '<label class="field"><span>Ripeti</span><select name="rip"><option value="0">Solo questa volta</option><option value="4">Ogni settimana per 1 mese</option><option value="12">Ogni settimana per 3 mesi</option><option value="26">Ogni settimana per 6 mesi</option></select></label>' +
      '<button type="submit" class="btn dark">Crea</button></form>';
    A.sheet({ title: "Nuova lezione", body: b, side: true });
  });
  A.on("s-crea", form => {
    const d = Object.fromEntries(new FormData(form));
    const n = Math.max(1, +d.rip);
    const base = new Date(d.data + "T" + d.ora);
    for (let i = 0; i < n; i++) {
      const inizio = A.addDays(base, i * 7);
      A.S.lezioni.push({ id: "l" + Date.now() + i, corso: d.corso, docente: d.docente, inizio, durata: +d.durata, posti: +d.posti, iscritte: [], attesa: [], presenti: [], annullata: false, serie: "nuova" });
    }
    A.S.lezioni.sort((a, b) => a.inizio - b.inizio);
    A.closeSheet(true);
    A.toast(n === 1 ? "Lezione creata e visibile alle clienti." : n + " lezioni create e visibili alle clienti.");
    A.render();
  });

  A.on("s-manuale", el => { A.S.confermaManuale[el.dataset.d] = el.checked; A.toast(el.checked ? "Le richieste arriveranno qui da confermare." : "Le prenotazioni saranno confermate subito."); });
  A.on("s-win-del", el => { A.S.disponibilita[el.dataset.d][el.dataset.g].splice(+el.dataset.i, 1); A.render(); });
  A.on("s-win-add", form => {
    const d = Object.fromEntries(new FormData(form));
    if (d.a <= d.da) { A.toast("L'orario di fine deve essere dopo quello di inizio."); return; }
    const disp = A.S.disponibilita[form.dataset.d] || (A.S.disponibilita[form.dataset.d] = {});
    (disp[d.g] = disp[d.g] || []).push([d.da, d.a]);
    disp[d.g].sort();
    A.toast("Fascia aggiunta: le clienti la vedono subito.");
    A.render();
  });
  A.on("s-conferma-app", el => {
    const a = A.S.appuntamenti.find(x => x.id === el.dataset.id);
    a.stato = "confermato";
    A.notifica(a.cliente, "Appuntamento confermato", A.corso(a.corso).nome + " · " + f.day(a.inizio) + " alle " + f.time(a.inizio) + ".");
    A.toast("Confermato. La cliente riceve una notifica.");
    A.render();
  });
  A.on("s-rifiuta-app", el => {
    const a = A.S.appuntamenti.find(x => x.id === el.dataset.id);
    a.stato = "annullato";
    A.notifica(a.cliente, "Richiesta non confermata", A.corso(a.corso).nome + " · " + f.day(a.inizio) + ". Scegli un altro orario dall'app.");
    A.toast("Richiesta rifiutata. La cliente riceve una notifica.");
    A.render();
  });

  A.on("s-scan", () => {
    const lez = A.S.lezioni.filter(l => A.sameDay(l.inizio, A.S.now) && !l.annullata && (isTitolare() || l.docente === A.role));
    for (const l of lez) for (const id of l.iscritte) if (!l.presenti.includes(id)) {
      l.presenti.push(id); A.cliente(id).presenze++;
      A.toast("Check-in registrato: " + A.nomeCompleto(A.cliente(id)) + ", " + A.corso(l.corso).nome + " delle " + f.time(l.inizio) + ".");
      A.render(); return;
    }
    A.toast("Tutte le presenze di oggi sono già registrate.");
  });

  A.on("s-cerca", el => { st().q = el.value; A.render(); });
  A.on("s-filtro", el => { st().filtro = el.dataset.f; A.render(); });
  A.on("s-cliente", el => drawerCliente(A.cliente(el.dataset.id)));
  A.on("s-ingresso", el => {
    const c = A.cliente(el.dataset.c), x = c.entitlements.find(y => y.id === el.dataset.e);
    x.rimasti = Math.max(0, Math.min(x.totali + 5, x.rimasti + +el.dataset.d));
    A.render(); drawerCliente(c);
  });
  A.on("s-sospendi", el => {
    const c = A.cliente(el.dataset.c), x = c.entitlements.find(y => y.id === el.dataset.e);
    x.sospeso = !x.sospeso;
    if (!x.sospeso) x.scadenza = A.addDays(x.scadenza, 14);
    A.toast(x.sospeso ? "Carnet sospeso: la cliente non può usarlo finché non lo riattivi." : "Carnet riattivato. La scadenza è stata spostata di 14 giorni.");
    A.render(); drawerCliente(c);
  });
  A.on("s-pos", form => {
    const c = A.cliente(form.dataset.c);
    const fd = new FormData(form);
    A.acquista(c.id, fd.get("p"), fd.get("m"));
    if (fd.get("p") === "iscrizione") c.note = "";
    A.toast("Pagamento registrato e aggiunto agli incassi.");
    A.render(); drawerCliente(c);
  });

  A.on("s-copia", el => {
    const v = el.dataset.v;
    if (navigator.clipboard) navigator.clipboard.writeText(v).catch(() => {});
    A.toast("Copiato: " + v);
  });
  A.on("s-file", () => A.toast("Nella versione definitiva il file si apre in una finestra protetta, visibile solo alla titolare."));
  A.on("s-tessera", form => {
    const c = A.cliente(form.dataset.c);
    const n = new FormData(form).get("n").trim();
    const y = A.S.now.getFullYear();
    const scad = A.S.impostazioni.validitaTessera === "anno-solare" ? new Date(y, 11, 31) : new Date(A.S.now.getMonth() >= 8 ? y + 1 : y, 7, 31);
    c.tessera = { stato: "attiva", numero: n, scadenza: scad };
    A.notifica(c.id, "Tessera attiva", "La tua tessera n. " + n + " è attiva fino al " + f.date(scad) + ".");
    A.toast("Tessera di " + c.nome + " registrata. Scadenza " + f.date(scad) + ".");
    A.render();
  });

  function scaricaCsv(nome, righe) {
    const csv = righe.map(r => r.map(v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  A.on("s-csv-tess", () => {
    const r = [["Cognome", "Nome", "Codice fiscale", "Data di nascita", "Luogo di nascita", "Residenza", "Email", "Telefono", "Certificato valido fino al"]];
    A.S.clienti.filter(c => c.tessera.stato === "da-caricare").forEach(c => r.push([c.cognome, c.nome, c.cf, c.nascita ? f.date(c.nascita) : "", c.luogoNascita, c.indirizzo, c.email, c.telefono, f.date(c.certificato.scadenza)]));
    scaricaCsv("tesseramenti-da-caricare.csv", r);
  });
  A.on("s-csv-incassi", () => {
    const r = [["Data", "Cliente", "Descrizione", "Metodo", "Importo"]];
    A.S.movimenti.forEach(m => r.push([f.date(m.data), A.nomeCompleto(A.cliente(m.cliente)), m.descr, m.metodo, m.importo]));
    scaricaCsv("incassi.csv", r);
  });

  A.on("s-promemoria", el => { const c = A.cliente(el.dataset.c); A.notifica(c.id, "Promemoria dallo studio", "Hai un documento o un carnet in scadenza. Controlla la sezione Profilo."); A.toast("Promemoria inviato a " + c.nome + "."); });
  A.on("s-promemoria-tutte", () => { const ids = [...new Set(scadenze().map(x => x.c.id))]; ids.forEach(id => A.notifica(id, "Promemoria dallo studio", "Hai un documento o un carnet in scadenza. Controlla la sezione Profilo.")); A.toast("Promemoria inviato a " + ids.length + " clienti."); });

  A.on("s-salva-regole", form => {
    const d = Object.fromEntries(new FormData(form));
    const imp = A.S.impostazioni;
    ["disdettaGruppoOre", "disdettaIndividualeOre", "attesaMinuti", "attesaTutteSottoOre"].forEach(k => (imp[k] = +d[k]));
    imp.validitaTessera = d.validitaTessera;
    A.toast("Regole salvate. Valgono da subito anche nell'app delle clienti.");
  });
  A.on("s-salva-listino", form => {
    new FormData(form).forEach((v, k) => { const p = A.prodotto(k); if (p) p.prezzo = +v; });
    A.toast("Listino aggiornato.");
  });
  A.on("s-gcal", el => { A.S.impostazioni.googleCalendar[el.dataset.p] = el.checked; A.toast(el.checked ? "Le lezioni di " + A.staffBy(el.dataset.p).nome + " compariranno nel suo Google Calendar." : "Sincronizzazione disattivata."); });
})();
