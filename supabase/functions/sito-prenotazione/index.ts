// CHI PRENOTA DAL SITO (23/12/2026). La pagina chiama qui quando Cal.com conferma la prenotazione, e poi a ogni risposta
// alle domande veloci: quello che ha gia' toccato resta anche se chiude a meta'. Pubblica (chi prenota non ha un account):
// percio' scrive solo in desk_prenotazioni, solo risposte dalla lista chiusa (regole.ts), non legge niente e non dice niente.
// Una riga si aggiorna solo con il suo id, che conosce solo la pagina che l'ha creata, e solo nelle due ore dopo.
//
// IN CLOUD: verify_jwt false.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { riga } from "./regole.ts";

const SITI = /^https:\/\/([a-z0-9-]+\.)*studiogalilei\.com$/;
const AL_GIORNO = 200;

Deno.serve(async (req) => {
  const origine = req.headers.get("Origin") ?? "";
  const buona = SITI.test(origine);
  const testate = { "Access-Control-Allow-Origin": buona ? origine : "https://www.studiogalilei.com", "Access-Control-Allow-Headers": "content-type", "Vary": "Origin", "Content-Type": "application/json" };
  const rispondi = (ok: boolean, status: number) => new Response(JSON.stringify({ ok }), { status, headers: testate });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: testate });
  if (req.method !== "POST" || !buona) return rispondi(false, 403);
  const corpo = await req.text();
  if (corpo.length > 4000) return rispondi(false, 413);
  let x: unknown;
  try { x = JSON.parse(corpo); } catch { return rispondi(false, 400); }
  const r = x && typeof x === "object" ? riga(x as Record<string, unknown>) : null;
  if (!r) return rispondi(false, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const adesso = Date.now();
  const { data: gia, error: e1 } = await db.from("desk_prenotazioni").select("email, creato, risposte").eq("id", r.id).maybeSingle();
  if (e1) { console.error(e1.message); return rispondi(false, 502); }
  if (gia) {
    if (gia.email !== r.email || adesso - new Date(gia.creato).getTime() > 2 * 3_600_000) return rispondi(false, 403);
    // le chiamate possono arrivare in disordine: una piu' vecchia (meno risposte) non cancella quelle gia' arrivate
    if (r.risposte.length < (gia.risposte as unknown[]).length) return rispondi(true, 200);
    const { error } = await db.from("desk_prenotazioni").update({ risposte: r.risposte, aggiornato: new Date().toISOString() }).eq("id", r.id);
    if (error) console.error(error.message);
    return rispondi(!error, error ? 502 : 200);
  }
  const { count } = await db.from("desk_prenotazioni").select("id", { count: "exact", head: true }).gt("creato", new Date(adesso - 86_400_000).toISOString());
  if ((count ?? 0) >= AL_GIORNO) { console.error("troppe prenotazioni in un giorno"); return rispondi(false, 429); }
  // due chiamate insieme sulla stessa riga nuova: la seconda aggiorna
  const { error } = await db.from("desk_prenotazioni").upsert(r);
  if (error) console.error(error.message);
  return rispondi(!error, error ? 502 : 200);
});
