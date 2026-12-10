import { assertEquals } from "jsr:@std/assert@1";
import { avvisiDovuti, chiamalo, quandoPromemoria } from "./avvisi.ts";

const t = "2026-12-09T14:00:00+01:00";
const lead = (stato: string, chi = "", nome = "Luca Esempio", azienda = "ESEMPIOBUS") => ({ id: "x@y.it", nome, azienda, stato, data: t, chi });
const a = (min: number) => new Date(new Date(t).getTime() + min * 60_000);

Deno.test("chiamata: 10 minuti prima, all'ora, e com'è andata 30 minuti dopo", () => {
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(-10)).map((x) => x.titolo), ["Tra 10 minuti: chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(0)).map((x) => x.titolo), ["Chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Non risponde")], a(2)).map((x) => x.titolo), ["Richiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(30)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(20)), []);
});
Deno.test("call: il messaggio della Chat prima, com'è andata 30 minuti dopo la fine", () => {
  // call conoscitiva mercoledi' 9/12 alle 14: il video dal giorno prima alle 18 (20 ore prima)
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-1201)), []);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-1200)).map((x) => [x.titolo, x.testo, x.chat, x.url]), [["Manda il video a Luca", "Call domani alle 14:00. Il messaggio è pronto nella Chat.", "x@y.it|video|2026-12-09T13:00:00.000Z", "/desk#/d/chat"]]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-10)).map((x) => x.titolo), ["Manda il video a Luca"]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(30)), []);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(75)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
  // call offerta alle 14: il promemoria dal giorno prima alle 18; la mattina dopo la notifica dice «oggi»
  assertEquals(avvisiDovuti([lead("Call offerta")], a(-1201)), []);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(-300)).map((x) => [x.titolo, x.testo]), [["Manda il promemoria a Luca", "Call oggi alle 14:00. Il messaggio è pronto nella Chat."]]);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(90)).map((x) => x.titolo), ["Com'è andata con Luca?"]);
});
Deno.test("promemoria: il giorno lavorativo prima alle 18, anche con l'ora legale", () => {
  assertEquals(quandoPromemoria(new Date("2026-12-10T10:00:00+01:00")).toISOString(), "2026-12-09T17:00:00.000Z");
  assertEquals(quandoPromemoria(new Date("2026-12-10T15:00:00+01:00")).toISOString(), "2026-12-09T17:00:00.000Z");
  assertEquals(quandoPromemoria(new Date("2026-07-01T09:30:00+02:00")).toISOString(), "2026-06-30T16:00:00.000Z");
  // lunedi' 14/12 e lunedi' 30/3 (ora legale dal 29/3): il venerdi' alle 18
  assertEquals(quandoPromemoria(new Date("2026-12-14T15:00:00+01:00")).toISOString(), "2026-12-11T17:00:00.000Z");
  assertEquals(quandoPromemoria(new Date("2026-03-30T09:00:00+02:00")).toISOString(), "2026-03-27T17:00:00.000Z");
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
  assertEquals(chiamalo(lead("x", "", "Bus Service di Paolo Bianchi", "Bus Service Di Paolo Bianchi")), "Paolo");
  assertEquals(chiamalo({ ...lead("x", "", "Sunexperiencetour", "Sun"), email: "anna.verdi@gmail.com" }), "Anna");
  assertEquals(chiamalo(lead("x", "", "Sunexperiencetour", "Sun")), "Sun");
  assertEquals(chiamalo(lead("x", "", "Marco rossi", "Marco")), "Marco");
  assertEquals(chiamalo(lead("x", "", "Giulia Neri", "Esempio Viaggi")), "Giulia");
  assertEquals(chiamalo({ ...lead("x", "", "Esempio Viaggi", "Esempio Viaggi srl"), email: "info.viaggi@gmail.com" }), "Esempio Viaggi srl");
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
  assertEquals(avvisiDovuti([nuovo], a(0)).map((x) => [x.titolo, x.testo, x.chiave]), [["Nuovo lead: Luca Esempio", "ESEMPIOBUS. Da chiamare.", "x@y.it|nuovo"]]);
  assertEquals(avvisiDovuti([nuovo], a(3)).length, 1);
  assertEquals(avvisiDovuti([nuovo], a(30)), []);
  assertEquals(avvisiDovuti([nuovo], a(90)), []);
  // Dre ha spostato la chiamata: torna a valere «Chiama» all'ora nuova
  const spostato = { ...nuovo, data: a(120).toISOString() };
  assertEquals(avvisiDovuti([spostato], a(120)).map((x) => x.titolo), ["Chiama Luca"]);
});
