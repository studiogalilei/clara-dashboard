import { assertEquals } from "jsr:@std/assert@1";
import { riga } from "./regole.ts";
const ORA = new Date("2026-12-23T12:00:00Z");
const base = { id: "3f2b8c1e-0000-4000-8000-000000000001", email: "Test@Esempio.it", nome: "Mario  Esempio", call_il: "2026-12-28T09:00:00Z" };
Deno.test("codici in italiano, il resto si butta", () => {
  const r = riga({ ...base, risposte: { ruolo: "titolare", tempo: "<b>testo libero</b>", inventata: "x", quando: "tre", persone: "constructor" } }, ORA)!;
  assertEquals(r.risposte, [{ etichetta: "Ruolo", valore: "Titolare o socio" }, { etichetta: "Quando vuole partire", valore: "Entro tre mesi" }]);
  assertEquals([r.email, r.nome, r.call_il], ["test@esempio.it", "Mario Esempio", "2026-12-28T09:00:00.000Z"]);
});
Deno.test("senza id o mail buoni non entra; una data assurda si ignora", () => {
  assertEquals(riga({ ...base, id: "1" }, ORA), null);
  assertEquals(riga({ ...base, email: "x" }, ORA), null);
  assertEquals(riga({ ...base, call_il: "1999-01-01" }, ORA)!.call_il, null);
});
