// Il testo che finisce in cima alla scheda della call (10/12/2026). Corto, da leggere in dieci secondi:
//   Esempio Viaggi Srl, Palermo, dal 2001, 7 dipendenti. P.IVA 01234567890.
//   Viaggi di istruzione per le scuole e gruppi in Sicilia.
//   2024: fatturato 5,25 milioni, utile 93 mila. 2023: fatturato 4,12 milioni, utile 150 mila.
//   Fonte: aziende.it
export interface Ricerca {
  stessa_azienda?: string; perche?: string; ragione_sociale?: string; piva?: string; citta?: string; forma?: string;
  dal?: string | number; dipendenti?: string | number; cosa_fanno?: string;
  bilanci?: Array<{ anno: number; fatturato?: number | null; utile?: number | null }>;
  fonte?: string; sito?: string; sito_ufficiale?: string; verificati?: boolean; sito_letto?: number;
}

/** 5253993 -> «5,25 milioni», 93140 -> «93 mila», -12000 -> «perdita di 12 mila» */
export function euro(n: number): string {
  const a = Math.abs(n);
  const t = a >= 1_000_000 ? `${(a / 1_000_000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} milioni`
    : a >= 1000 ? `${Math.round(a / 1000).toLocaleString("it-IT")} mila` : `${Math.round(a)} euro`;
  return n < 0 ? `perdita di ${t}` : t;
}

export function formatta(r: Ricerca): string {
  const righe: string[] = [];
  const certa = r.stessa_azienda === "si" || r.stessa_azienda === "probabile";
  if (!certa) {
    righe.push("Non ho trovato con certezza l'azienda nei registri pubblici.");
    if (r.cosa_fanno) righe.push(r.cosa_fanno);
    return righe.join("\n");
  }
  const testa = [r.ragione_sociale, r.citta, r.dal ? `dal ${r.dal}` : "", r.dipendenti ? `${r.dipendenti} dipendenti` : ""].filter(Boolean).join(", ");
  righe.push(testa + "." + (r.piva ? ` P.IVA ${r.piva}.` : ""));
  if (r.cosa_fanno) righe.push(r.cosa_fanno);
  const anni = (r.bilanci ?? []).filter((b) => b && b.anno && (b.fatturato != null || b.utile != null)).sort((a, b) => b.anno - a.anno).slice(0, 2);
  if (anni.length && r.verificati === false) {
    righe.push("Bilancio non verificato: i numeri trovati non tornano con la scheda pubblica.");
  } else if (anni.length) {
    righe.push(anni.map((b) => `${b.anno}: ` + [b.fatturato != null ? `fatturato ${euro(b.fatturato)}` : "", b.utile != null ? (b.utile < 0 ? euro(b.utile) : `utile ${euro(b.utile)}`) : ""].filter(Boolean).join(", ") + ".").join(" "));
  } else if (/individual/i.test(r.forma ?? "")) {
    righe.push("Ditta individuale: il bilancio non è pubblico.");
  } else {
    righe.push("Bilancio non trovato.");
  }
  if (r.stessa_azienda === "probabile") righe.push("Da confermare in call: " + (r.perche || "l'abbinamento non è sicuro."));
  // 22/12, Dre: il sito sotto il nome del lead. Si scrive solo se il modulo non l'aveva (lo legge la scheda cliente del Desk)
  const sito = (r.sito_ufficiale || "").trim().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!r.sito && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(sito)) righe.push("Sito: " + sito);
  if (r.fonte) righe.push("Fonte: " + r.fonte.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, ""));
  return righe.join("\n");
}

// aziende.it ha l'indirizzo fatto dalla ragione sociale: «Esempio Viaggi S.r.l.» -> esempio-viaggi-s-r-l (o esempio-viaggi-srl)
export function indirizziAziende(ragione: string): string[] {
  const base = ragione.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " e ");
  const a = base.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const b = base.replace(/s\.\s?r\.\s?l\.?/g, "srl").replace(/s\.\s?p\.\s?a\.?/g, "spa").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const c = a.replace(/-(srl|s-r-l|spa|s-p-a|srls|snc|sas)(-.*)?$/, "-s-r-l");
  return [...new Set([a, b, c])].filter(Boolean).map((x) => `https://www.aziende.it/${x}`);
}

// la tabella «Anno Fatturato Δ% Utile/Perdita Dipendenti Capitale» di aziende.it, letta senza modello
export function bilanciAziende(testo: string): Array<{ anno: number; fatturato: number; utile: number | null }> {
  const i = testo.indexOf("Utile/Perdita");
  if (i < 0) return [];
  const pezzo = testo.slice(i, i + 600);
  const num = (x: string) => Number(x.replace(/[€\s.]/g, "").replace(",", "."));
  const out: Array<{ anno: number; fatturato: number; utile: number | null }> = [];
  const re = /(20\d\d)\s+€\s?(-?[\d.]+)\s+(?:[+-]?[\d,]+%(?:\s+vs\s+\d{4})?\s+|[—-]\s+)?(-?\s?€\s?-?[\d.]+|[—-])?/g;
  for (const m of pezzo.matchAll(re)) {
    const u = m[3] && /\d/.test(m[3]) ? num(m[3].replace(/^-\s?€/, "€-")) : null;
    out.push({ anno: Number(m[1]), fatturato: num(m[2]), utile: u });
  }
  return out.slice(0, 3);
}
