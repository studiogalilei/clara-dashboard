import { assertEquals } from "jsr:@std/assert@1";
import { bilanciAziende, euro, formatta, indirizziAziende } from "./aziende.ts";

Deno.test("i numeri in parole", () => {
  assertEquals(euro(5253993), "5,25 milioni");
  assertEquals(euro(93140), "93 mila");
  assertEquals(euro(-12000), "perdita di 12 mila");
});
Deno.test("la scheda: azienda trovata, ditta individuale, non trovata", () => {
  assertEquals(formatta({ stessa_azienda: "si", ragione_sociale: "Esempio Viaggi Srl", citta: "Palermo", dal: 2001, dipendenti: 7, piva: "01234567890",
    cosa_fanno: "Viaggi di istruzione per le scuole.", bilanci: [{ anno: 2023, fatturato: 4124659, utile: 149803 }, { anno: 2024, fatturato: 5253993, utile: 93140 }], fonte: "https://www.aziende.it/esempio" }),
    "Esempio Viaggi Srl, Palermo, dal 2001, 7 dipendenti. P.IVA 01234567890.\nViaggi di istruzione per le scuole.\n2024: fatturato 5,25 milioni, utile 93 mila. 2023: fatturato 4,12 milioni, utile 150 mila.\nFonte: aziende.it");
  assertEquals(formatta({ stessa_azienda: "si", ragione_sociale: "Esempio Bus di Paolo Bianchi", forma: "ditta individuale", bilanci: [] }),
    "Esempio Bus di Paolo Bianchi.\nDitta individuale: il bilancio non è pubblico.");
  assertEquals(formatta({ stessa_azienda: "no", cosa_fanno: "Transfer con autista." }), "Non ho trovato con certezza l'azienda nei registri pubblici.\nTransfer con autista.");
});

Deno.test("aziende.it: l'indirizzo e la tabella dei bilanci", () => {
  assertEquals(indirizziAziende("Esempio Viaggi S.r.l.")[0], "https://www.aziende.it/esempio-viaggi-s-r-l");
  assertEquals(indirizziAziende("ESEMPIO BUS SRL").includes("https://www.aziende.it/esempio-bus-srl"), true);
  const t = "Ultimi 3 bilanci disponibili. Anno Fatturato Δ% Utile/Perdita Dipendenti Capitale 2024 € 3.212.749 +0,5% € 283.347 49 € 100.000 2023 € 3.196.000 -2,1% -€ 12.500 45 € 100.000 2022 € 3.264.000 - € 90.000 40";
  assertEquals(bilanciAziende(t), [{ anno: 2024, fatturato: 3212749, utile: 283347 }, { anno: 2023, fatturato: 3196000, utile: -12500 }, { anno: 2022, fatturato: 3264000, utile: 90000 }]);
});
Deno.test("numeri non verificati: non si mostrano", () => {
  assertEquals(formatta({ stessa_azienda: "si", ragione_sociale: "Esempio Srl", bilanci: [{ anno: 2024, fatturato: 1000000, utile: 1000 }], verificati: false }),
    "Esempio Srl.\nBilancio non verificato: i numeri trovati non tornano con la scheda pubblica.");
});
