import { assertEquals } from "jsr:@std/assert@1";
import { avvisiDovuti, chiamalo } from "./avvisi.ts";

const t = "2026-12-09T14:00:00+01:00";
const lead = (stato: string, chi = "", nome = "Luca Soro", azienda = "SARDABUS") => ({ id: "x@y.it", nome, azienda, stato, data: t, chi });
const a = (min: number) => new Date(new Date(t).getTime() + min * 60_000);

Deno.test("chiamata: 10 minuti prima, all'ora, e com'è andata 30 minuti dopo", () => {
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(-10)).map((x) => x.titolo), ["Tra 10 minuti: chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(0)).map((x) => x.titolo), ["Chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Non risponde")], a(2)).map((x) => x.titolo), ["Richiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(30)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(20)), []);
});
Deno.test("call: niente prima (lo fa il calendario), com'è andata 30 minuti dopo la fine", () => {
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-10)).map((x) => x.titolo), ["Manda il video 1 a Luca"]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(30)), []);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(75)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(-3000)).map((x) => x.titolo), ["Manda il video 2 a Luca"]);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(90)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
});
Deno.test("chiusi, senza data e arretrati vecchi: niente", () => {
  assertEquals(avvisiDovuti([lead("Vinto")], a(0)), []);
  assertEquals(avvisiDovuti([{ ...lead("Da chiamare"), data: null }], a(0)), []);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(16)), []);
});
Deno.test("a chi va: Chi vuoto e' Dre", () => {
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(0))[0].chi, "Dre");
  assertEquals(avvisiDovuti([lead("Da chiamare", "Carlo")], a(0))[0].chi, "Carlo");
});
Deno.test("il nome", () => {
  assertEquals(chiamalo(lead("x", "", "Private Driver Service di Gianluca Fazzino", "Private Driver Service Di Gianluca Fazzino")), "Private Driver Service");
  assertEquals(chiamalo(lead("x", "", "Karambaexperiencetour", "Karamba")), "Karamba");
  assertEquals(chiamalo(lead("x", "", "Graziella Duveau", "Artissimo Italia")), "Graziella");
});

Deno.test("offerte e follow-up", () => {
  assertEquals(avvisiDovuti([lead("Offerte da preparare")], a(-10)), []);
  assertEquals(avvisiDovuti([lead("Offerte da preparare")], a(1)).map((x) => x.titolo), ["Offerte per Luca: scadono adesso"]);
  assertEquals(avvisiDovuti([lead("Offerte da preparare")], a(30)), []);
  assertEquals(avvisiDovuti([lead("Follow-up")], a(-10)).map((x) => x.titolo), ["Tra 10 minuti: ricontatta Luca"]);
  assertEquals(avvisiDovuti([lead("Follow-up")], a(0)).map((x) => x.titolo), ["Ricontatta Luca"]);
});

Deno.test("lead nuovo: un avviso solo, subito, niente «Chiama» né «Com'è andata?»", () => {
  const nuovo = { ...lead("Da chiamare"), arrivato: t };
  assertEquals(avvisiDovuti([nuovo], a(0)).map((x) => [x.titolo, x.testo, x.chiave]), [["Nuovo lead: Luca Soro", "SARDABUS. Da chiamare.", "x@y.it|nuovo"]]);
  assertEquals(avvisiDovuti([nuovo], a(3)).length, 1);
  assertEquals(avvisiDovuti([nuovo], a(30)), []);
  assertEquals(avvisiDovuti([nuovo], a(90)), []);
  // Dre ha spostato la chiamata: torna a valere «Chiama» all'ora nuova
  const spostato = { ...nuovo, data: a(120).toISOString() };
  assertEquals(avvisiDovuti([spostato], a(120)).map((x) => x.titolo), ["Chiama Luca"]);
});
