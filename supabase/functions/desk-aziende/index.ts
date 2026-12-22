// CHI E' L'AZIENDA DEL LEAD (10/12/2026). Dre: «per tararmi con le aziende, un sistema che fa ricerca su chi sono
// e quanto fatturano (incluso l'utile, che e' quello importante), in alto nella preparazione di Clara,
// con una breve descrizione e il fatturato dell'anno scorso con l'utile».
//
// Ogni 5 minuti (pg_cron, schema_v134) legge i lead dal foglio e ne prende UNO aperto senza «Azienda in breve».
// 1. il sito del lead (o la copia archiviata se e' giu'): cosa fanno e, se c'e', la partita IVA nel piede;
// 2. un modello con la ricerca web trova ragione sociale, partita IVA e la scheda pubblica del bilancio
//    (aziende.it, reportaziende.it, ...) e dice se e' davvero la stessa azienda (partita IVA, indirizzo, nome);
// 3. i numeri si ricontrollano leggendo quella scheda: se non ci sono scritti, la scheda lo dice;
// 4. il testo va nella colonna «Azienda in breve» del foglio, che lo mette in cima alla scheda della call.
// Una ditta individuale non deposita il bilancio: lo dice, senza inventare. Se non e' sicuro, lo dice.
// La memoria sta in desk_aziende: ogni lead si cerca una volta sola.
//
// IN CLOUD: deploy desk-aziende senza JWT (la chiama pg_cron); segreti gia' presenti: TOURIS_SHEET_URL,
// OPENAI_API_KEY.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { bilanciAziende, formatta, indirizziAziende, type Ricerca } from "./aziende.ts";

const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const OPENAI = Deno.env.get("OPENAI_API_KEY") ?? "";
const MODELLO = Deno.env.get("MODELLO_AZIENDE") ?? "gpt-4.1-mini";
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

type Lead = { id: string; nome: string; azienda: string; sito: string; email: string; stato: string; profilo?: string };

const POSTA = /@(gmail|googlemail|hotmail|outlook|live|libero|yahoo|icloud|me|virgilio|alice|tin|tiscali|fastwebnet|email|msn|aol|proton|protonmail|pec)\./i;

function dominio(l: Lead): string {
  const s = (l.sito || "").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  if (s) return s;
  const e = (l.email || "").toLowerCase();
  return e.includes("@") && !POSTA.test(e) ? e.split("@")[1] : "";
}

function testoPagina(html: string): string {
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&euro;/g, "€").replace(/&mdash;/g, "—").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, " ").trim();
}

async function leggi(url: string, max = 12000): Promise<string> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36", "Accept-Language": "it-IT,it" }, redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (!r.ok) return "";
    const t = testoPagina(await r.text());
    return t.length < 200 || /database error|error establishing/i.test(t) ? "" : t.slice(0, max);
  } catch { return ""; }
}

// il sito: la home e, se c'e', la pagina contatti; se e' giu', l'ultima copia di archive.org
async function sito(d: string): Promise<string> {
  if (!d) return "";
  let t = await leggi(`https://${d}`, 8000) || await leggi(`https://www.${d}`, 8000);
  if (!t) t = await leggi(`https://web.archive.org/web/2026/https://www.${d}/`, 8000);
  return t;
}

// i numeri trovati si ricontrollano sulla scheda: il fatturato deve essere scritto li', per intero o in milioni
export function numeriSullaPagina(testo: string, bilanci: Ricerca["bilanci"]): boolean {
  const cifre = testo.replace(/[.\s]/g, "");
  return (bilanci ?? []).some((b) => {
    if (b.fatturato == null) return false;
    const intero = String(Math.round(b.fatturato));
    const mln = (b.fatturato / 1_000_000).toFixed(2).replace(".", ",");
    return cifre.includes(intero) || testo.includes(mln);
  });
}

export async function ricerca(l: Lead): Promise<Ricerca> {
  const d = dominio(l);
  const testoSito = await sito(d);
  const piva = (testoSito.match(/(?:p\.?\s?iva|partita\s+iva|vat|c\.?f\.?\s*e\s*p\.?\s?iva)[^0-9]{0,25}(?:IT)?\s?(\d{11})/i) ?? [])[1] ?? "";

  // 10/12: SearchApi ha finito le ricerche del mese; cerca il modello con la sua ricerca web (stessa chiave OpenAI)
  const prompt = `Sei l'assistente di un'agenzia che vende gestionali su misura a tour operator. Prima di una call vuoi sapere chi e' l'azienda del lead e quanto fattura.

IL LEAD (dal modulo): nome «${l.nome}», azienda «${l.azienda}», sito «${d || "nessuno"}», email «${l.email}».
PARTITA IVA TROVATA SUL SITO DEL LEAD: ${piva || "nessuna"}
IL SITO DEL LEAD (inizio del testo): ${testoSito.slice(0, 3000) || "(non raggiungibile)"}

Cerca sul web la ragione sociale e la partita IVA, poi la scheda pubblica del bilancio (aziende.it, reportaziende.it, companyreports.it, ufficiocamerale.it, atoka) con fatturato e utile degli ultimi anni.
Controlla che sia la STESSA azienda: partita IVA del sito, stesso indirizzo o citta', stesso dominio o attivita'. Un nome simile non basta.

Rispondi SOLO con un JSON, senza testo attorno:
{"stessa_azienda": "si" | "probabile" | "no" | "non trovata",
 "perche": "come hai capito che e' la stessa, in una frase",
 "ragione_sociale": "", "piva": "", "citta": "", "forma": "srl | spa | snc | sas | ditta individuale | altro | ''",
 "dal": "anno di fondazione o ''", "dipendenti": "numero o ''",
 "sito_ufficiale": "il dominio del sito dell'azienda (es. esempio.it), solo se l'hai trovato e sei sicuro che e' il loro, o ''",
 "cosa_fanno": "una o due frasi in italiano semplice su cosa fanno davvero (clienti, tipo di tour, zone)",
 "bilanci": [{"anno": ANNO, "fatturato": EURO_INTERI, "utile": EURO_INTERI_O_NEGATIVO}],
 "fonte": "url esatto della scheda da cui hai preso i numeri"}
Regole: numeri solo se letti su una scheda, in euro interi, l'utile negativo se e' una perdita; mai stimare. «bilanci» dal piu' recente, al massimo 3 anni.
Una ditta individuale non pubblica il bilancio: «bilanci» vuoto.`;

  const r = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODELLO, tools: [{ type: "web_search_preview", search_context_size: "medium", user_location: { type: "approximate", country: "IT" } }], input: prompt }),
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw new Error(`modello ${r.status} ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const testo = (j.output ?? []).flatMap((o: { content?: Array<{ text?: string }> }) => o.content ?? []).map((c: { text?: string }) => c.text ?? "").join("\n");
  const json = (testo.match(/\{[\s\S]*\}/) ?? ["{}"])[0];
  const dati = JSON.parse(json) as Ricerca;
  // i numeri veri: la tabella di aziende.it, solo se la pagina ha la stessa partita IVA
  const pivaCerta = (dati.piva || piva || "").replace(/\D/g, "").slice(-11);
  if (dati.ragione_sociale && pivaCerta.length === 11) {
    for (const url of indirizziAziende(dati.ragione_sociale)) {
      const t = await leggi(url, 80000);
      if (!t.includes(pivaCerta)) continue;
      const b = bilanciAziende(t);
      if (b.length) return { ...dati, piva: pivaCerta, bilanci: b, fonte: url, verificati: true, sito: d, sito_letto: testoSito.length };
    }
  }
  // se no, la scheda citata dal modello deve avere quei numeri scritti; altrimenti non si mostrano
  let verificati = false;
  if (dati.bilanci?.length && dati.fonte) verificati = numeriSullaPagina(await leggi(dati.fonte, 60000), dati.bilanci);
  return { ...dati, sito: d, verificati, sito_letto: testoSito.length };
}

Deno.serve(async (req) => {
  if (!FOGLIO || !OPENAI) return rispondi({ ok: false, perche: "mancano i segreti" }, 500);
  const corpo = await req.json().catch(() => ({})) as { prova?: Lead };
  // la prova: un lead passato a mano, niente scritto da nessuna parte
  if (corpo.prova) {
    const ris = await ricerca(corpo.prova);
    return rispondi({ ok: true, ricerca: ris, testo: formatta(ris) });
  }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const lista = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ azione: "lista" }), signal: AbortSignal.timeout(25000) }).then((x) => x.json());
  if (!lista.ok) return rispondi({ ok: false, perche: "il foglio non risponde" }, 502);
  const aperti = (lista.lead as Lead[]).filter((l) => !["Vinto", "Perso"].includes(l.stato) && !(l.profilo || "").trim() && (l.azienda || dominio(l)));
  // prima chi ha una call fissata
  aperti.sort((a, b) => Number(b.stato.startsWith("Call")) - Number(a.stato.startsWith("Call")));
  const { data: fatti } = await db.from("desk_aziende").select("id, testo");
  const memoria = new Map((fatti ?? []).map((f: { id: string; testo: string }) => [f.id, f.testo]));
  const l = aperti[0];
  if (!l) return rispondi({ ok: true, fatto: 0 });
  let testo = memoria.get(l.id);
  if (!testo) {
    let ris: Ricerca;
    try { ris = await ricerca(l); } catch (e) { return rispondi({ ok: false, perche: String(e).slice(0, 200) }, 502); }
    testo = formatta(ris);
    await db.from("desk_aziende").upsert({ id: l.id, testo, dati: ris });
  }
  const s = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ azione: "aggiorna", id: l.id, campi: { profilo: testo } }), signal: AbortSignal.timeout(25000) }).then((x) => x.json()).catch(() => ({ ok: false }));
  return rispondi({ ok: !!s.ok, fatto: 1, restano: aperti.length - 1 });
});
