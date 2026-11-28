/* Dati di esempio della demo. Nessun dato reale: nomi, prezzi e disponibilità sono ipotesi. */
(function () {
  "use strict";

  // Generatore pseudo-casuale con seme fisso: la demo si presenta sempre uguale.
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const DAY = 86400000;
  function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function at(d, hhmm) { const [h, m] = hhmm.split(":").map(Number); const x = new Date(d); x.setHours(h, m, 0, 0); return x; }

  const staff = [
    { id: "chiara", nome: "Chiara", cognome: "Belotti", ruolo: "titolare", colore: "#6E7857" },
    { id: "laura", nome: "Laura", cognome: "", ruolo: "istruttrice", colore: "#C0714C" },
    { id: "sara", nome: "Sara", cognome: "", ruolo: "istruttrice", colore: "#7C8FA0" }
  ];

  // Tipi di attività. categoria decide quale carnet si può usare.
  const corsi = [
    { id: "matwork", nome: "Pilates Matwork", tipo: "gruppo", categoria: "gruppo", docente: "laura", durata: 55, posti: 5, descr: "Pilates a corpo libero e piccoli attrezzi, in miniclass." },
    { id: "yoga", nome: "Yoga", tipo: "gruppo", categoria: "gruppo", docente: "sara", durata: 60, posti: 5, descr: "Lezione di yoga in miniclass, adatta a tutti i livelli." },
    { id: "funzionale", nome: "Miniclass Funzionale", tipo: "gruppo", categoria: "gruppo", docente: "chiara", durata: 55, posti: 5, descr: "Forza e condizionamento in gruppi da 3 a 5 persone." },
    { id: "personal", nome: "Personal training", tipo: "individuale", categoria: "personal", docente: "chiara", durata: 60, posti: 1, descr: "Un'ora dedicata, con un programma costruito sui propri obiettivi." },
    { id: "coppia", nome: "Allenamento di coppia", tipo: "individuale", categoria: "coppia", docente: "chiara", durata: 60, posti: 2, descr: "Per due persone, amiche o partner, con un unico programma." },
    { id: "reformer", nome: "Pilates Reformer 1:1", tipo: "individuale", categoria: "reformer", docente: "laura", durata: 55, posti: 1, descr: "Pilates su macchinario, solo in formato individuale." }
  ];

  // Listino ipotetico, da sostituire con quello vero.
  const listino = [
    { id: "iscrizione", nome: "Quota associativa e tessera annuale", prezzo: 40, tipo: "quota" },
    { id: "singola-gruppo", nome: "Lezione singola in miniclass", prezzo: 18, tipo: "singola", categoria: "gruppo" },
    { id: "carnet-gruppo-10", nome: "Carnet 10 lezioni in miniclass", prezzo: 160, tipo: "carnet", categoria: "gruppo", ingressi: 10, validitaGiorni: 120 },
    { id: "abb-mensile", nome: "Abbonamento mensile · 8 lezioni in miniclass", prezzo: 110, tipo: "abbonamento", categoria: "gruppo", ingressi: 8, validitaGiorni: 30 },
    { id: "singola-personal", nome: "Personal training singolo", prezzo: 50, tipo: "singola", categoria: "personal" },
    { id: "carnet-personal-10", nome: "Carnet 10 personal training", prezzo: 450, tipo: "carnet", categoria: "personal", ingressi: 10, validitaGiorni: 180 },
    { id: "singola-coppia", nome: "Allenamento di coppia (totale per due)", prezzo: 70, tipo: "singola", categoria: "coppia" },
    { id: "singola-reformer", nome: "Reformer 1:1 singolo", prezzo: 55, tipo: "singola", categoria: "reformer" },
    { id: "carnet-reformer-5", nome: "Carnet 5 lezioni Reformer 1:1", prezzo: 260, tipo: "carnet", categoria: "reformer", ingressi: 5, validitaGiorni: 90 }
  ];

  // Programmazione settimanale delle lezioni di gruppo (1 = lunedì).
  const settimana = [
    [1, "09:30", "matwork"], [1, "18:30", "yoga"], [1, "19:45", "funzionale"],
    [2, "07:30", "funzionale"], [2, "12:30", "matwork"], [2, "18:30", "matwork"],
    [3, "09:30", "yoga"], [3, "19:00", "matwork"], [3, "18:00", "funzionale"],
    [4, "12:30", "funzionale"], [4, "18:30", "yoga"], [4, "19:45", "matwork"],
    [5, "09:30", "matwork"], [5, "18:00", "funzionale"],
    [6, "09:30", "matwork"], [6, "10:45", "yoga"]
  ];

  // Disponibilità per gli appuntamenti individuali, per docente e giorno.
  const disponibilita = {
    chiara: { 1: [["08:00", "12:00"], ["15:00", "18:00"]], 2: [["09:00", "12:00"], ["15:00", "19:00"]], 3: [["08:00", "12:00"], ["14:00", "17:00"]], 4: [["15:00", "19:00"]], 5: [["08:00", "12:00"], ["14:00", "17:00"]], 6: [["08:00", "11:00"]] },
    laura: { 1: [["10:30", "13:00"], ["16:00", "18:00"]], 2: [["14:00", "18:00"]], 3: [["10:30", "13:00"], ["16:00", "19:00"]], 4: [["09:00", "12:00"], ["16:00", "19:00"]], 5: [["10:30", "13:00"]], 6: [] },
    sara: {}
  };
  const confermaManuale = { chiara: false, laura: true, sara: false };

  const nomi = [
    ["Giulia", "Ferrari"], ["Martina", "Bonetti"], ["Francesca", "Zanola"], ["Elisa", "Gatti"], ["Valentina", "Bertoli"],
    ["Noemi", "Pedrali"], ["Beatrice", "Marchetti"], ["Alessia", "Bonomi"], ["Federica", "Rizzi"], ["Silvia", "Lazzari"],
    ["Paola", "Bresciani"], ["Camilla", "Tonoli"], ["Marta", "Cavalleri"], ["Anna", "Pasotti"], ["Roberta", "Vezzoli"],
    ["Ilaria", "Abeni"], ["Davide", "Frassine"], ["Monica", "Gnali"]
  ];

  function build(now) {
    const r = rng(2026);
    const oggi = startOfDay(now);
    const anno = now.getFullYear();
    const fineAnno = new Date(anno, 11, 31, 23, 59);

    const clienti = nomi.map((n, i) => {
      const certGiorni = [200, 160, 25, 9, 300, -6, 120, 240, 18, 330, 90, 150, 60, 280, 45, 190, 220, 75][i];
      const c = {
        id: "c" + (i + 1),
        nome: n[0], cognome: n[1],
        email: n[0].toLowerCase() + "." + n[1].toLowerCase() + "@esempio.it",
        telefono: "000 000 00" + String(10 + i),
        cf: "XXXXXXXXXXXXXXX" + String.fromCharCode(65 + i),
        nascita: new Date(1975 + Math.floor(r() * 30), Math.floor(r() * 12), 1 + Math.floor(r() * 27)),
        luogoNascita: ["Brescia", "Rezzato", "Mazzano", "Desenzano del Garda", "Lonato del Garda"][i % 5],
        indirizzo: "Via di esempio " + (i + 3) + ", Mazzano (BS)",
        iscrittaIl: addDays(oggi, -Math.floor(30 + r() * 300)),
        certificato: { tipo: "Non agonistico", scadenza: addDays(oggi, certGiorni), file: "certificato-medico.pdf" },
        tessera: { stato: "attiva", numero: "DEMO-" + (24100 + i), scadenza: fineAnno },
        consensoFoto: r() > 0.35,
        firme: true,
        quotaPagata: true,
        entitlements: [],
        presenze: Math.floor(4 + r() * 40),
        note: ""
      };
      return c;
    });

    // Due nuove iscritte in attesa di tesseramento sul portale dell'ente.
    clienti[15].tessera = { stato: "da-caricare", numero: "", scadenza: null };
    clienti[15].iscrittaIl = addDays(oggi, -1);
    clienti[17].tessera = { stato: "da-caricare", numero: "", scadenza: null };
    clienti[17].iscrittaIl = addDays(oggi, -3);

    // Carnet e abbonamenti.
    let eid = 1;
    function ent(c, prodottoId, rimasti, scadeTra, extra) {
      const p = listino.find(x => x.id === prodottoId);
      const e = Object.assign({ id: "e" + (eid++), prodotto: p.id, nome: p.nome, categoria: p.categoria, tipo: p.tipo, totali: p.ingressi, rimasti, scadenza: addDays(oggi, scadeTra), sospeso: false, rinnovoAuto: false }, extra || {});
      c.entitlements.push(e);
      return e;
    }
    ent(clienti[0], "carnet-gruppo-10", 6, 64);
    ent(clienti[0], "carnet-reformer-5", 1, 5);
    ent(clienti[1], "abb-mensile", 3, 12, { rinnovoAuto: true });
    ent(clienti[2], "carnet-gruppo-10", 2, 6);
    ent(clienti[3], "carnet-personal-10", 7, 120);
    ent(clienti[4], "carnet-gruppo-10", 9, 110);
    ent(clienti[5], "abb-mensile", 6, 22, { rinnovoAuto: true });
    ent(clienti[6], "carnet-gruppo-10", 0, 30);
    ent(clienti[7], "carnet-gruppo-10", 4, 40);
    ent(clienti[8], "carnet-reformer-5", 3, 50);
    ent(clienti[9], "abb-mensile", 5, 18);
    ent(clienti[10], "carnet-gruppo-10", 1, 3);
    ent(clienti[11], "carnet-gruppo-10", 8, 90);
    ent(clienti[12], "carnet-personal-10", 2, 40);
    ent(clienti[13], "abb-mensile", 7, 27, { rinnovoAuto: true });
    ent(clienti[14], "carnet-gruppo-10", 5, 70);

    // Lezioni: settimana scorsa (storico) + tre settimane avanti.
    const lezioni = [];
    let lid = 1;
    const lun = addDays(oggi, -((oggi.getDay() + 6) % 7));
    for (let w = -1; w < 3; w++) {
      settimana.forEach(([dow, ora, corsoId]) => {
        const giorno = addDays(lun, w * 7 + dow - 1);
        const corso = corsi.find(c => c.id === corsoId);
        const inizio = at(giorno, ora);
        lezioni.push({ id: "l" + (lid++), corso: corsoId, docente: corso.docente, inizio, durata: corso.durata, posti: corso.posti, iscritte: [], attesa: [], presenti: [], annullata: false, serie: "s-" + dow + "-" + ora + "-" + corsoId });
      });
    }
    lezioni.sort((a, b) => a.inizio - b.inizio);

    // Riempimento verosimile: alcune lezioni complete con lista d'attesa.
    const altre = clienti.slice(1, 15).map(c => c.id);
    lezioni.forEach((l, i) => {
      const passata = l.inizio < now;
      let n = Math.min(l.posti, Math.floor(r() * 6));
      if (i % 5 === 2) n = l.posti;
      const pool = altre.slice().sort(() => r() - 0.5);
      l.iscritte = pool.slice(0, n);
      if (n === l.posti && !passata && r() > 0.4) l.attesa = pool.slice(n, n + 1 + Math.floor(r() * 2));
      if (passata) l.presenti = l.iscritte.filter(() => r() > 0.12);
    });

    // La cliente della demo (Giulia): una lezione già prenotata e una lezione completa da provare.
    const giulia = clienti[0];
    const future = lezioni.filter(l => l.inizio > addDays(now, 0) && l.inizio - now > 30 * 3600000);
    const primaPrenotata = future.find(l => l.corso === "matwork" && l.iscritte.length < l.posti);
    if (primaPrenotata) primaPrenotata.iscritte.push(giulia.id);
    const completa = future.find(l => l !== primaPrenotata && l.corso !== "matwork");
    if (completa) {
      completa.iscritte = altre.slice(3, 3 + completa.posti);
      completa.attesa = [];
      completa.demoCompleta = true;
    }
    lezioni.filter(l => l.inizio < now).slice(-6).forEach((l, i) => {
      if (i % 2 === 0 && !l.iscritte.includes(giulia.id) && l.iscritte.length < l.posti) { l.iscritte.push(giulia.id); l.presenti.push(giulia.id); }
    });

    // Appuntamenti individuali già fissati.
    const appuntamenti = [];
    let aid = 1;
    function app(clienteId, corsoId, giorniDa, ora, stato) {
      const corso = corsi.find(c => c.id === corsoId);
      appuntamenti.push({ id: "a" + (aid++), cliente: clienteId, corso: corsoId, docente: corso.docente, inizio: at(addDays(oggi, giorniDa), ora), durata: corso.durata, stato: stato || "confermato", presente: giorniDa < 0 });
    }
    app("c4", "personal", 0, "09:00"); app("c13", "personal", 1, "10:00"); app("c9", "reformer", 1, "11:00");
    app("c4", "personal", 3, "09:00"); app("c6", "coppia", 2, "16:00"); app("c11", "reformer", 2, "16:00", "da-confermare");
    app("c9", "reformer", -2, "11:00"); app("c13", "personal", -1, "10:00");

    // Movimenti di cassa del mese per la sezione Incassi.
    const movimenti = [];
    let mid = 1;
    const inizioMese = new Date(now.getFullYear(), now.getMonth(), 1);
    const giorniMese = Math.max(1, Math.floor((now - inizioMese) / DAY));
    for (let i = 0; i < 46; i++) {
      const p = listino[Math.floor(r() * listino.length)];
      const c = clienti[Math.floor(r() * 15)];
      movimenti.push({ id: "m" + (mid++), data: addDays(inizioMese, Math.floor(r() * giorniMese)), cliente: c.id, prodotto: p.id, descr: p.nome, importo: p.prezzo, metodo: r() > 0.38 ? "app" : "pos" });
    }
    movimenti.sort((a, b) => b.data - a.data);

    return {
      now, oggi,
      staff, corsi, listino, disponibilita, confermaManuale,
      clienti, lezioni, appuntamenti, movimenti,
      impostazioni: {
        disdettaGruppoOre: 12, disdettaIndividualeOre: 24,
        attesaMinuti: 30, attesaTutteSottoOre: 3,
        validitaTessera: "anno-solare",
        promemoriaLezioneOre: [24, 3],
        avvisoScadenzeGiorni: [30, 7],
        googleCalendar: { chiara: true, laura: false, sara: false }
      },
      notifiche: [],
      meId: giulia.id
    };
  }

  window.DemoData = { build, addDays, startOfDay, at, DAY };
})();
