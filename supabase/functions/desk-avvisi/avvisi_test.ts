import { assertEquals } from "jsr:@std/assert@1";
import { avvisiGiornata, conta } from "./giornata.ts";
import { avvisiDovuti, chiamalo, quandoPromemoria, separa } from "./avvisi.ts";

const t = "2026-12-09T14:00:00+01:00";
const lead = (stato: string, chi = "", nome = "Luca Esempio", azienda = "ESEMPIOBUS") => ({ id: "x@y.it", nome, azienda, stato, data: t, chi });
const a = (min: number) => new Date(new Date(t).getTime() + min * 60_000);

Deno.test("chiamata: 10 minuti prima, all'ora, e com'è andata 30 minuti dopo", () => {
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(-10)).map((x) => x.titolo), ["🟠 Tra 10 minuti: chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(0)).map((x) => x.titolo), ["🔴 Chiama Luca"]);
  assertEquals(avvisiDovuti([lead("Non risponde")], a(2)).map((x) => x.titolo), ["🔴 Richiama Luca"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(30)).map((x) => x.titolo), ["🔵 Com'è andata con Luca?"]);
  assertEquals(avvisiDovuti([lead("Da chiamare")], a(20)), []);
});
Deno.test("call: il messaggio della Chat prima, com'è andata 30 minuti dopo la fine", () => {
  // call conoscitiva alle 14: il video da 24 ore prima, il link da un'ora prima
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-1441)), []);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-1440)).map((x) => [x.titolo, x.testo, x.chat, x.url]), [["🟣 Manda il video a Luca", "Call domani alle 14:00. Tocca il tasto viola nel Desk.", "x@y.it|video|2026-12-09T13:00:00.000Z", "/desk#/d/call"]]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-61)).map((x) => x.titolo), ["🟣 Manda il video a Luca"]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(-60)).map((x) => [x.titolo, x.chat]), [["🟣 Manda il link a Luca", "x@y.it|unora|2026-12-09T13:00:00.000Z"]]);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(30)), []);
  assertEquals(avvisiDovuti([lead("Call conoscitiva")], a(75)).map((x) => x.titolo), ["🔵 Com'è andata con Luca?"]);
  // call offerta alle 14: il promemoria da 24 ore prima; la mattina dopo la notifica dice «oggi»
  assertEquals(avvisiDovuti([lead("Call offerta")], a(-1441)), []);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(-300)).map((x) => [x.titolo, x.testo]), [["🟣 Manda il promemoria a Luca", "Call oggi alle 14:00. Tocca il tasto viola nel Desk."]]);
  assertEquals(avvisiDovuti([lead("Call offerta")], a(90)).map((x) => x.titolo), ["🔵 Com'è andata con Luca?"]);
});
Deno.test("promemoria: 24 ore prima", () => {
  assertEquals(quandoPromemoria(new Date("2026-12-10T10:00:00+01:00")).toISOString(), "2026-12-09T09:00:00.000Z");
  assertEquals(quandoPromemoria(new Date("2026-12-14T15:00:00+01:00")).toISOString(), "2026-12-13T14:00:00.000Z");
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
  assertEquals(avvisiDovuti([lead("Offerte da preparare")], a(1)).map((x) => x.titolo), ["🟡 Offerte per Luca: scadono adesso"]);
  assertEquals(avvisiDovuti([lead("Offerte da preparare")], a(30)), []);
  assertEquals(avvisiDovuti([lead("Follow-up")], a(-10)).map((x) => x.titolo), ["🟠 Tra 10 minuti: ricontatta Luca"]);
  assertEquals(avvisiDovuti([lead("Follow-up")], a(0)).map((x) => x.titolo), ["🔴 Ricontatta Luca"]);
});

Deno.test("lead nuovo: un avviso solo, subito, niente «Chiama» né «Com'è andata?»", () => {
  const nuovo = { ...lead("Da chiamare"), arrivato: t };
  assertEquals(avvisiDovuti([nuovo], a(0)).map((x) => [x.titolo, x.testo, x.chiave]), [["🟢 Nuovo lead: Luca Esempio", "ESEMPIOBUS. Nuovo da chiamare.", "x@y.it|nuovo"]]);
  assertEquals(avvisiDovuti([nuovo], a(3)).length, 1);
  assertEquals(avvisiDovuti([nuovo], a(30)), []);
  assertEquals(avvisiDovuti([nuovo], a(90)), []);
  // Dre ha spostato la chiamata: torna a valere «Chiama» all'ora nuova
  const spostato = { ...nuovo, data: a(120).toISOString() };
  assertEquals(avvisiDovuti([spostato], a(120)).map((x) => x.titolo), ["🔴 Chiama Luca"]);
});

// 22/12: il promemoria di Dre su un lead con la call in calendario
Deno.test("promemoria e call sono due cose", () => {
  const l = { ...lead("Call conoscitiva"), email: "X@y.it" }; // il foglio dice le 14 del 9/12
  const cal = [{ inizio: "2026-12-10T15:00:00+01:00", fine: "2026-12-10T16:00:00+01:00", ospiti: ["x@y.it"] }];
  const titoli = (quando: Date) => avvisiDovuti(separa([l], cal, quando), quando).map((x) => x.titolo);
  assertEquals(titoli(a(-10)), ["🟠 Tra 10 minuti: chiama Luca"]);
  assertEquals(titoli(a(0)), ["🔴 Chiama Luca"]);
  assertEquals(titoli(a(30)), ["🔵 Com'è andata con Luca?"]);
  assertEquals(titoli(a(60)), ["🟣 Manda il video a Luca"]); // 24 ore prima della call vera
  assertEquals(titoli(a(24 * 60)), ["🟣 Manda il link a Luca"]); // un'ora prima
  assertEquals(titoli(a(24 * 60 + 60 + 90)), ["🔵 Com'è andata con Luca?"]);
});
Deno.test("la data del foglio uguale alla call o all'arrivo non e' un promemoria; senza invito vale il foglio", () => {
  const l = { ...lead("Call conoscitiva"), email: "x@y.it" };
  const cal = (inizio: string) => [{ inizio, fine: new Date(new Date(inizio).getTime() + 3_600_000).toISOString(), ospiti: ["x@y.it"] }];
  assertEquals(separa([l], cal(t), a(-60)).length, 1);
  assertEquals(separa([{ ...l, arrivato: t }], cal("2026-12-10T15:00:00+01:00"), a(-60)).map((x) => x.data), ["2026-12-10T15:00:00+01:00"]);
  assertEquals(separa([l], [], a(-60)), [l]);
  assertEquals(separa([{ ...l, stato: "Da chiamare" }], cal("2026-12-10T15:00:00+01:00"), a(-60)).map((x) => x.data), [t]);
});

// 23/12: la mattina cosa c'e', la sera com'e' andata la giornata (mercoledi' 9/12/2026)
const g = (id: string, stato: string, data: string | null, chi = "") => ({ id, email: id, nome: `${id} Esempio`, azienda: "", stato, data, chi });
const alle = (h: string, gg = "09") => new Date(`2026-12-${gg}T${h}:00+01:00`);
const cal = [{ inizio: "2026-12-09T15:00:00+01:00", fine: "2026-12-09T16:00:00+01:00", ospiti: ["marco"] }, { inizio: "2026-12-08T16:00:00+01:00", fine: "2026-12-08T17:00:00+01:00", ospiti: ["ieri"] }];
const mattino = [g("marco", "Call conoscitiva", "2026-12-09T15:00:00+01:00"), g("ieri", "Call conoscitiva", "2026-12-08T16:00:00+01:00"), g("nuovo", "Da chiamare", null), g("luca", "Follow-up", "2026-12-07T10:00:00+01:00"), g("poi", "Follow-up", "2026-12-14T10:00:00+01:00"), g("suo", "Follow-up", "2026-12-07T10:00:00+01:00", "Carlo"), g("chiuso", "Vinto", "2026-12-07T10:00:00+01:00")];
Deno.test("mattina: una volta, all'ora sua, con la prima call e chi e' da aggiornare", () => {
  assertEquals(avvisiGiornata(mattino, cal, [], alle("08:29")), []);
  assertEquals(avvisiGiornata(mattino, cal, [], alle("08:45")), []);
  assertEquals(avvisiGiornata(mattino, cal, [], alle("08:30")).map((x) => [x.chiave, x.titolo, x.testo]), [["mattina|2026-12-09", "☀️ Oggi 1 call, 1 nuovo e 2 follow-up", "Prima call alle 15:00 con Marco. Da aggiornare: Ieri."]]);
  assertEquals(avvisiGiornata([], [], [], alle("08:30")), []);
});
Deno.test("sera: quanti fatti, chi resta, e la giornata chiusa", () => {
  const visti = ["ieri", "nuovo", "luca", "marco"];
  const sera = mattino.map((l) => l.id === "nuovo" ? { ...l, stato: "Non risponde", data: "2026-12-12T10:00:00+01:00" } : l);
  assertEquals(avvisiGiornata(sera, cal, visti, alle("18:30")).map((x) => [x.titolo, x.testo]), [["🌙 1 su 4, ne mancano 3", "Com'è andata con Marco e Ieri? Resta Luca: sentilo o rimandalo."]]);
  const tutto = sera.map((l) => ["marco", "ieri", "luca"].includes(l.id) ? { ...l, stato: "Follow-up", data: "2026-12-14T10:00:00+01:00" } : l);
  assertEquals(avvisiGiornata(tutto, cal, visti, alle("18:30")).map((x) => [x.titolo, x.testo]), [["🌙 Giornata chiusa: 4 su 4", "Tutto aggiornato. A domani."]]);
});
Deno.test("sabato e domenica zitto, se non c'e' una call", () => {
  assertEquals(avvisiGiornata(mattino, cal, [], alle("08:30", "12")), []);
  assertEquals(avvisiGiornata(mattino, [{ inizio: "2026-12-12T15:00:00+01:00", fine: "2026-12-12T16:00:00+01:00", ospiti: ["marco"] }], [], alle("08:30", "12")).length, 1);
});
Deno.test("la call resta in arrivo fino a mezz'ora dopo la fine, poi e' da fare", () => {
  assertEquals(conta(mattino, cal, [], alle("16:29")).restano.map((l) => l.id), ["ieri", "nuovo", "luca"]);
  assertEquals(conta(mattino, cal, [], alle("16:30")).restano.map((l) => l.id), ["marco", "ieri", "nuovo", "luca"]);
});
