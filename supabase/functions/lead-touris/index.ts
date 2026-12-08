// I LEAD DELLA LANDING TOURIS NEL DESK (8/12/2026).
//
// Il foglio Google «Lead Touris» resta la fonte: lo usano Carlo e Giacomo, e domani Meta per lo stato dei lead.
// Il Desk (zona Lead) legge e scrive passando di qui: si controlla che sia una persona di Studio Galilei con il
// suo account, poi la richiesta va allo script del foglio con la chiave, che non esce mai da qui.
// Azioni: lista, aggiorna { id, campi: { stato, data, chi, note, perso } }, nuovo { nome, azienda, telefono, email, da_dove, note }.
//
// IN CLOUD: supabase functions deploy lead-touris   segreto: TOURIS_SHEET_URL (indirizzo dello script con ?k=chiave)
import { createClient } from "jsr:@supabase/supabase-js@2";

const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const AZIONI = new Set(["lista", "aggiorna", "nuovo"]);
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email?.toLowerCase().endsWith("@studiogalilei.com")) return rispondi({ ok: false, perche: "solo il team" }, 403);
  if (!FOGLIO) return rispondi({ ok: false, perche: "manca TOURIS_SHEET_URL" }, 500);

  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return rispondi({ ok: false, perche: "richiesta non valida" }, 400); }
  if (!AZIONI.has(String(corpo.azione))) return rispondi({ ok: false, perche: "azione sconosciuta" }, 400);

  // lo script di Google risponde dopo un rinvio: fetch lo segue da solo
  for (let tentativo = 0; tentativo < 2; tentativo++) {
    try {
      const r = await fetch(FOGLIO, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(25000),
      });
      const d = await r.json();
      return rispondi(d, d.ok ? 200 : 422);
    } catch (e) {
      if (tentativo === 1 || corpo.azione !== "lista") return rispondi({ ok: false, perche: "il foglio non risponde: " + String(e) }, 502);
    }
  }
  return rispondi({ ok: false }, 502);
});
