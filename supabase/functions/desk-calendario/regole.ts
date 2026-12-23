// LE REGOLE DELLE PRENOTAZIONI (23/12/2026). Dre: «ogni prenotazione, ogni cosa sia collegata al desk e al mio Google
// Calendar, che tutto sia coerente e che tutte le notifiche siano coerenti». Un posto solo: le usa la funzione
// desk-calendario, che gira da sola: il Desk legge il risultato. Qui niente rete: solo i conti, con i loro test.

export interface Evento { id: string; inizio: string; fine: string; titolo: string; ospiti: { email: string }[] }
export interface LeadCal { id: string; nome: string; azienda: string; email?: string; stato: string; data: string | null; note?: string }
/** Come abbiamo visto un evento l'ultima volta. */
export interface Vista { id: string; inizio: string; email: string; nome: string; conta: boolean }

const DI_LAVORO = /studio\s*galilei|ora di analisi between/i;
const E_UNA_CALL = /call|chiamata conoscitiva|ora di analisi|allineamento|demo|offerta/i;
// il team che prova una prenotazione dalla mail personale non e' un lead
const TEAM = /^(carlo durigon|lorenzo fornasier|okay s[oö]zen|dramane yigo|giacomo facchin)$/i;
// «Demo Esempio - Dramane di STUDIO GALILEI SRL»: chi scrive la nostra ragione sociale ci sta vendendo qualcosa
const FORNITORE = /studio\s*galilei\s+s\.?r\.?l/i;
/** Gli inviti che nascono da «Imposta call» nel Desk: li ha appena fatti Dre, non c'e' da avvisarlo. */
const DAL_DESK = /· Studio Galilei$/;

/** Il nome dell'ospite dal titolo dell'invito («Mario Rossi e Studio Galilei, call…», «Studio Galilei - Mario Rossi - …»). */
export function nomeDaTitolo(titolo: string, email: string): string {
  const t = titolo.trim();
  const online = t.match(/ora di analisi between .+? and (.+)$/i)?.[1] ?? t.match(/chiamata conoscitiva\s*\((.+)\)\s*$/i)?.[1];
  if (online) return online.trim();
  const a = t.match(/^(.+?)\s+e\s+Studio Galilei\b/i)?.[1] ?? t.match(/^Studio Galilei\s*[-–:]\s*(.+?)\s*[-–:,]/i)?.[1];
  if (a && !DI_LAVORO.test(a)) return a.trim();
  return email.split("@")[0].replace(/[._-]+/g, " ").replace(/\d+/g, "").trim();
}

const mail = (t?: string | null) => (t || "").trim().toLowerCase();
export const esterni = (ev: Evento) => ev.ospiti.map((o) => mail(o.email)).filter((e) => e && !e.endsWith("@studiogalilei.com"));

/** Una call di lavoro con uno che nel foglio non c'e': chi e' e in che stato va messo. Se no, null. */
export function daAggiungere(ev: Evento, note: Set<string>): { email: string; nome: string; stato: "Call conoscitiva" | "Call offerta" } | null {
  if (!DI_LAVORO.test(ev.titolo) || !E_UNA_CALL.test(ev.titolo) || FORNITORE.test(ev.titolo)) return null;
  const e = esterni(ev);
  if (!e.length || e.some((x) => note.has(x))) return null;
  const nome = nomeDaTitolo(ev.titolo, e[0]);
  if (TEAM.test(nome)) return null;
  return { email: e[0], nome, stato: /offerta/i.test(ev.titolo) ? "Call offerta" : "Call conoscitiva" };
}

const stessaOra = (a?: string | null, b?: string | null) => !!a && !!b && Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 60_000;

export type Passo =
  | { tipo: "nuova"; ev: Evento; lead?: LeadCal; aggiungi?: { email: string; nome: string; stato: string }; stato?: string; zitta: boolean }
  | { tipo: "spostata"; ev: Evento; lead?: LeadCal; nome: string; da: string; data?: string }
  | { tipo: "annullata"; vista: Vista; lead?: LeadCal; data?: string };

/** Cosa e' cambiato in calendario dall'ultima lettura, e cosa va cambiato nel foglio perche' dica la stessa cosa. */
export function confronta(viste: Vista[], eventi: Evento[], lead: LeadCal[], adesso: Date): Passo[] {
  const futuro = (iso: string) => new Date(iso).getTime() > adesso.getTime();
  const perMail = new Map(lead.filter((l) => mail(l.email)).map((l) => [mail(l.email), l]));
  const leadDi = (ev: Evento) => esterni(ev).map((e) => perMail.get(e)).find(Boolean);
  const note = new Set(perMail.keys());
  const prima = new Map(viste.map((v) => [v.id, v]));
  const adessoId = new Set(eventi.map((e) => e.id));
  const sparite = viste.filter((v) => v.conta && futuro(v.inizio) && !adessoId.has(v.id));
  const out: Passo[] = [];
  const spostata = (ev: Evento, v: Vista) => {
    const l = leadDi(ev);
    // la data del foglio segue la call solo se era quella vecchia della call: un promemoria di Dre non si tocca
    out.push({ tipo: "spostata", ev, lead: l, nome: v.nome, da: v.inizio, data: l && stessaOra(l.data, v.inizio) ? ev.inizio : undefined });
  };
  for (const ev of eventi) {
    const v = prima.get(ev.id);
    if (v) {
      if (v.conta && futuro(ev.inizio) && !stessaOra(v.inizio, ev.inizio)) spostata(ev, v);
      continue;
    }
    if (!futuro(ev.inizio)) continue;
    // Cal.com, quando uno sposta, cancella l'invito e ne fa uno nuovo: stessa persona, quindi e' uno spostamento
    const i = sparite.findIndex((x) => esterni(ev).includes(x.email));
    if (i >= 0) {
      const v = sparite.splice(i, 1)[0];
      // stessa ora: l'ha spostata Dre dal Desk (desk-call ha gia' segnato il nuovo orario), non e' una novita'
      if (!stessaOra(v.inizio, ev.inizio)) spostata(ev, v);
      continue;
    }
    const l = leadDi(ev);
    const aggiungi = l ? undefined : daAggiungere(ev, note) ?? undefined;
    if (!l && !aggiungi) continue;
    // ha la call in agenda: non e' piu' «da chiamare»
    const stato = l && (l.stato === "Da chiamare" || l.stato === "Non risponde") ? "Call conoscitiva" : undefined;
    out.push({ tipo: "nuova", ev, lead: l, aggiungi, stato, zitta: DAL_DESK.test(ev.titolo) });
  }
  for (const v of sparite) {
    // ne resta un'altra in arrivo con la stessa persona: tolta la vecchia dopo aver fissato la nuova. Non ha annullato niente
    const altra = eventi.find((ev) => futuro(ev.inizio) && esterni(ev).includes(v.email));
    if (altra) { spostata(altra, v); continue; }
    const l = perMail.get(v.email);
    // il lead torna in cima a Oggi: c'e' da fissarne un'altra
    out.push({ tipo: "annullata", vista: v, lead: l, data: l && stessaOra(l.data, v.inizio) ? adesso.toISOString() : undefined });
  }
  return out;
}

/** La fotografia da tenere per la prossima volta. `conta`: e' la call di un lead, quindi se cambia lo si dice. */
export function fotografa(eventi: Evento[], lead: LeadCal[]): Vista[] {
  const note = new Map(lead.filter((l) => mail(l.email)).map((l) => [mail(l.email), l]));
  return eventi.filter((ev) => esterni(ev).length).map((ev) => {
    const e = esterni(ev), sua = e.find((x) => note.has(x));
    const nuovo = sua ? null : daAggiungere(ev, new Set());
    return { id: ev.id, inizio: ev.inizio, email: sua ?? e[0], nome: nomeDaTitolo(ev.titolo, sua ?? e[0]), conta: !!sua || !!nuovo };
  });
}

/** «venerdì 25/12 alle 10:00», in ora di Roma. */
export function quandoCall(iso: string): string {
  const d = new Date(iso), z = { timeZone: "Europe/Rome" } as const;
  return `${d.toLocaleDateString("it-IT", { weekday: "long", ...z })} ${d.toLocaleDateString("it-IT", { day: "numeric", month: "numeric", ...z })} alle ${d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", ...z })}`;
}

/** Annullata: lo si scrive in cima alla nota del lead, cosi' chi lo risente sa perche' (il Desk lo mostra sulla carta). */
export const notaAnnullata = (note: string | undefined, inizio: string) => {
  const riga = `Ha annullato la call di ${quandoCall(inizio)}.`;
  return (note ?? "").includes(riga) ? note! : [riga, (note ?? "").trim()].filter(Boolean).join(" ");
};
