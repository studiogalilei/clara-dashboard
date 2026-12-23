// LE NOTIFICHE DEL DESK (9/12/2026). Dre: «calendar e' solo per i meeting»; le cose da fare avvisano dal Desk.
// Ogni 5 minuti il database sveglia questa funzione (pg_cron, schema_v131): legge i lead dal foglio, trova gli avvisi
// dovuti (avvisi.ts) e li manda come notifiche web ai telefoni di chi segue il lead (tabella desk_persone: chi -> email;
// desk_push: i telefoni che hanno detto si'). desk_avvisi ricorda cosa e' gia' partito, cosi' niente arriva due volte.
//
// IN CLOUD: supabase functions deploy desk-avvisi --no-verify-jwt
// segreti: TOURIS_SHEET_URL (gia' c'e'); le chiavi VAPID stanno nella tabella desk_segreti (solo il servizio la legge)
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { type Avviso, avvisiDovuti, avvisoNovita, type CallCal, COLORE, type LeadFoglio, type Novita, separa } from "./avvisi.ts";
import { avvisiGiornata, daFare, giornoRoma } from "./giornata.ts";

const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: CORS });

type Telefono = { endpoint: string; p256dh: string; auth: string };
// manda a un telefono; se il telefono non c'e' piu' (permesso tolto, app tolta) lo si dimentica
// deno-lint-ignore no-explicit-any
async function manda(db: any, t: Telefono, corpo: { titolo: string; testo: string; tag: string; url?: string }): Promise<boolean> {
  try {
    await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, JSON.stringify(corpo), { TTL: 1800 });
    return true;
  } catch (e) {
    const stato = (e as { statusCode?: number }).statusCode;
    if (stato === 404 || stato === 410) await db.from("desk_push").delete().eq("endpoint", t.endpoint);
    else console.error("push", stato, String(e));
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: segreti } = await db.from("desk_segreti").select("nome, valore");
  const s = Object.fromEntries((segreti ?? []).map((x) => [x.nome, x.valore]));
  if (!s.vapid_pubblica || !s.vapid_privata) return rispondi({ ok: false, perche: "mancano le chiavi VAPID" }, 500);
  webpush.setVapidDetails("mailto:info@studiogalilei.com", s.vapid_pubblica, s.vapid_privata);

  // la prova: appena una persona attiva le notifiche dal Desk le arriva subito una notifica vera
  const corpo = await req.json().catch(() => ({})) as { prova?: boolean };
  if (corpo.prova) {
    const utente = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await utente.auth.getUser();
    if (!user?.email?.toLowerCase().endsWith("@studiogalilei.com")) return rispondi({ ok: false, perche: "solo il team" }, 403);
    const { data: telefoni } = await db.from("desk_push").select("endpoint, p256dh, auth").eq("user_id", user.id);
    let mandati = 0;
    for (const t of telefoni ?? []) if (await manda(db, t, { titolo: "Le notifiche del Desk funzionano", testo: "Ti avviso prima delle chiamate e ti chiedo com'è andata dopo.", tag: "prova" })) mandati++;
    return rispondi({ ok: mandati > 0, mandati });
  }

  if (!FOGLIO) return rispondi({ ok: false, perche: "manca TOURIS_SHEET_URL" }, 500);

  const r = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ azione: "lista" }), signal: AbortSignal.timeout(25000) });
  const d = await r.json();
  if (!d.ok) return rispondi({ ok: false, perche: "il foglio non risponde" }, 502);

  // l'ora vera delle call (se la lettura fallisce si va avanti col foglio)
  const { data: cal, error: senzaCal } = await db.from("desk_calendario").select("call, letto_il").eq("id", 1).maybeSingle();
  if (senzaCal) console.error("desk_calendario", senzaCal.message);
  const adesso = new Date();
  const tuttiDovuti = avvisiDovuti(separa(d.lead as LeadFoglio[], (cal?.call ?? []) as CallCal[], adesso), adesso);
  // un messaggio della Chat gia' segnato come mandato non ha bisogno della notifica
  const chat = tuttiDovuti.map((a) => a.chat).filter(Boolean) as string[];
  const { data: giaMandati } = chat.length ? await db.from("desk_chat").select("chiave").in("chiave", chat) : { data: [] };
  const fatti = new Set((giaMandati ?? []).map((r: { chiave: string }) => r.chiave));
  const dovuti: Avviso[] = tuttiDovuti.filter((a) => !a.chat || !fatti.has(a.chat));
  // 23/12: le call prenotate, spostate o annullate, viste da desk-calendario (oltre le 12 ore non sono piu' novita')
  const { data: novita } = await db.from("desk_novita").select("chiave, tipo, lead, nome, testo").is("mandata_il", null).gt("creato", new Date(adesso.getTime() - 12 * 3_600_000).toISOString());
  const daSegnare = new Map((novita ?? []).map((n: Novita) => [`cal|${n.chiave}`, n.chiave]));
  dovuti.push(...(novita ?? []).map((n: Novita) => avvisoNovita(n, d.lead as LeadFoglio[])));
  // una cosa ferma deve avvisare: se il calendario non si legge da un'ora, una notifica al giorno
  if (cal?.letto_il && adesso.getTime() - new Date(cal.letto_il).getTime() > 3_600_000) {
    dovuti.push({ chiave: `cal-fermo|${adesso.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" })}`, chi: "Dre", titolo: `${COLORE.cambiata} Il calendario non si legge`, testo: "Da un'ora il Desk non vede le nuove prenotazioni. Guarda Google Calendar e avvisa Achille.", url: "/desk#/d/lead" });
  }
  // 23/12: la giornata. Si segna chi e' da fare man mano che si vede, cosi' la sera (e il Desk) sanno quanti sono fatti
  const chiamate = (cal?.call ?? []) as CallCal[];
  const oggi = giornoRoma(adesso);
  const { data: g, error: eg } = await db.from("desk_giornata").select("visti").eq("giorno", oggi).maybeSingle();
  if (eg) console.error("desk_giornata", eg.message);
  else {
    const prima = (g?.visti ?? []) as string[];
    const visti = [...new Set([...prima, ...daFare(d.lead as LeadFoglio[], chiamate, adesso).map((l) => l.id)])];
    if (!g || visti.length > prima.length) await db.from("desk_giornata").upsert({ giorno: oggi, visti });
    dovuti.push(...avvisiGiornata(d.lead as LeadFoglio[], chiamate, visti, adesso));
  }
  let mandati = 0;
  for (const a of dovuti) {
    // a chi va: chi e' segnato in desk_persone riceve i suoi lead; i lead di Dre vanno a tutti gli altri telefoni
    const { data: persone } = await db.from("desk_persone").select("email, chi");
    const loro = (persone ?? []).filter((p) => p.chi === a.chi).map((p) => p.email);
    const altri = (persone ?? []).filter((p) => p.chi !== a.chi).map((p) => p.email);
    if (a.chi !== "Dre" && !loro.length) continue;
    let q = db.from("desk_push").select("endpoint, p256dh, auth, email");
    if (a.chi !== "Dre") q = q.in("email", loro);
    const { data: tutti } = await q;
    const telefoni = a.chi === "Dre" ? (tutti ?? []).filter((t) => loro.includes(t.email) || !altri.includes(t.email)) : (tutti ?? []);
    // nessun telefono attivo: l'avviso resta da mandare (il video arriva appena le notifiche si attivano)
    if (!telefoni.length) continue;
    // prima si segna, poi si manda: se due giri si sovrappongono, solo uno vince la riga
    const { data: nuova } = await db.from("desk_avvisi").upsert({ chiave: a.chiave }, { onConflict: "chiave", ignoreDuplicates: true }).select("chiave");
    if (!nuova?.length) continue;
    if (daSegnare.has(a.chiave)) await db.from("desk_novita").update({ mandata_il: new Date().toISOString() }).eq("chiave", daSegnare.get(a.chiave)!);
    for (const t of telefoni) if (await manda(db, t, { titolo: a.titolo, testo: a.testo, tag: a.chiave, url: a.url })) mandati++;
  }
  // la memoria degli avvisi oltre i 120 giorni non serve (il video si ricorda finche' la call e' lontana)
  await db.from("desk_avvisi").delete().lt("inviato_il", new Date(Date.now() - 120 * 86_400_000).toISOString());
  return rispondi({ ok: true, dovuti: dovuti.length, mandati });
});
