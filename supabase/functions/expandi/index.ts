// IL RICEVITORE DI EXPANDI (29/11/2026).
//
// Expandi manda qui i suoi webhook: le liste spinte a mano (per il filtro), «richiesta accettata», «ha risposto».
// Tutto si salva com'e' in expandi_eventi; poi, se si riconosce la persona, si aggiorna linkedin_lead.
// Expandi non manda intestazioni nostre: la chiave sta nell'indirizzo (?k=...).
//
// IN CLOUD: supabase functions deploy expandi --no-verify-jwt   (segreto: EXPANDI_RICEVI_CHIAVE)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CHIAVE = Deno.env.get("EXPANDI_RICEVI_CHIAVE") ?? "";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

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
