// IL LINK DEL DOCUMENTO (29/11/2026): studiogalilei.com/d/<slug> porta qui.
// Si segna l'apertura (il Desk la mostra a Dre: e' il momento giusto per scrivergli) e si apre il PDF.
// IN CLOUD: supabase functions deploy apri --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const slug = (url.searchParams.get("s") ?? url.pathname.split("/").pop() ?? "").replace(/[^a-z0-9-]/g, "");
  // su *.supabase.co l'HTML non si vede: quando il PDF non c'e' si torna al sito
  const sito = () => Response.redirect("https://studiogalilei.com", 302);
  if (!slug) return sito();
  const { data: r } = await db.from("linkedin_lead").select("id,documento,documento_nome,aperture,documento_aperto_il").eq("slug", slug).maybeSingle();
  if (!r || !r.documento) return sito();
  const agenti = req.headers.get("user-agent") ?? "";
  const anteprima = /LinkedInBot|facebookexternalhit|Slackbot|WhatsApp|bot|preview/i.test(agenti);
  if (!anteprima) {
    await db.from("linkedin_lead").update({ aperture: (r.aperture ?? 0) + 1, ...(r.documento_aperto_il ? {} : { documento_aperto_il: new Date().toISOString() }) }).eq("id", r.id);
  }
  const { data: s } = await db.storage.from("linkedin").createSignedUrl(r.documento, 60 * 60 * 24 * 7, { download: false });
  if (!s?.signedUrl) return sito();
  return Response.redirect(s.signedUrl, 302);
});
