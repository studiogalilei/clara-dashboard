// Sales Desk, il widget per il blocco schermo e la Home (Scriptable, 9/12/2026).
// Mostra la prossima cosa da fare di oggi dal Desk. La CHIAVE e' personale: ognuno ha la sua (tabella desk_widget).
// Si copia dal Desk (riquadro «Widget sul blocco schermo»), con la chiave gia' dentro.
const CHIAVE = "METTI_QUI_LA_CHIAVE"
const BASE = "https://tqssfcuzezlczfceqsmk.supabase.co"
const URL_DATI = BASE + "/functions/v1/desk-widget?t=" + CHIAVE
const DESK = "https://www.studiogalilei.com/desk#/d/lead"

const fm = FileManager.local()
const copia = fm.joinPath(fm.documentsDirectory(), "sales-desk-ultimo.json")

let perche = ""
async function dati() {
  try {
    const r = new Request(URL_DATI)
    r.timeoutInterval = 25
    const d = await r.loadJSON()
    if (d.ok) { fm.writeString(copia, JSON.stringify(d)); return d }
    perche = "chiave non valida, ricopia lo script dal Desk"
  } catch (e) { perche = String(e) }
  // senza rete resta l'ultima lista letta
  return fm.fileExists(copia) ? JSON.parse(fm.readString(copia)) : null
}

// la prossima: la prima di oggi non ancora passata; se sono tutte passate, la piu' vecchia rimasta indietro
function prossima(d) {
  const avanti = d.oggi.filter(x => !x.indietro)
  if (avanti.length) return { v: avanti[0], titolo: avanti[0].ora }
  if (d.oggi.length) return { v: d.oggi[0], titolo: "Indietro" }
  if (d.poi) return { v: d.poi, titolo: d.poi.giorno.replace(/^\w/, c => c.toUpperCase()) + " " + d.poi.ora }
  return null
}

function testo(stack, t, size, peso, opacita) {
  const x = stack.addText(t)
  x.font = peso === "bold" ? Font.boldSystemFont(size) : peso === "semibold" ? Font.semiboldSystemFont(size) : Font.systemFont(size)
  if (opacita) x.textOpacity = opacita
  x.lineLimit = 1
  x.minimumScaleFactor = 0.8
  return x
}

function bloccoSchermo(w, d) {
  const p = d && prossima(d)
  const quante = d ? d.oggi.length : 0
  if (config.widgetFamily === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent()
    const n = testo(s, String(quante), 20, "bold"); n.centerAlignText()
    const o = testo(s, "oggi", 10, "semibold", 0.8); o.centerAlignText()
    return
  }
  if (config.widgetFamily === "accessoryInline") {
    w.addText(p ? `${p.titolo} ${p.v.cosa}` : "Desk: niente da fare")
    return
  }
  // il rettangolo, accanto a Calendar
  const testa = w.addStack(); testa.centerAlignContent()
  const icona = testa.addImage(SFSymbol.named("phone.fill").image); icona.imageSize = new Size(11, 11)
  testa.addSpacer(4)
  testo(testa, !d ? "Desk" : quante ? `Desk, oggi ${quante}` : "Desk, oggi niente", 13, "semibold")
  if (!p) { testo(w, "Nessun lead in attesa", 14, "semibold"); return }
  testo(w, `${p.titolo} ${p.v.cosa}`, 15, "bold")
  const resto = quante === 2 ? "e un'altra" : quante > 2 ? `e altre ${quante - 1}` : ""
  testo(w, p.v.azienda && resto ? `${p.v.azienda}, ${resto}` : (p.v.azienda || resto), 13, "regular", 0.85)
}

function home(w, d) {
  w.backgroundColor = Color.dynamic(new Color("#ffffff"), new Color("#1c1c1e"))
  w.setPadding(14, 14, 14, 14)
  const blu = Color.dynamic(new Color("#1e2a78"), new Color("#9fb0ff"))
  const t = testo(w, "Oggi", 15, "bold"); t.textColor = blu
  w.addSpacer(6)
  const voci = d ? d.oggi : []
  const max = config.widgetFamily === "small" ? 3 : config.widgetFamily === "medium" ? 3 : 8
  if (!voci.length) {
    testo(w, "Niente da fare", 13, "semibold", 0.7)
    if (d && d.poi) testo(w, `${d.poi.giorno} ${d.poi.ora}: ${d.poi.cosa}`, 12, "regular", 0.7)
  }
  for (const v of voci.slice(0, max)) {
    const r = w.addStack(); r.centerAlignContent()
    const o = testo(r, v.ora, 12, "semibold"); o.textColor = v.indietro ? new Color("#d93025") : new Color("#16a34a")
    r.addSpacer(6)
    testo(r, v.cosa, 13, "semibold")
    w.addSpacer(4)
  }
  if (voci.length > max) testo(w, `e altre ${voci.length - max}`, 12, "regular", 0.6)
  w.addSpacer()
  w.url = DESK
}

const d = await dati()
if (config.runsInWidget || config.runsInAccessoryWidget) {
  const w = new ListWidget()
  if (config.runsInAccessoryWidget) bloccoSchermo(w, d); else home(w, d)
  w.refreshAfterDate = new Date(Date.now() + 5 * 60000)
  Script.setWidget(w)
} else {
  // aperto a mano: la lista di oggi
  const tab = new UITable(); tab.showSeparators = true
  const testaR = new UITableRow(); testaR.isHeader = true; testaR.addText(d ? `Oggi, ${d.oggi.length}` : "Il Desk non risponde", d ? "" : perche); tab.addRow(testaR)
  for (const v of d ? d.oggi : []) {
    const r = new UITableRow(); r.height = 56
    const c = r.addText(`${v.indietro ? "Indietro, " : ""}${v.ora}  ${v.cosa}`, v.azienda); c.titleFont = Font.semiboldSystemFont(16)
    tab.addRow(r)
  }
  if (d && d.poi) { const r = new UITableRow(); r.addText(`Poi: ${d.poi.giorno} ${d.poi.ora}`, d.poi.cosa); tab.addRow(r) }
  const apri = new UITableRow(); apri.addText("Apri il Desk").titleColor = Color.blue(); apri.onSelect = () => Safari.open(DESK); apri.dismissOnSelect = true; tab.addRow(apri)
  await tab.present()
}
Script.complete()
