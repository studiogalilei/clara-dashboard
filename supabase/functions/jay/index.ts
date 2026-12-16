// LA PORTA DI JAY (16/12/2026). Dre: «voglio gestire tutto da Muse, e LinkedIn diventa la zona in cui monitoro le cose
// che ha preparato lui, le conversazioni, il lavoro che sta facendo». Jay (l'agente su Muse) entra solo da qui, con la
// sua chiave nell'intestazione «x-chiave». La chiave la crea e la toglie Dre dal Desk; qui se ne confronta l'impronta.
// Jay mette i post in calendario, riporta conversazioni e diario. A pubblicare resta linkedin-pubblica: se Dre preme
// Pausa, questa porta rifiuta tutto tranne «stato», e il database non lascia uscire i post di Jay (schema v136).
// Ogni chiamata finisce nel registro (jay_registro), scritto da qui e non da Jay.
// IN CLOUD: supabase functions deploy jay --no-verify-jwt
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const FASI = ["connessione", "dm", "risposta", "obiezione", "call", "cliente", "perso"];
const TIPI = ["fatto", "imparato", "taglio", "raddoppio", "avviso"];
const FORMATI: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "application/pdf": "pdf" };
const MAX_FILE = 10 * 1024 * 1024;
const MAX_ORA = 300;

const risposta = (corpo: unknown, status = 200) => Response.json(corpo, { status });
const testo = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");

async function impronta(k: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function uguali(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function registra(azione: string, esito: string, dettaglio: Record<string, unknown> = {}) {
  await db.from("jay_registro").insert({ azione, esito, dettaglio });
}

const REGOLE = [
  "Un post al giorno sul profilo di Dre. Il giorno con un post di Dre o gia' uscito non si tocca; un post automatico non ancora uscito lascia il posto.",
  "L'ora deve essere almeno fra 10 minuti. Senza «quando» il post resta bozza e non esce.",
  "Testo massimo 3000 caratteri. Immagine: png, jpg, webp, gif o pdf (carosello), massimo 10 MB, da un indirizzo https.",
  "Per spostare un post: scartalo e rimettilo con l'ora nuova.",
  "Se «in_pausa» e' vero, fermati: niente post, commenti, connessioni o messaggi finche' Dre non riparte.",
];

async function calendario(autore: string | null) {
  if (!autore) return [];
  const da = new Date(Date.now() - 14 * 86400000).toISOString();
  const { data } = await db.from("linkedin_post").select("id,origine,stato,uscita_il,pubblicato_il,testo,versioni,scelta,perche,errore,linkedin_urn")
    .eq("autore", autore).not("stato", "eq", "scartato").or(`uscita_il.gte.${da},stato.eq.bozza`).order("uscita_il", { ascending: true, nullsFirst: false }).limit(60);
  return (data ?? []).map((p) => ({
    id: p.id, origine: p.origine, stato: p.stato, uscita_il: p.uscita_il, pubblicato_il: p.pubblicato_il, linkedin_urn: p.linkedin_urn,
    estratto: String(p.testo ?? (p.versioni ?? [])[p.scelta ?? 0]?.testo ?? "").slice(0, 160), perche: p.perche, errore: p.errore,
  }));
}

async function caricaImmagine(url: string): Promise<{ percorso?: string; errore?: string }> {
  let u: URL;
  try { u = new URL(url); } catch { return { errore: "immagine_url non e' un indirizzo valido" }; }
  if (u.protocol !== "https:") return { errore: "immagine_url deve essere https" };
  const r = await fetch(u, { redirect: "follow" });
  if (!r.ok) return { errore: `non riesco a scaricare l'immagine (${r.status})` };
  const tipo = (r.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const est = FORMATI[tipo];
  if (!est) return { errore: `formato non accettato: ${tipo || "sconosciuto"}` };
  const dati = new Uint8Array(await r.arrayBuffer());
  if (dati.byteLength > MAX_FILE) return { errore: "immagine oltre 10 MB" };
  const percorso = `jay/${crypto.randomUUID()}.${est}`;
  const { error } = await db.storage.from("linkedin").upload(percorso, dati, { contentType: tipo });
  if (error) return { errore: `immagine non salvata: ${error.message}` };
  return { percorso };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return risposta({ ok: false, perche: "usa POST con un corpo JSON" }, 405);
  const chiave = req.headers.get("x-chiave") ?? "";
  const { data: s } = await db.from("jay_stato").select("autore,chiave_impronta,in_pausa").eq("id", 1).single();
  if (!chiave || !s?.chiave_impronta || !uguali(await impronta(chiave), s.chiave_impronta)) {
    await registra("accesso", "chiave rifiutata");
    return risposta({ ok: false, perche: "chiave non valida o revocata" }, 401);
  }
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return risposta({ ok: false, perche: "il corpo non e' JSON" }, 400); }
  const azione = testo(corpo.azione, 30);
  await db.from("jay_stato").update({ ultimo_contatto: new Date().toISOString() }).eq("id", 1);

  const { count } = await db.from("jay_registro").select("id", { count: "exact", head: true }).gte("creato_il", new Date(Date.now() - 3600000).toISOString());
  if ((count ?? 0) > MAX_ORA) { await registra(azione || "?", "troppe chiamate"); return risposta({ ok: false, perche: `oltre ${MAX_ORA} chiamate in un'ora, rallenta` }, 429); }

  if (azione === "stato") {
    const { data: coll } = s.autore ? await db.from("linkedin_collegamento").select("scade_il").eq("utente", s.autore).maybeSingle() : { data: null };
    await registra("stato", "ok");
    return risposta({
      ok: true, in_pausa: s.in_pausa, profilo_collegato_fino_al: coll?.scade_il ?? null,
      calendario: await calendario(s.autore), regole: REGOLE,
      azioni: ["stato", "post", "modifica", "conversazione", "diario"],
    });
  }

  if (s.in_pausa) { await registra(azione || "?", "rifiutato: in pausa"); return risposta({ ok: false, in_pausa: true, perche: "Dre ha messo in pausa: fermati finche' «stato» non dice in_pausa=false" }, 423); }

  if (azione === "post") {
    const t = testo(corpo.testo, 3000);
    const perche = testo(corpo.perche, 1000) || null;
    const quando = corpo.quando ? new Date(String(corpo.quando)) : null;
    if (quando && isNaN(quando.getTime())) return risposta({ ok: false, perche: "«quando» non e' una data ISO" }, 400);
    let foto: string | null = null;
    if (corpo.immagine_url) {
      const im = await caricaImmagine(String(corpo.immagine_url));
      if (im.errore) { await registra("post", "immagine rifiutata", { errore: im.errore }); return risposta({ ok: false, perche: im.errore }, 400); }
      foto = im.percorso!;
    }
    const { data: esito, error } = await db.rpc("jay_post", { testo: t, quando: quando?.toISOString() ?? null, perche, foto });
    if (error || !esito?.ok) {
      if (foto) await db.storage.from("linkedin").remove([foto]);
      const perche2 = error?.message ?? esito?.perche ?? "non riuscito";
      await registra("post", "rifiutato", { perche: perche2 });
      return risposta({ ok: false, perche: perche2, occupato: esito?.occupato }, 409);
    }
    const titolo = testo(corpo.titolo_documento, 100);
    if (foto?.endsWith(".pdf") && titolo) await db.from("linkedin_post").update({ versioni: [{ testo: t, documento: titolo }], scelta: 0 }).eq("id", esito.id);
    await registra("post", "ok", { id: esito.id, stato: esito.stato, quando: quando?.toISOString() ?? null, immagine: Boolean(foto) });
    return risposta(esito);
  }

  if (azione === "modifica") {
    const id = testo(corpo.id, 40);
    const { data: p } = await db.from("linkedin_post").select("id,origine,stato").eq("id", id).maybeSingle();
    if (!p || p.origine !== "jay") return risposta({ ok: false, perche: "post non trovato o non e' di Jay" }, 404);
    if (!["bozza", "programmato"].includes(p.stato)) return risposta({ ok: false, perche: `il post e' ${p.stato}, non si modifica` }, 409);
    const cambi: Record<string, unknown> = {};
    if (corpo.scarta === true) cambi.stato = "scartato";
    if (typeof corpo.testo === "string" && corpo.testo.trim()) cambi.testo = testo(corpo.testo, 3000);
    if (typeof corpo.perche === "string") cambi.perche = testo(corpo.perche, 1000);
    if (!Object.keys(cambi).length) return risposta({ ok: false, perche: "niente da cambiare: testo, perche o scarta" }, 400);
    const { error } = await db.from("linkedin_post").update(cambi).eq("id", id).in("stato", ["bozza", "programmato"]);
    await registra("modifica", error ? "errore" : "ok", { id, campi: Object.keys(cambi) });
    return error ? risposta({ ok: false, perche: error.message }, 500) : risposta({ ok: true, id });
  }

  if (azione === "conversazione") {
    const chiaveConv = testo(corpo.chiave, 200);
    if (!chiaveConv) return risposta({ ok: false, perche: "serve «chiave»: un identificativo stabile della persona (es. il link del profilo)" }, 400);
    const fase = testo(corpo.fase, 20) || "connessione";
    if (!FASI.includes(fase)) return risposta({ ok: false, perche: `fase non valida, usa: ${FASI.join(", ")}` }, 400);
    const riga = {
      chiave: chiaveConv, fase, aggiornato_il: new Date().toISOString(),
      persona: testo(corpo.persona, 200), azienda: testo(corpo.azienda, 200), link: testo(corpo.link, 500) || null,
      ultimo_messaggio: testo(corpo.ultimo_messaggio, 2000), prossimo_passo: testo(corpo.prossimo_passo, 500),
    };
    const { error } = await db.from("jay_conversazioni").upsert(riga, { onConflict: "chiave" });
    await registra("conversazione", error ? "errore" : "ok", { fase });
    return error ? risposta({ ok: false, perche: error.message }, 500) : risposta({ ok: true });
  }

  if (azione === "diario") {
    const tipo = testo(corpo.tipo, 20) || "fatto";
    const t = testo(corpo.testo, 2000);
    if (!TIPI.includes(tipo)) return risposta({ ok: false, perche: `tipo non valido, usa: ${TIPI.join(", ")}` }, 400);
    if (!t) return risposta({ ok: false, perche: "serve «testo»" }, 400);
    const { error } = await db.from("jay_diario").insert({ tipo, testo: t, link: testo(corpo.link, 500) || null });
    await registra("diario", error ? "errore" : "ok", { tipo });
    return error ? risposta({ ok: false, perche: error.message }, 500) : risposta({ ok: true });
  }

  await registra(azione || "?", "azione sconosciuta");
  return risposta({ ok: false, perche: "azione sconosciuta: stato, post, modifica, conversazione, diario" }, 400);
});
