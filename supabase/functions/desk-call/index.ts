// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). Il Desk chiede qui le call del calendario di Dre e i
// codici PS dei prospect con la loro cartella. Si controlla che sia una persona di Studio Galilei con il suo account,
// poi si chiede allo script Google (scripts/apps-script/desk-call.gs), che gira come Dre e ricontrolla con Supabase chi chiede.
// Legge sempre; crea un evento solo con {azione: "imposta"}, cioe' quando Dre preme «Imposta call» nella scheda del lead
// (22/12). Non sposta e non cancella eventi.
//
// IN CLOUD: supabase functions deploy desk-call. Nessun segreto: l'indirizzo da solo risponde «no» (22/12).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SCRIPT = "https://script.google.com/macros/s/AKfycbx5ufKecg9VyoNw7zgLucoIplw7KhHOEN3SxwQ-9fF-gVpgf6S59su5ZFfbdQSoNnTikw/exec";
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

  const corpo = await req.json().catch(() => ({})) as { azione?: string };
  const chiedi = (dati: object) => fetch(SCRIPT, {
    method: "POST", headers: { "Content-Type": "text/plain" }, signal: AbortSignal.timeout(40000),
    body: JSON.stringify({ ...dati, token: (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""), apikey: Deno.env.get("SUPABASE_ANON_KEY") }),
  });
  if (corpo?.azione === "imposta") {
    // una volta sola: un secondo tentativo potrebbe mandare due inviti al lead
    try {
      const r = await chiedi(corpo);
      const d = await r.json();
      return rispondi(d, d.ok ? 200 : 400);
    } catch (e) {
      return rispondi({ ok: false, perche: "Il calendario non ha risposto: controlla su Google Calendar se l'invito è partito prima di riprovare. " + String(e) }, 502);
    }
  }

  for (let tentativo = 0; tentativo < 2; tentativo++) {
    try {
      const r = await chiedi({ azione: "leggi" });
      const d = await r.json();
      return rispondi(d, d.ok ? 200 : 502);
    } catch (e) {
      if (tentativo === 1) return rispondi({ ok: false, perche: "Il calendario non risponde: " + String(e) }, 502);
    }
  }
  return rispondi({ ok: false }, 502);
});
