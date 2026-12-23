// Quali notifiche del Desk sono da mandare adesso (9/12/2026, Dre).
// Il calendario e' solo per le call: le cose da fare (chiamare, richiamare, ricontattare) avvisano dal Desk,
// 10 minuti prima e all'ora segnata. Dopo ogni cosa di Dre, se non l'ha aggiornata, arriva «Com'è andata con Nome?»:
// 30 minuti dopo l'ora per le chiamate, 30 minuti dopo la fine per le call. Prima delle call, «Manda il video» o «Manda il promemoria» 24 ore prima e «Manda il link» un'ora prima (10/12: i messaggi stanno nella Chat).
// Le offerte da preparare avvisano alla scadenza delle 48 ore.
// 10/12, Dre: un lead appena entrato avvisa subito con «Nuovo lead»: chi e', che azienda, da chiamare.
// Un lead nuovo ha la Data uguale all'arrivo; finche' nessuno la tocca non arrivano «Chiama» ne' «Com'è andata?».
// «Aggiornata» = la Data e' cambiata: quando Dre segna com'e' andata, la Data va avanti e l'avviso non e' piu' dovuto.

export interface LeadFoglio { id: string; nome: string; azienda: string; stato: string; data: string | null; chi: string; arrivato?: string | null; email?: string; sito?: string; fine?: string }
export interface Avviso { chiave: string; chi: string; titolo: string; testo: string; chat?: string; url?: string }

// 22/12, Dre: «diversi colori, in base all'urgenza, cosi' col tempo collego il colore al tipo di cosa da fare».
// Il colore di una notifica lo decide il telefono: il nostro e' il pallino davanti al titolo. Un colore, una cosa da fare.
export const COLORE = {
  adesso: "🔴", // chiama adesso
  traPoco: "🟠", // tra 10 minuti
  messaggio: "🟣", // manda un messaggio (lo stesso viola del tasto nel Desk)
  offerte: "🟡", // le offerte scadono
  nuovo: "🟢", // e' entrato un lead
  comeAndata: "🔵", // aggiorna il lead, con calma
  cambiata: "⚪", // una call spostata o annullata
};

// 22/12: la data del foglio e' di Dre (quando si e' segnato di risentire il lead), l'ora della call sta in calendario.
// Prima, per chi era in uno stato di call, il promemoria si leggeva come ora della call: «Manda il link» invece di
// «Chiama». Le call arrivano dalla tabella desk_calendario, che la funzione desk-call riscrive a ogni lettura.
// Stessa regola di aggancia() in src/desk/datiCall.ts. Senza call in calendario vale il foglio, come prima.
export interface CallCal { inizio: string; fine: string; ospiti: string[] }
export const PROMEMORIA = "Promemoria";
const giornoRoma = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
export function separa(lead: LeadFoglio[], call: CallCal[], adesso: Date): LeadFoglio[] {
  const prossime = call.filter((c) => giornoRoma(new Date(c.fine)) >= giornoRoma(adesso))
    .sort((a, b) => new Date(a.inizio).getTime() - new Date(b.inizio).getTime());
  return lead.flatMap((l) => {
    const email = (l.email || "").trim().toLowerCase();
    const c = CALL.has(l.stato) && email ? prossime.find((x) => x.ospiti.includes(email)) : undefined;
    if (!c) return [l];
    const laCall = { ...l, data: c.inizio, fine: c.fine };
    const t = l.data ? new Date(l.data).getTime() : NaN;
    const vicino = (iso?: string | null) => !!iso && Math.abs(new Date(iso).getTime() - t) < 60_000;
    return isNaN(t) || vicino(c.inizio) || vicino(l.arrivato) ? [laCall] : [laCall, { ...l, stato: PROMEMORIA }];
  });
}

// 9/12: gli stati del funnel Touris
const CALL = new Set(["Call conoscitiva", "Call offerta"]);
export { CALL as IN_CALL };
// la call conoscitiva dura 45 minuti, quella dell'offerta un'ora
const DURATA: Record<string, number> = { "Call conoscitiva": 45, "Call offerta": 60 };
// 10/12, Dre: i messaggi WhatsApp li prepara la Chat del Desk (src/desk/regoleChat.ts, stesse regole di orario):
// il video dell'ora di analisi o il promemoria con il caso di Cristiano 24 ore prima della call, il link un'ora prima.
// La notifica dice di mandarlo; se nella Chat e' gia' segnato come mandato (desk_chat, chiave «chat») non parte.

// le ore di Roma, anche se la funzione gira in UTC
export function partiRoma(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { a: p.year, m: p.month, g: p.day, h: p.hour, min: p.minute };
}
// 10/12, Dre: «mandiamo 24 ore prima e un'ora prima»: il primo messaggio 24 ore prima della call, il secondo un'ora prima
const ORA_MS = 3_600_000;
export function quandoPromemoria(call: Date): Date {
  return new Date(call.getTime() - 24 * ORA_MS);
}
export const CHIUSI = new Set(["Vinto", "Perso"]);
const MINUTO = 60_000;
// un avviso si manda se la sua ora e' passata da meno di cosi' (il giro gira ogni minuto; niente arretrati vecchi)
export const FINESTRA = 15 * MINUTO;

// 10/12: il nome di battesimo con la stessa regola della Chat (src/desk/regoleChat.ts, nomeDiBattesimo):
// «Marco rossi» -> «Marco», «Bus Service di Paolo Bianchi» -> «Paolo»; se non c'e', l'azienda senza «di ...»
const POSTA_PERSONALE = /@(gmail|googlemail|hotmail|outlook|live|libero|yahoo|icloud|me|virgilio|alice|tin|tiscali|fastwebnet|email|msn|aol|proton|protonmail)\./;
const NON_NOMI = new Set(["info", "booking", "prenotazioni", "admin", "contatti", "ufficio", "sales", "noreply", "hello", "ciao", "tour", "tours", "travel", "viaggi", "agenzia", "staff", "direzione", "amministrazione", "segreteria"]);
const maiuscola = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
const pulisci = (t: string) => (t || "").toLowerCase().replace(/\b(srl|srls|snc|sas|spa)\b\.?/g, "").replace(/\s+/g, " ").trim();
export function nomeDiBattesimo(l: { nome: string; azienda: string; email?: string }): string {
  const nome = (l.nome || "").trim();
  const di = nome.match(/\bdi\s+([A-Za-zÀ-ÿ']{2,})\s+[A-Za-zÀ-ÿ']{2,}/i);
  if (di) return maiuscola(di[1]);
  const p = nome.split(/\s+/).filter(Boolean);
  const n = pulisci(nome);
  const a = pulisci(l.azienda);
  const eAzienda = n === a || (a.split(" ").length >= 2 && n.startsWith(a)) || NON_NOMI.has(p[0]?.toLowerCase() ?? "");
  if (p.length >= 2 && !eAzienda) return maiuscola(p[0]);
  const m = (l.email || "").toLowerCase().match(/^([a-zà-ÿ]{2,})[._]([a-zà-ÿ]{2,})\d*@/);
  if (m && POSTA_PERSONALE.test((l.email || "").toLowerCase()) && !NON_NOMI.has(m[1])) return maiuscola(m[1]);
  return "";
}
// AZIENDA O PERSONA? (23/12, Dre: «cosi' io so sempre qual e' il nome dell'azienda»). Nel modulo tanti scrivono come azienda
// il proprio nome: quella non si mostra. La regola sta solo qui, la usa anche il Desk (src/desk/nomi.ts).
export const parole = (t: string) => (t || "").toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter(Boolean);
const DITTA = /tour|viagg|travel|trip|bus|servi|driver|event|agen|group|s\.?r\.?l|s\.?a\.?s|s\.?p\.?a/i;
export function ePersona(l: { nome: string; azienda: string; email?: string; sito?: string }): boolean {
  const a = parole(l.azienda);
  const n = parole(l.nome);
  // nome e cognome ripetuti: «Mario Rossi Rossi» + «Mario Rossi». «Esempio Tour» dentro al nome resta un'azienda
  if (a.length === 2 && n.length > 2 && a.every((p) => n.includes(p)) && !DITTA.test(l.azienda)) return true;
  if (a.length !== 1) return false;
  if (n.length > 1 && n.includes(a[0])) return true;
  // nome e cognome divisi nei due campi: «Rossi» + «Mario» con la mail rossimario@…
  const mail = (l.email || "").toLowerCase();
  const casella = mail.split("@")[0];
  if (n.length === 1 && n[0] !== a[0] && casella.includes(a[0]) && casella.includes(n[0])) return true;
  // una parola sola che non c'entra col sito dell'azienda: «Rossi» + «Lucia», info@esempioviaggi.it
  const sito = (l.sito || "").trim().toLowerCase() || (POSTA_PERSONALE.test(mail) || /studiogalilei/.test(mail) ? "" : mail.split("@")[1] ?? "");
  return n.length === 1 && n[0] !== a[0] && !!sito && !sito.includes(a[0]);
}
/** Il nome dell'azienda del modulo, vuoto se e' il nome della persona. */
export const azienda = (l: { nome: string; azienda: string; email?: string; sito?: string }) => ePersona(l) ? "" : (l.azienda || "").trim();
/** Come si chiama in un titolo: l'azienda se c'e', se no la persona. */
export const titolo = (l: { nome: string; azienda: string; email?: string; sito?: string }) => azienda(l) || (l.nome || "").trim() || "un lead";

/** L'indirizzo che apre il Desk gia' sulla scheda di quel lead: tocchi la notifica e rispondi. */
export const scheda = (id: string) => `/desk#/d/lead/${encodeURIComponent(id)}`;

// prenotata, spostata, annullata (tabella desk_novita, la riempie desk-calendario)
export interface Novita { chiave: string; tipo: string; lead: string; nome: string; testo: string }
const DETTO: Record<string, string> = { prenotata: `${COLORE.nuovo} Call prenotata`, spostata: `${COLORE.cambiata} Call spostata`, annullata: `${COLORE.cambiata} Call annullata` };
export function avvisoNovita(n: Novita, lead: LeadFoglio[]): Avviso {
  const base = { chiave: `cal|${n.chiave}`, url: n.tipo === "annullata" && n.lead ? scheda(n.lead) : "/desk#/d/call" };
  if (!DETTO[n.tipo]) return { ...base, chi: "Dre", titolo: `${COLORE.cambiata} Controlla il calendario`, testo: n.testo };
  const l = lead.find((x) => x.id === n.lead);
  const chi = (l?.chi || "").trim() || "Dre";
  const persona = (l?.nome || n.nome).trim();
  const t = l ? titolo(l) : persona || "un ospite";
  const testo = n.testo.charAt(0).toUpperCase() + n.testo.slice(1);
  return { ...base, chi, titolo: `${DETTO[n.tipo]}: ${t}`, testo: persona && persona !== t ? `${persona}. ${testo}` : testo };
}

export function chiamalo(l: LeadFoglio): string {
  return nomeDiBattesimo(l) || (l.azienda || "").trim().replace(/\s+di\s+.*$/i, "").trim() || (l.nome || "").trim() || "il lead";
}

function ora(d: Date): string {
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
}

// «oggi», «domani» o «lunedì», per la notifica
function quando(t: Date, adesso: Date): string {
  const a = partiRoma(t), b = partiRoma(adesso);
  const giorni = Math.round((Date.UTC(a.a, a.m - 1, a.g) - Date.UTC(b.a, b.m - 1, b.g)) / 86_400_000);
  return giorni === 0 ? "oggi" : giorni === 1 ? "domani" : t.toLocaleDateString("it-IT", { weekday: "long", timeZone: "Europe/Rome" });
}

const VIOLA = "Tocca il tasto viola nel Desk.";
const minuscola = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function azione(stato: string, nome: string): string {
  if (stato === "Non risponde") return `Richiama ${nome}`;
  if (stato === "Follow-up") return `Ricontatta ${nome}`;
  return `Chiama ${nome}`;
}

export function avvisiDovuti(lead: LeadFoglio[], adesso: Date): Avviso[] {
  const out: Avviso[] = [];
  for (const l of lead) {
    if (!l.data || CHIUSI.has(l.stato)) continue;
    const t = new Date(l.data);
    if (isNaN(t.getTime())) continue;
    const chi = (l.chi || "").trim() || "Dre";
    const nome = chiamalo(l);
    const dove = azienda(l);
    const base = `${l.id}|${t.toISOString()}`;
    const arrivo = l.arrivato ? new Date(l.arrivato).getTime() : NaN;
    if (l.stato === "Da chiamare" && Math.abs(t.getTime() - arrivo) < MINUTO) {
      const passato = adesso.getTime() - arrivo;
      if (passato >= 0 && passato < FINESTRA) {
        const chiP = (l.nome || "").trim();
        // l'azienda si dice solo se aggiunge qualcosa al nome («Marco rossi», azienda «Marco»: niente)
        const ditta = dove && !chiP.toLowerCase().includes(dove.toLowerCase()) ? `${dove}. ` : "";
        out.push({ chiave: `${l.id}|nuovo`, chi, titolo: `${COLORE.nuovo} Nuovo lead: ${chiP || nome}`, testo: `${ditta}Nuovo da chiamare.`, url: scheda(l.id) });
      }
      continue;
    }
    const candidati: Array<{ quando: number; tipo: string; titolo: string; testo: string }> = [];
    if (l.stato === "Offerte da preparare") {
      // la scadenza delle 48 ore: un avviso solo, all'ora
      const passato = adesso.getTime() - t.getTime();
      if (passato >= 0 && passato < FINESTRA) out.push({ chiave: `${base}|offerte`, chi, url: scheda(l.id), titolo: `${COLORE.offerte} Offerte per ${nome}: scadono adesso`, testo: "Le due offerte vanno chiuse. Poi fissa la call offerta." });
      continue;
    }
    // i messaggi della Chat: il primo da 24 ore prima fino all'ora prima, poi quello dell'ultima ora fino alla call
    if (t.getTime() > adesso.getTime() && (l.stato === "Call conoscitiva" || l.stato === "Call offerta")) {
      const video = l.stato === "Call conoscitiva";
      const unOra = t.getTime() - ORA_MS;
      if (adesso.getTime() >= unOra) {
        out.push({
          chiave: `${base}|chat-unora`, chat: `${l.id}|unora|${t.toISOString()}`, chi, url: "/desk#/d/call",
          titolo: `${COLORE.messaggio} Manda il link a ${nome}`, testo: `Call alle ${ora(t)}. ${VIOLA}`,
        });
      } else if (adesso.getTime() >= quandoPromemoria(t).getTime()) {
        const tipo = video ? "video" : "promemoria";
        out.push({
          chiave: `${base}|chat-${tipo}`, chat: `${l.id}|${tipo}|${t.toISOString()}`, chi, url: "/desk#/d/call",
          titolo: `${COLORE.messaggio} Manda il ${tipo} a ${nome}`,
          testo: `Call ${quando(t, adesso)} alle ${ora(t)}. ${VIOLA}`,
        });
      }
    }
    if (!CALL.has(l.stato)) {
      candidati.push({ quando: t.getTime() - 10 * MINUTO, tipo: "prima", titolo: `${COLORE.traPoco} Tra 10 minuti: ${minuscola(azione(l.stato, nome))}`, testo: `Alle ${ora(t)}${dove ? `, ${dove}` : ""}.` });
      candidati.push({ quando: t.getTime(), tipo: "ora", titolo: `${COLORE.adesso} ${azione(l.stato, nome)}`, testo: `Adesso${dove ? `, ${dove}` : ""}.` });
    }
    // la fine vera e' quella in calendario; senza invito vale la durata di sempre
    const fine = l.fine ? new Date(l.fine).getTime() : t.getTime() + (DURATA[l.stato] ?? 0) * MINUTO;
    candidati.push({ quando: fine + 30 * MINUTO, tipo: "dopo", titolo: `${COLORE.comeAndata} Com'è andata con ${nome}?`, testo: "Aggiorna il lead nel Desk." });
    // solo l'ultimo gia' scattato: se e' gia' l'ora, il «tra 10 minuti» non serve piu'
    const dovuto = candidati.filter((c) => c.quando <= adesso.getTime()).pop();
    if (dovuto && adesso.getTime() - dovuto.quando < FINESTRA) out.push({ chiave: `${base}|${dovuto.tipo}`, chi, titolo: dovuto.titolo, testo: dovuto.testo, url: scheda(l.id) });
  }
  return out;
}
