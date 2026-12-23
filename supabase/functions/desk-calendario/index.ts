// IL CALENDARIO SI LEGGE DA SOLO (23/12/2026). Dre: «ogni prenotazione collegata al desk e al mio Google Calendar, tutto
// coerente». Prima il calendario si leggeva solo con il Desk aperto: chi prenotava dal link diretto non avvisava e non
// aveva promemoria. Ogni 5 minuti (pg_cron, schema_v142):
// 1. legge le call dal calendario di Dre (script desk-call.gs, azione «call») e le tiene in desk_calendario;
// 2. guarda cosa e' cambiato (regole.ts): prenotata, spostata, annullata;
// 3. mette il foglio d'accordo: aggiunge chi non c'e', «Da chiamare» diventa «Call conoscitiva», la data segue la call;
// 4. lascia la notifica in desk_novita: la manda desk-avvisi, che manda tutte le altre.
// Il calendario non lo scrive mai.
//
// CHI PUO' LEGGERE: lo script risponde solo a una persona del team. Qui non c'e' una persona, quindi si usa un biglietto:
// questa funzione ne scrive uno nel database e lo da' allo script, lo script chiede a questa funzione se e' buono. Vale una
// volta e per due minuti. Nessuna chiave da tenere nello script.
//
// IN CLOUD: verify_jwt false (la chiama pg_cron). Chi la chiama da fuori non riceve dati, e legge al massimo una volta ogni 3 minuti.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { confronta, type Evento, fotografa, type LeadCal, notaAnnullata, quandoCall, type Vista } from "./regole.ts";

const SCRIPT = "https://script.google.com/macros/s/AKfycbx5ufKecg9VyoNw7zgLucoIplw7KhHOEN3SxwQ-9fF-gVpgf6S59su5ZFfbdQSoNnTikw/exec";
const FOGLIO = Deno.env.get("TOURIS_SHEET_URL") ?? "";
const rispondi = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

async function foglio(corpo: object): Promise<LeadCal[]> {
  const r = await fetch(FOGLIO, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30000) });
  const d = await r.json();
  if (!d.ok) throw new Error("il foglio: " + (d.perche ?? "non risponde"));
  return d.lead as LeadCal[];
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const corpo = await req.json().catch(() => ({})) as { biglietto?: string };

  // lo script chiede: questo biglietto e' tuo? Si brucia leggendolo
  if (corpo.biglietto !== undefined) {
    if (!/^[0-9a-f-]{36}$/.test(String(corpo.biglietto))) return rispondi({ ok: false });
    const { data } = await db.from("desk_biglietti").delete().eq("id", corpo.biglietto).gt("creato", new Date(Date.now() - 120_000).toISOString()).select("id");
    return rispondi({ ok: data?.length === 1 });
  }

  // un giro alla volta, e non piu' spesso di ogni 3 minuti
  const adesso = new Date();
  const { data: mio } = await db.from("desk_calendario").update({ giro_il: adesso.toISOString() }).eq("id", 1)
    .lt("giro_il", new Date(adesso.getTime() - 180_000).toISOString()).select("viste");
  if (!mio?.length) return rispondi({ ok: true, fatto: false });

  try {
    // i biglietti mai usati (lo script non ha risposto) non restano in giro
    await db.from("desk_biglietti").delete().lt("creato", new Date(adesso.getTime() - 600_000).toISOString());
    const { data: b, error: eb } = await db.from("desk_biglietti").insert({}).select("id").single();
    if (eb) throw new Error("biglietto: " + eb.message);
    const r = await fetch(SCRIPT, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ azione: "call", biglietto: b.id }), signal: AbortSignal.timeout(60000) });
    const d = await r.json();
    if (!d.ok || !Array.isArray(d.call)) throw new Error("il calendario: " + (d.perche ?? "non risponde"));
    const eventi = d.call as Evento[];

    let lead = await foglio({ azione: "lista" });
    const viste = mio[0].viste as Vista[] | null;
    // la prima volta si mette solo d'accordo il foglio: niente notifiche per call che ci sono da giorni
    const passi = confronta(viste ?? [], eventi, lead, adesso).map((p) => !viste && p.tipo === "nuova" ? { ...p, zitta: true } : p);
    const annullate = passi.filter((p) => p.tipo === "annullata").length;
    const { data: pren } = await db.from("desk_prenotazioni").select("email, azienda, telefono, creato").order("creato", { ascending: false }).limit(200);
    const novita: { chiave: string; tipo: string; lead: string; nome: string; testo: string }[] = [];
    const rimandati = new Set<string>();

    if (annullate > 3) {
      // tante insieme non le annulla nessuno: si e' staccato un calendario. Si dice, e il foglio non si tocca
      novita.push({ chiave: `sparite|${adesso.toISOString().slice(0, 13)}`, tipo: "sparite", lead: "", nome: "", testo: `${annullate} call non sono più in calendario. Controlla Google Calendar.` });
    } else {
      for (const p of passi) {
        try {
          if (p.tipo === "nuova") {
            const e = (p.lead?.email ?? p.aggiungi?.email ?? "").trim().toLowerCase();
            let l = p.lead;
            if (p.aggiungi) {
              const sua = (pren ?? []).find((x) => x.email === e);
              // il «Nuovo lead, da chiamare» qui sarebbe falso: ha gia' la call
              await db.from("desk_avvisi").upsert({ chiave: `${e}|nuovo` }, { onConflict: "chiave", ignoreDuplicates: true });
              lead = await foglio({ azione: "nuovo", nome: p.aggiungi.nome, azienda: sua?.azienda ?? "", telefono: sua?.telefono ?? "", email: e, da_dove: "Altro", note: `Arrivato dal calendario: ${p.ev.titolo}` });
              l = lead.find((x) => (x.email ?? "").trim().toLowerCase() === e);
              if (!l) throw new Error("il foglio non l'ha preso");
              lead = await foglio({ azione: "aggiorna", id: l.id, campi: { stato: p.aggiungi.stato, chi: "Dre", data: p.ev.inizio } });
            } else if (p.stato && l) {
              lead = await foglio({ azione: "aggiorna", id: l.id, campi: { stato: p.stato, data: p.ev.inizio } });
            }
            if (!p.zitta) novita.push({ chiave: `${p.ev.id}|${p.ev.inizio}|prenotata`, tipo: "prenotata", lead: l?.id ?? "", nome: p.aggiungi?.nome ?? l?.nome ?? "", testo: `${quandoCall(p.ev.inizio)}.` });
          } else if (p.tipo === "spostata") {
            if (p.data && p.lead) lead = await foglio({ azione: "aggiorna", id: p.lead.id, campi: { data: p.data } });
            novita.push({ chiave: `${p.ev.id}|${p.ev.inizio}|spostata`, tipo: "spostata", lead: p.lead?.id ?? "", nome: p.nome, testo: `Ora è ${quandoCall(p.ev.inizio)}. Prima era ${quandoCall(p.da)}.` });
          } else {
            if (p.data && p.lead) {
              // la data diventa adesso: la notifica e' gia' «Call annullata», le altre su quest'ora sarebbero doppie
              const base = `${p.lead.id}|${p.data}`;
              await db.from("desk_avvisi").upsert(["prima", "ora", "dopo"].map((t) => ({ chiave: `${base}|${t}` })), { onConflict: "chiave", ignoreDuplicates: true });
              lead = await foglio({ azione: "aggiorna", id: p.lead.id, campi: { data: p.data, note: notaAnnullata(p.lead.note, p.vista.inizio) } });
            }
            novita.push({ chiave: `${p.vista.id}|${p.vista.inizio}|annullata`, tipo: "annullata", lead: p.lead?.id ?? "", nome: p.vista.nome, testo: `Era ${quandoCall(p.vista.inizio)}. Sentilo per fissarne un'altra.` });
          }
        } catch (e) {
          // non riuscito: al prossimo giro si riprova, come se non l'avessimo ancora visto
          console.error("passo", p.tipo, String(e));
          rimandati.add(p.tipo === "annullata" ? p.vista.id : p.ev.id);
        }
      }
    }
    if (novita.length) {
      const { error } = await db.from("desk_novita").upsert(novita, { onConflict: "chiave", ignoreDuplicates: true });
      if (error) throw new Error("novita: " + error.message);
    }
    const nuove = fotografa(eventi, lead).filter((v) => !rimandati.has(v.id));
    const tenute = (viste ?? []).filter((v) => rimandati.has(v.id));
    const { error } = await db.from("desk_calendario").update({
      letto_il: adesso.toISOString(), viste: [...nuove, ...tenute],
      call: eventi.map((c) => ({ inizio: c.inizio, fine: c.fine, ospiti: c.ospiti.map((o) => o.email.toLowerCase()) })),
    }).eq("id", 1);
    if (error) throw new Error("desk_calendario: " + error.message);
    return rispondi({ ok: true, fatto: true, call: eventi.length, novita: novita.length, rimandati: rimandati.size });
  } catch (e) {
    console.error("desk-calendario", String(e));
    return rispondi({ ok: false }, 502);
  }
});
