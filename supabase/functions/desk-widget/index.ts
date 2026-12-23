// IL WIDGET DEL BLOCCO SCHERMO (9/12/2026, Dre: «il Sales Desk a sinistra, Calendar a destra»).
// Un'app aperta dal sito non puo' mettere widget sul blocco schermo: lo fa Scriptable sull'iPhone, che ogni tanto
// chiama questa funzione con la chiave della persona (tabella desk_widget) e riceve le cose da fare di oggi.
// Stessa regola del Desk: Oggi = tutto quello che ha la data entro stasera, anche se e' rimasto indietro.
// IN CLOUD: deploy con verify_jwt false (la chiave e' il parametro t).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { azienda, type CallCal, chiamalo, type LeadFoglio, PROMEMORIA, separa } from "./avvisi.ts";

const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const CHIUSI = new Set(["Vinto", "Perso"]);
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const giorno = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
const ora = (d: Date) => d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
const dataBreve = (d: Date) => d.toLocaleDateString("it-IT", { day: "numeric", month: "numeric", timeZone: "Europe/Rome" });

// cosa c'e' da fare, detto come lo direbbe Dre
export function cosa(stato: string, nome: string): string {
  switch (stato) {
    case "Non risponde": return `Richiama ${nome}`;
    case "Follow-up": return `Ricontatta ${nome}`;
    case "Call conoscitiva": return `Call con ${nome}`;
    case "Call offerta": return `Call offerta con ${nome}`;
    case "Offerte da preparare": return `Offerte per ${nome}`;
    default: return `Chiama ${nome}`;
  }
}

Deno.serve(async (req) => {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!t) return rispondi({ ok: false }, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: chiave } = await db.from("desk_widget").select("chi").eq("token", t).maybeSingle();
  if (!chiave) return rispondi({ ok: false }, 401);

  const r = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ azione: "lista" }), signal: AbortSignal.timeout(25000) });
  const d = await r.json();
  if (!d.ok) return rispondi({ ok: false, perche: "il foglio non risponde" }, 502);

  const adesso = new Date();
  const oggi = giorno(adesso);
  const { data: cal } = await db.from("desk_calendario").select("call").eq("id", 1).maybeSingle();
  const miei = separa(d.lead as LeadFoglio[], (cal?.call ?? []) as CallCal[], adesso)
    // 23/12, come nella lista del Desk: ogni lead una volta sola, chi ha la call non ha anche il promemoria
    .filter((l) => l.data && l.stato !== PROMEMORIA && !CHIUSI.has(l.stato) && ((l.chi || "").trim() || "Dre") === chiave.chi)
    .map((l) => ({ l, quando: new Date(l.data as string) }))
    .filter((x) => !isNaN(x.quando.getTime()))
    .sort((a, b) => a.quando.getTime() - b.quando.getTime());
  const eCall = (x: { l: LeadFoglio }) => x.l.stato.startsWith("Call ");
  // mezz'ora dopo la fine la call e' da aggiornare, come nel Desk
  const finita = (x: { l: LeadFoglio; quando: Date }) => (x.l.fine ? new Date(x.l.fine).getTime() : x.quando.getTime() + 3_600_000) + 30 * 60_000 <= adesso.getTime();
  const voce = (x: { l: LeadFoglio; quando: Date }) => ({
    ora: giorno(x.quando) === oggi ? ora(x.quando) : dataBreve(x.quando),
    cosa: eCall(x) && finita(x) ? `Com'è andata con ${chiamalo(x.l)}?` : cosa(x.l.stato, chiamalo(x.l)),
    azienda: azienda(x.l),
    indietro: giorno(x.quando) < oggi || x.quando.getTime() < adesso.getTime() - 30 * 60000,
  });
  // e lo stesso ordine: le call di oggi, i nuovi da chiamare, i follow-up
  const blocco = (x: { l: LeadFoglio; quando: Date }) => eCall(x) && !finita(x) ? 0 : x.l.stato === "Da chiamare" ? 1 : 2;
  const diOggi = miei.filter((x) => giorno(x.quando) <= oggi).sort((a, b) => blocco(a) - blocco(b)).map(voce);
  const poi = miei.find((x) => giorno(x.quando) > oggi);
  return rispondi({ ok: true, chi: chiave.chi, oggi: diOggi, poi: poi ? { ...voce(poi), ora: ora(poi.quando), giorno: poi.quando.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "numeric", timeZone: "Europe/Rome" }) } : null });
});
