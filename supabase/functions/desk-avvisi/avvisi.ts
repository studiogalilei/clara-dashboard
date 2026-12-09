// Quali notifiche del Desk sono da mandare adesso (9/12/2026, Dre).
// Il calendario e' solo per le call: le cose da fare (chiamare, richiamare, sentire per la proposta) avvisano dal Desk,
// 10 minuti prima e all'ora segnata. Dopo ogni cosa di Dre, se non l'ha aggiornata, arriva «Com'è andata con Nome?»:
// 30 minuti dopo l'ora per le chiamate, 30 minuti dopo la fine per le call (che durano un'ora).
// «Aggiornata» = la Data e' cambiata: quando Dre segna com'e' andata, la Data va avanti e l'avviso non e' piu' dovuto.

export interface LeadFoglio { id: string; nome: string; azienda: string; stato: string; data: string | null; chi: string }
export interface Avviso { chiave: string; chi: string; titolo: string; testo: string }

const CALL = new Set(["Call di analisi", "Call con programmatore"]);
const CHIUSI = new Set(["Vinto", "Perso"]);
const MINUTO = 60_000;
// un avviso si manda se la sua ora e' passata da meno di cosi' (il giro gira ogni 5 minuti; niente arretrati vecchi)
export const FINESTRA = 15 * MINUTO;

// «Vincenzo Campanella» -> «Vincenzo»; nome assente o uguale all'azienda -> l'azienda senza «di ...»
export function chiamalo(l: LeadFoglio): string {
  const azienda = (l.azienda || "").trim().replace(/\s+di\s+.*$/i, "").trim();
  const p = (l.nome || "").trim().split(/\s+/).filter(Boolean);
  const primo = p.length >= 2 && p[0].toLowerCase() !== (azienda.split(/\s+/)[0] || "").toLowerCase() ? p[0] : "";
  if (primo) return primo.charAt(0).toUpperCase() + primo.slice(1).toLowerCase();
  return azienda || (l.nome || "").trim() || "il lead";
}

function ora(d: Date): string {
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
}

const minuscola = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function azione(stato: string, nome: string): string {
  if (stato === "Non risponde") return `Richiama ${nome}`;
  if (stato === "Proposta inviata") return `Senti ${nome} per la proposta`;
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
    const dove = (l.azienda || "").trim();
    const base = `${l.id}|${t.toISOString()}`;
    const candidati: Array<{ quando: number; tipo: string; titolo: string; testo: string }> = [];
    if (!CALL.has(l.stato)) {
      candidati.push({ quando: t.getTime() - 10 * MINUTO, tipo: "prima", titolo: `Tra 10 minuti: ${minuscola(azione(l.stato, nome))}`, testo: `Alle ${ora(t)}${dove ? `, ${dove}` : ""}.` });
      candidati.push({ quando: t.getTime(), tipo: "ora", titolo: azione(l.stato, nome), testo: `Adesso${dove ? `, ${dove}` : ""}.` });
    }
    const fine = t.getTime() + (CALL.has(l.stato) ? 60 : 0) * MINUTO;
    candidati.push({ quando: fine + 30 * MINUTO, tipo: "dopo", titolo: `Com'è andata con ${nome}?`, testo: "Aggiorna il lead nel Desk." });
    // solo l'ultimo gia' scattato: se e' gia' l'ora, il «tra 10 minuti» non serve piu'
    const dovuto = candidati.filter((c) => c.quando <= adesso.getTime()).pop();
    if (dovuto && adesso.getTime() - dovuto.quando < FINESTRA) out.push({ chiave: `${base}|${dovuto.tipo}`, chi, titolo: dovuto.titolo, testo: dovuto.testo });
  }
  return out;
}
