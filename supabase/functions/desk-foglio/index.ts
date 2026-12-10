// IL FOGLIO DEI LEAD TOURIS PER LE ROUTINE (10/12/2026). Il Sales Assistant (routine di Claude, sa_desk.py) legge e
// aggiorna il foglio passando di qui: entra solo chi ha la chiave di servizio di Supabase, l'indirizzo dello script del
// foglio (con la sua chiave) resta nei segreti. Azioni: lista, aggiorna.
//
// IN CLOUD: deploy desk-foglio senza JWT (il controllo e' qui); segreto gia' presente: TOURIS_SHEET_URL.
const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const SERVIZIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (!SERVIZIO || req.headers.get("Authorization") !== `Bearer ${SERVIZIO}`) return rispondi({ ok: false, perche: "non autorizzato" }, 401);
  const corpo = await req.json().catch(() => ({})) as { azione?: string };
  if (!["lista", "aggiorna"].includes(String(corpo.azione))) return rispondi({ ok: false, perche: "azione sconosciuta" }, 400);
  const r = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(50000) });
  return new Response(await r.text(), { status: r.ok ? 200 : 502, headers: { "Content-Type": "application/json" } });
});
