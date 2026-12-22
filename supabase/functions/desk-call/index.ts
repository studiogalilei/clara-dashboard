// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). Il Desk chiede qui le call del calendario di Dre e i
// codici PS dei prospect con la loro cartella. Si controlla che sia una persona di Studio Galilei con il suo account,
// poi si chiede allo script Google (scripts/apps-script/desk-call.gs), che gira come Dre. La chiave resta qui.
// Legge sempre; crea un evento solo con {azione: "imposta"}, cioe' quando Dre preme «Imposta call» nella scheda del lead
// (22/12). Non sposta e non cancella eventi.
//
// IN CLOUD: supabase functions deploy desk-call   segreto: DESK_CALL_URL (indirizzo dell'App web con ?k=chiave)
import { createClient } from "jsr:@supabase/supabase-js@2";

const SCRIPT = Deno.env.get("DESK_CALL_URL") ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email?.toLowerCase().endsWith("@studiogalilei.com")) return rispondi({ ok: false, perche: "solo il team" }, 403);
  if (!SCRIPT) return rispondi({ ok: false, perche: "Il calendario non è ancora collegato al Desk." }, 503);

  const corpo = await req.json().catch(() => ({})) as { azione?: string };
  if (corpo?.azione === "imposta") {
    // una volta sola: un secondo tentativo potrebbe mandare due inviti al lead
    try {
      const r = await fetch(SCRIPT, { method: "POST", body: JSON.stringify(corpo), headers: { "Content-Type": "text/plain" }, signal: AbortSignal.timeout(40000) });
      const d = await r.json();
      return rispondi(d, d.ok ? 200 : 400);
    } catch (e) {
      return rispondi({ ok: false, perche: "Il calendario non ha risposto: controlla su Google Calendar se l'invito è partito prima di riprovare. " + String(e) }, 502);
    }
  }

  for (let tentativo = 0; tentativo < 2; tentativo++) {
    try {
      const r = await fetch(SCRIPT, { signal: AbortSignal.timeout(40000) });
      const d = await r.json();
      return rispondi(d, d.ok ? 200 : 502);
    } catch (e) {
      if (tentativo === 1) return rispondi({ ok: false, perche: "Il calendario non risponde: " + String(e) }, 502);
    }
  }
  return rispondi({ ok: false }, 502);
});
