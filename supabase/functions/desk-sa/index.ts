// IL SALES ASSISTANT: bussa alla routine appena Dre scrive (10/12/2026).
//
// Dre scrive nella zona S.A. del Desk, la riga entra in desk_sa, l'app chiama qui. Si controlla che sia il ceo e si fa
// partire subito la routine di Claude Code «Desk: Sales Assistant» (abbonamento di Dre). Senza il token della routine
// il messaggio aspetta il giro orario.
//
// IN CLOUD: deploy desk-sa (con il controllo del JWT)
//   segreti: SA_ROUTINE_ID (trig_01UF1XsyR5SZxi9fasBkRnVd), SA_ROUTINE_TOKEN (il token API della routine, da
//   claude.ai/code/routines: lo genera e lo incolla Dre, una volta sola)
import { createClient } from "jsr:@supabase/supabase-js@2";

const ROUTINE = Deno.env.get("SA_ROUTINE_ID") ?? "trig_01UF1XsyR5SZxi9fasBkRnVd";
const TOKEN = (Deno.env.get("SA_ROUTINE_TOKEN") ?? "").trim();
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const rispondi = (o: unknown, status = 200) => {
  console.log("desk-sa", JSON.stringify(o));
  return new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: ceo } = await sb.rpc("sono_ceo");
  if (ceo !== true) return rispondi({ ok: false, perche: "solo il ceo" }, 403);
  if (!TOKEN) return rispondi({ ok: true, subito: false, perche: "manca il token: giro orario" });
  const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${ROUTINE}/fire`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${TOKEN}`,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "experimental-cc-routine-2026-04-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: "C'e' un messaggio nuovo nella zona S.A. del Desk." }),
  });
  // la risposta di Anthropic dice perche' non e' partita (token sbagliato, routine diversa); il token non c'e' mai
  const dettaglio = r.ok ? "" : (await r.text()).slice(0, 300);
  return rispondi({ ok: r.ok, subito: r.ok, stato: r.status, token_lungo: TOKEN.length, dettaglio });
});
