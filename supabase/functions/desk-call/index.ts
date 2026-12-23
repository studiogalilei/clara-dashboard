// IL CALENDARIO COMANDA (21/12/2026, Dre: strada A). Il Desk chiede qui le call del calendario di Dre e i
// codici PS dei prospect con la loro cartella. Si controlla che sia una persona di Studio Galilei con il suo account,
// poi si chiede allo script Google (scripts/apps-script/desk-call.gs), che gira come Dre e ricontrolla con Supabase chi chiede.
// Legge sempre; crea, sposta o annulla un evento solo con {azione: "imposta" | "sposta" | "annulla"}, cioe' quando Dre preme
// quel tasto nella scheda del lead (22 e 23/12). Da sola non lo fa mai.
//
// IN CLOUD: supabase functions deploy desk-call. Nessun segreto: l'indirizzo da solo risponde «no» (22/12).
import { createClient } from "jsr:@supabase/supabase-js@2";

const SCRIPT = "https://script.google.com/macros/s/AKfycbx5ufKecg9VyoNw7zgLucoIplw7KhHOEN3SxwQ-9fF-gVpgf6S59su5ZFfbdQSoNnTikw/exec";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
// 22/12: gli orari delle call restano in desk_calendario, cosi' le notifiche (desk-avvisi) e il widget sanno quando e'
// la call anche a Desk chiuso. Solo orari e mail degli invitati. Se non si salva, il Desk funziona lo stesso.
type Letta = { inizio: string; fine: string; ospiti?: { email: string }[] };
async function ricorda(call: Letta[]) {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await db.from("desk_calendario").upsert({
    id: 1, letto_il: new Date().toISOString(),
    call: call.map((c) => ({ inizio: c.inizio, fine: c.fine, ospiti: (c.ospiti ?? []).map((o) => o.email.toLowerCase()) })),
  });
  if (error) console.error("desk_calendario", error.message);
}
type Vista = { id: string; inizio: string };
type Corpo = { azione?: string; id?: string; inizio?: string; lead?: string; adesso?: string };
// 23/12: se l'ha spostata o annullata Dre dal Desk, desk-calendario al giro dopo non deve dirglielo come una novita'.
// Annullata: la data del foglio diventa «adesso», e su quell'ora non devono partire «Chiama» e «Com'e' andata?»
async function gliLHaFattoDre(c: Corpo) {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data } = await db.from("desk_calendario").select("viste").eq("id", 1).maybeSingle();
  const viste = (data?.viste ?? null) as Vista[] | null;
  if (viste) {
    const dopo = c.azione === "annulla" ? viste.filter((v) => v.id !== c.id) : viste.map((v) => v.id === c.id ? { ...v, inizio: c.inizio! } : v);
    await db.from("desk_calendario").update({ viste: dopo }).eq("id", 1);
  }
  if (c.azione === "annulla" && c.lead && c.adesso) {
    await db.from("desk_avvisi").upsert(["prima", "ora", "dopo"].map((t) => ({ chiave: `${c.lead}|${c.adesso}|${t}` })), { onConflict: "chiave", ignoreDuplicates: true });
  }
}
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: CORS });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email?.toLowerCase().endsWith("@studiogalilei.com")) return rispondi({ ok: false, perche: "solo il team" }, 403);

  const corpo = await req.json().catch(() => ({})) as Corpo;
  const chiedi = (dati: object) => fetch(SCRIPT, {
    method: "POST", headers: { "Content-Type": "text/plain" }, signal: AbortSignal.timeout(40000),
    body: JSON.stringify({ ...dati, token: (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""), apikey: Deno.env.get("SUPABASE_ANON_KEY") }),
  });
  if (["imposta", "sposta", "annulla"].includes(corpo?.azione ?? "")) {
    // una volta sola: un secondo tentativo potrebbe mandare due inviti al lead
    try {
      const r = await chiedi(corpo);
      const d = await r.json();
      if (d.ok && !d.resta && corpo.azione !== "imposta") await gliLHaFattoDre(corpo).catch((e) => console.error("viste", String(e)));
      return rispondi(d, d.ok ? 200 : 400);
    } catch (e) {
      return rispondi({ ok: false, perche: "Il calendario non ha risposto: guarda su Google Calendar com'è rimasta la call prima di riprovare. " + String(e) }, 502);
    }
  }

  for (let tentativo = 0; tentativo < 2; tentativo++) {
    try {
      const r = await chiedi({ azione: "leggi" });
      const d = await r.json();
      if (d.ok && Array.isArray(d.call)) await ricorda(d.call).catch((e) => console.error("desk_calendario", String(e)));
      return rispondi(d, d.ok ? 200 : 502);
    } catch (e) {
      if (tentativo === 1) return rispondi({ ok: false, perche: "Il calendario non risponde: " + String(e) }, 502);
    }
  }
  return rispondi({ ok: false }, 502);
});
