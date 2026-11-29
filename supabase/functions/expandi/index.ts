// IL RICEVITORE DI EXPANDI (29/11/2026).
//
// Expandi manda qui i suoi webhook: le liste spinte a mano (per il filtro), «richiesta accettata», «ha risposto».
// Tutto si salva com'e' in expandi_eventi; poi, se si riconosce la persona, si aggiorna linkedin_lead.
// Expandi non manda intestazioni nostre: la chiave sta nell'indirizzo (?k=...).
//
// IN CLOUD: supabase functions deploy expandi --no-verify-jwt   (segreto: EXPANDI_RICEVI_CHIAVE)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CHIAVE = Deno.env.get("EXPANDI_RICEVI_CHIAVE") ?? "";
const SERVIZIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, SERVIZIO);
const EXP_KEY = Deno.env.get("EXPANDI_KEY") ?? "";
const EXP_SECRET = Deno.env.get("EXPANDI_SECRET") ?? "";
const CAMPAGNA = Deno.env.get("EXPANDI_CAMPAGNA") ?? "";   // la campagna accesa dei tour operator locali
const API = "https://api.liaufa.com/api/v1/open-api";
const auth = `key=${EXP_KEY}&secret=${EXP_SECRET}`;

// la routine chiama con la chiave di servizio del progetto (nuova o vecchia): vale solo se apre l'elenco utenti
async function chiaveDiServizio(t: string) {
  if (t === SERVIZIO) return true;
  try {
    const prova = createClient(Deno.env.get("SUPABASE_URL")!, t, { auth: { persistSession: false } });
    const { error } = await prova.auth.admin.listUsers({ page: 1, perPage: 1 });
    return !error;
  } catch { return false; }
}

function slugDi(s: string) {
  const base = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
  return `${base || "azienda"}-${crypto.randomUUID().slice(0, 4)}`;
}

// IL GIUDIZIO (chiamato dalla routine con la chiave di servizio). «si»: Expandi riceve nome, azienda e il link del
// documento (rimandare una persona gia' in campagna aggiorna i suoi segnaposto). «no»: la persona si ferma in campagna
// prima di qualunque richiesta o messaggio.
async function giudica(b: Record<string, any>) {
  const { data: l } = await db.from("linkedin_lead").select("*").eq("id", b.id).maybeSingle();
  if (!l) return { errore: "persona non trovata" };
  const ora = new Date().toISOString();
  if (b.esito === "si") {
    const azienda = String(b.azienda || l.azienda || "").slice(0, 80);
    const slug = l.slug || slugDi(azienda);
    const r = await fetch(`${API}/campaign-instance/${CAMPAGNA}/assign/?${auth}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile_link: l.profilo, first_name: (l.nome || "").trim(), company_name: azienda, link_documento: `https://studiogalilei.com/d/${slug}` }),
    });
    const t = await r.text();
    if (!r.ok) return { errore: `Expandi: ${r.status} ${t.slice(0, 200)}` };
    await db.from("linkedin_lead").update({ stato: "in_campagna", slug, azienda, voto: b.voto ?? null, motivo: b.motivo ?? null, settore: b.settore ?? "tour operator locale", aggiornato_il: ora }).eq("id", l.id);
    return { ok: true, slug, expandi: t.slice(0, 120) };
  }
  let fermato = "non era in campagna";
  if (l.contatto_expandi) {
    const r = await fetch(`${API}/campaign-contact/${l.contatto_expandi}/pause/?${auth}`);
    fermato = r.ok ? "fermato in campagna" : `pausa non riuscita: ${r.status} ${(await r.text()).slice(0, 120)}`;
    if (!r.ok) {
      await db.from("linkedin_lead").update({ stato: "errore", motivo: `Da fermare a mano: ${fermato}`, aggiornato_il: ora }).eq("id", l.id);
      return { errore: fermato };
    }
  }
  await db.from("linkedin_lead").update({ stato: "scartato", voto: b.voto ?? null, motivo: b.motivo ?? null, aggiornato_il: ora }).eq("id", l.id);
  return { ok: true, fermato };
}

// il link del profilo, normalizzato: https://www.linkedin.com/in/<slug>
export function profiloDa(x: unknown): string | null {
  const s = JSON.stringify(x ?? "");
  const m = s.match(/linkedin\.com\/in\/([A-Za-z0-9\-_%]+)/);
  return m ? `https://www.linkedin.com/in/${decodeURIComponent(m[1]).toLowerCase()}` : null;
}

function cerca(o: unknown, chiavi: string[]): string | null {
  if (!o || typeof o !== "object") return null;
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (chiavi.includes(k.toLowerCase()) && (typeof v === "string" || typeof v === "number")) return String(v);
    const giu = cerca(v, chiavi);
    if (giu) return giu;
  }
  return null;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (bearer && req.method === "POST" && !url.searchParams.get("k") && await chiaveDiServizio(bearer)) {
    const b = await req.json().catch(() => ({}));
    if (b.azione === "giudica") return Response.json(await giudica(b));
    return Response.json({ errore: "azione sconosciuta" }, { status: 400 });
  }
  if (!CHIAVE || url.searchParams.get("k") !== CHIAVE) return new Response("no", { status: 401 });
  if (req.method !== "POST") return new Response("ok");
  const testo = await req.text();
  let dati: unknown;
  try { dati = JSON.parse(testo); } catch { dati = { grezzo: testo.slice(0, 20000) }; }
  const elenco = Array.isArray(dati) ? dati : [dati];
  const tipo = url.searchParams.get("tipo") ?? cerca(dati, ["hook_name", "event", "event_type", "type"]);
  for (const d of elenco) {
    const c = ((d as Record<string, unknown>)?.contact ?? {}) as Record<string, any>;
    const m = ((d as Record<string, unknown>)?.messenger ?? {}) as Record<string, any>;
    const cic = ((d as Record<string, unknown>)?.campaign_instance_contact ?? {}) as Record<string, any>;
    const profilo = profiloDa(c.profile_link_public_identifier ?? c.profile_link ?? d);
    await db.from("expandi_eventi").insert({ tipo, profilo, dati: d });
    if (!profilo || profilo.endsWith("/public_identifier")) continue;   // la prova di Expandi
    const contatto = cic.id && cic.id !== -1 ? String(cic.id) : null;
    const ora = new Date().toISOString();
    const t = (tipo ?? "").toLowerCase();
    if (t.includes("accepted")) {
      await db.from("linkedin_lead").update({ stato: "accettato", accettato_il: ora, aggiornato_il: ora, ...(contatto ? { contatto_expandi: contatto } : {}) }).eq("profilo", profilo).in("stato", ["in_campagna", "nuovo"]);
    } else if (t.includes("replied")) {
      const msg = m.last_received_message ?? (Array.isArray(m.last_received_messages) ? m.last_received_messages.join("\n") : null);
      await db.from("linkedin_lead").update({ stato: "risposto", risposto_il: ora, aggiornato_il: ora, ultima_risposta: msg ? String(msg).slice(0, 2000) : null }).eq("profilo", profilo);
    } else if (t.includes("aggiunto")) {
      // le liste aggiungono da sole le persone nuove alla campagna: entrano «nuove» e la routine le giudica prima
      // della richiesta. La campagna spenta «Scartati» serve solo a parcheggiare chi e' gia' stato scartato.
      const nomeCampagna = String(m.campaign_instance ?? "");
      if (/^scartati/i.test(nomeCampagna)) continue;
      const az = (c.company ?? {}) as Record<string, any>;
      const { data: gia } = await db.from("linkedin_lead").select("id,stato").eq("profilo", profilo).maybeSingle();
      if (gia) {
        if (contatto) await db.from("linkedin_lead").update({ contatto_expandi: contatto, aggiornato_il: ora }).eq("id", gia.id);
      } else {
        await db.from("linkedin_lead").insert({
          profilo, nome: c.first_name ?? null, cognome: c.last_name ?? null, titolo: c.job_title ?? null,
          azienda: az.name ?? c.company_name ?? null, citta: c.address ?? az.location ?? null, fonte: "lista automatica",
          contatto_expandi: contatto, stato: "nuovo",
          dati_azienda: { sito: az.website ?? null, settori: az.industries ?? [], dipendenti: [az.employee_count_start ?? null, az.employee_count_end ?? null], follower: c.follower_count ?? null },
        });
      }
    } else if (t.includes("lista")) {
      // una lista spinta a mano: la persona entra «nuova», il filtro della notte la giudica
      const az = (c.company ?? {}) as Record<string, any>;
      await db.from("linkedin_lead").upsert({
        profilo, nome: c.first_name ?? null, cognome: c.last_name ?? null, titolo: c.job_title ?? null,
        azienda: az.name ?? c.company_name ?? null, citta: c.address ?? az.location ?? null,
        fonte: url.searchParams.get("fonte") ?? "lista", aggiornato_il: ora,
        dati_azienda: { sito: az.website ?? null, settori: az.industries ?? [], dipendenti: [az.employee_count_start ?? null, az.employee_count_end ?? null], follower: c.follower_count ?? null },
      }, { onConflict: "profilo", ignoreDuplicates: true });
    } else if (contatto) {
      await db.from("linkedin_lead").update({ contatto_expandi: contatto, aggiornato_il: ora }).eq("profilo", profilo);
    }
  }
  return Response.json({ ok: true, ricevuti: elenco.length });
});
