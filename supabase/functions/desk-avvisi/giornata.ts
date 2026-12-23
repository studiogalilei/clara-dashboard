// LA GIORNATA (23/12/2026). Dre: «che mi si crei un'abitudine nel gestire tutti questi lead». La mattina una notifica dice
// cosa c'e', la sera quanti ne ha fatti e chi resta; nel Desk la stessa conta. Un posto solo: la usano le notifiche e il Desk.
// Fatto = stamattina era da sentire e adesso non lo e' piu': rimandato, chiuso, o con una call in agenda.
import { type Avviso, type CallCal, CHIUSI, chiamalo, IN_CALL, type LeadFoglio, partiRoma } from "./avvisi.ts";

export type LeadGiorno = Pick<LeadFoglio, "id" | "nome" | "azienda" | "stato" | "data" | "chi" | "email" | "sito">;
/** Una call resta «in arrivo» fino a mezz'ora dopo la fine: li' parte «Com'è andata?» e il lead passa in Da seguire. */
export const CODA = 30 * 60_000;
export const inArrivo = (c: { fine: string }, adesso: Date) => new Date(c.fine).getTime() + CODA > adesso.getTime();
export const giornoRoma = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });

const mia = (l: LeadGiorno, call: CallCal[], adesso: Date) => {
  const e = (l.email || "").trim().toLowerCase();
  return e ? call.find((c) => inArrivo(c, adesso) && c.ospiti.includes(e)) : undefined;
};

/** I lead di Dre da sentire o aggiornare entro stasera. */
export function daFare<T extends LeadGiorno>(lead: T[], call: CallCal[], adesso: Date): T[] {
  const oggi = giornoRoma(adesso);
  return lead.filter((l) => !CHIUSI.has(l.stato) && ((l.chi || "").trim() || "Dre") === "Dre" && !mia(l, call, adesso)
    && (!l.data || giornoRoma(new Date(l.data)) <= oggi));
}

/** Quanti ne ha fatti oggi, su quanti: `visti` sono quelli da fare incontrati durante la giornata. */
export function conta(lead: LeadGiorno[], call: CallCal[], visti: string[], adesso: Date): { fatti: number; totale: number; restano: LeadGiorno[] } {
  const restano = daFare(lead, call, adesso);
  const ora = new Set(restano.map((l) => l.id));
  const fatti = lead.filter((l) => visti.includes(l.id) && !ora.has(l.id)).length;
  return { fatti, totale: fatti + restano.length, restano };
}

const n = (q: number, uno: string, tanti: string) => `${q} ${q === 1 ? uno : tanti}`;
const elenco = (v: string[]) => v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} e ${v.at(-1)}`;
const nomi = (l: LeadGiorno[]) => l.length > 4 ? `${l.slice(0, 3).map(chiamalo).join(", ")} e altri ${l.length - 3}` : elenco(l.map(chiamalo));

const DURA = 15; // minuti entro cui il giro puo' ancora mandarla
export const MATTINA = 8 * 60 + 30;
export const SERA = 18 * 60 + 30;

/** La notifica della mattina e quella della sera, se e' la loro ora. Sabato e domenica solo se c'e' una call. */
export function avvisiGiornata(lead: LeadGiorno[], call: CallCal[], visti: string[], adesso: Date): Avviso[] {
  const p = partiRoma(adesso), minuti = p.h * 60 + p.min, oggi = giornoRoma(adesso);
  const mattina = minuti >= MATTINA && minuti < MATTINA + DURA, sera = minuti >= SERA && minuti < SERA + DURA;
  if (!mattina && !sera) return [];
  const aperti = lead.filter((l) => !CHIUSI.has(l.stato) && ((l.chi || "").trim() || "Dre") === "Dre");
  const conCall = (g: string) => aperti.map((l) => ({ l, c: call.find((x) => giornoRoma(new Date(x.inizio)) === g && x.ospiti.includes((l.email || "").trim().toLowerCase())) }))
    .filter((x) => x.c).sort((a, b) => new Date(a.c!.inizio).getTime() - new Date(b.c!.inizio).getTime());
  const callOggi = conCall(oggi);
  const festa = [0, 6].includes(new Date(Date.UTC(p.a, p.m - 1, p.g)).getUTCDay());
  if (festa && !callOggi.length) return [];
  const { fatti, totale, restano } = conta(lead, call, visti, adesso);
  // chi ha avuto la call e non e' stato aggiornato viene prima di tutti: la risposta e' fresca
  const daDire = restano.filter((l) => IN_CALL.has(l.stato));

  if (mattina) {
    const nuovi = restano.filter((l) => l.stato === "Da chiamare").length;
    const offerte = restano.filter((l) => l.stato === "Offerte da preparare").length;
    const altri = restano.length - nuovi - offerte;
    const pezzi = [callOggi.length && n(callOggi.length, "call", "call"), nuovi && n(nuovi, "nuovo", "nuovi"), altri && n(altri, "follow-up", "follow-up"), offerte && n(offerte, "offerta", "offerte")].filter(Boolean) as string[];
    if (!pezzi.length) return [];
    const prima = callOggi[0];
    const ora = prima && new Date(prima.c!.inizio).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
    const testo = [prima && `Prima call alle ${ora} con ${chiamalo(prima.l)}.`, daDire.length && `Da aggiornare: ${nomi(daDire)}.`].filter(Boolean).join(" ");
    return [{ chiave: `mattina|${oggi}`, chi: "Dre", titolo: `☀️ Oggi ${elenco(pezzi)}`, testo: testo || "Apri il Desk e parti dal primo.", url: restano.length ? "/desk#/d/lead" : "/desk#/d/call" }];
  }
  if (!totale) return [];
  if (!restano.length) {
    const domani = conCall(giornoRoma(new Date(adesso.getTime() + 86_400_000))).length;
    return [{ chiave: `sera|${oggi}`, chi: "Dre", titolo: `🌙 Giornata chiusa: ${fatti} su ${totale}`, testo: domani ? `Tutto aggiornato. Domani hai ${n(domani, "call", "call")}.` : "Tutto aggiornato. A domani.", url: "/desk#/d/lead" }];
  }
  const altri = restano.filter((l) => !IN_CALL.has(l.stato));
  const testo = [daDire.length && `Com'è andata con ${nomi(daDire)}?`, altri.length && `${altri.length === 1 ? `Resta ${nomi(altri)}: sentilo o rimandalo` : `Restano ${nomi(altri)}: sentili o rimandali`}.`].filter(Boolean).join(" ");
  return [{ chiave: `sera|${oggi}`, chi: "Dre", titolo: `🌙 ${fatti} su ${totale}, ${restano.length === 1 ? "ne manca uno" : `ne mancano ${restano.length}`}`, testo, url: "/desk#/d/lead" }];
}
