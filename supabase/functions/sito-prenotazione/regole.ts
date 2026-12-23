// Le domande veloci dopo la prenotazione: dal sito arrivano solo i codici, le parole in italiano stanno qui.
// Cosi' dalla pagina pubblica non puo' entrare testo libero nelle risposte. Le stesse chiavi stanno nel sito (public/domande.js).
export const DOMANDE: Record<string, { nome: string; valori: Record<string, string> }> = {
  ruolo: { nome: "Ruolo", valori: { titolare: "Titolare o socio", responsabile: "Responsabile operativo", ufficio: "Ufficio o amministrazione", altro: "Altro ruolo" } },
  persone: { nome: "Persone in azienda", valori: { p5: "Da 1 a 5", p15: "Da 6 a 15", p50: "Da 16 a 50", p51: "Più di 50" } },
  partenze: { nome: "Partenze al giorno in alta stagione", valori: { a4: "Da 1 a 4", a15: "Da 5 a 15", a40: "Da 16 a 40", a41: "Più di 40" } },
  tempo: { nome: "Cosa fa perdere tempo", valori: {
    preventivi: "Preventivi e offerte", organizzare: "Organizzare lavori e persone", copiare: "Ricopiare gli stessi dati", documenti: "Documenti e fatture",
    liste: "Preparare e mandare le liste", autisti: "Organizzare autisti e mezzi", clienti: "Avvisare i clienti", tutto: "Un po' tutto",
  } },
  strumenti: { nome: "Con cosa lavorano oggi", valori: { carta: "Carta ed Excel", whatsapp: "WhatsApp e telefono", gestionale: "Un gestionale", tanti: "Più programmi separati" } },
  quando: { nome: "Quando vuole partire", valori: { subito: "Il prima possibile", tre: "Entro tre mesi", avanti: "Più avanti", capire: "Per ora vuole capire" } },
};

export interface Riga { id: string; email: string; nome: string; azienda: string; telefono: string; call_il: string | null; pagina: string; risposte: { etichetta: string; valore: string }[] }

const testo = (v: unknown, n: number) => (typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, n);

/** La riga da scrivere, o null se quello che arriva non e' una prenotazione del sito. */
export function riga(x: Record<string, unknown>, ora = new Date()): Riga | null {
  const id = testo(x.id, 36).toLowerCase();
  const email = testo(x.email, 254).toLowerCase();
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) return null;
  const t = new Date(testo(x.call_il, 40)).getTime();
  const valida = t > ora.getTime() - 86_400_000 && t < ora.getTime() + 400 * 86_400_000;
  const r = (x.risposte && typeof x.risposte === "object" ? x.risposte : {}) as Record<string, unknown>;
  const risposte = Object.entries(DOMANDE).flatMap(([k, d]) => {
    const c = Object.hasOwn(r, k) ? r[k] : undefined;
    return typeof c === "string" && Object.hasOwn(d.valori, c) ? [{ etichetta: d.nome, valore: d.valori[c] }] : [];
  });
  return { id, email, nome: testo(x.nome, 160), azienda: testo(x.azienda, 160), telefono: testo(x.telefono, 40), call_il: valida ? new Date(t).toISOString() : null, pagina: testo(x.pagina, 200).split("?")[0], risposte };
}
