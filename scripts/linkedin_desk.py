#!/usr/bin/env python3
"""IL LINKEDIN DESK, il lato della routine (27/11/2026).

Dre registra o scrive dal telefono (#/d/linkedin), la riga entra in `linkedin_post` con stato «da_scrivere».
La routine «LinkedIn Desk: scrivi i post» (Claude Code in cloud, sull'abbonamento di Dre) usa questo script:

  python3 scripts/linkedin_desk.py prendi            # prende i post da scrivere (li segna «in_scrittura»), stampa JSON
  python3 scripts/linkedin_desk.py foto <id> <file>  # scarica la foto del post, per guardarla
  python3 scripts/linkedin_desk.py salva <id> <versioni.json>   # due versioni: [{framework, caso, testo, giudice}]
  python3 scripts/linkedin_desk.py errore <id> "perche'"
  python3 scripts/linkedin_desk.py usati             # i framework usati nelle ultime due settimane (per non ripeterli)
  python3 scripts/linkedin_desk.py riempi [giorni]   # i giorni vuoti dei prossimi N (7) diventano post automatici da scrivere
  python3 scripts/linkedin_desk.py settimana         # la domenica: riempie la settimana che arriva (gli altri giorni non fa niente)
  python3 scripts/linkedin_desk.py persone           # chi riceve le persone del giorno, quante ne mancano a 20, mercato, zona
  python3 scripts/linkedin_desk.py annunci <utente>  # annunci di lavoro recenti nel mercato e nella zona (Google Jobs), senza agenzie e aziende gia' viste
  python3 scripts/linkedin_desk.py aggiungi <utente> <persone.json>   # [{azienda, settore, citta, persona, ruolo, profilo, cerca, perche, fonte, segnale}]

Le note per chi ha risposto (v126): nelle Persone si tocca «Ha risposto», la routine «LinkedIn Desk: note per chi ha
risposto» prepara il PDF «Gestionale Operativo AI - <azienda>» (modello e regole nel repo contenuti, cartella ipotesi):
  python3 scripts/linkedin_desk.py note                       # le note chieste (le segna «in_corso»), JSON
  python3 scripts/linkedin_desk.py maps "<azienda citta'>"   # le schede Google Maps (voto, recensioni, sito, data_id)
  python3 scripts/linkedin_desk.py recensioni <data_id>       # le recensioni dalla piu' bassa (2 pagine)
  python3 scripts/linkedin_desk.py google "<ricerca>"         # i primi risultati di Google
  python3 scripts/linkedin_desk.py disegno "<scena in inglese>" <out.png> [--dre]   # il disegno a mano (tetto al mese)
  python3 scripts/linkedin_desk.py senza-immagine            # i post automatici gia' scritti senza immagine
  python3 scripts/linkedin_desk.py immagine <id> <file.png>  # attacca l'immagine al post (esce con il post)
  python3 scripts/linkedin_desk.py documento <id> <file.pdf> "<titolo>"  # attacca il carosello (esce come documento)
  python3 scripts/linkedin_desk.py nota-salva <id> <file.pdf> # carica il PDF e segna la nota «pronta»
  python3 scripts/linkedin_desk.py lead-nuovi [N]             # le persone arrivate dalle liste, da giudicare
  python3 scripts/linkedin_desk.py lead-giudica <id> si|no <voto> "<motivo>" ["<azienda>"]
  python3 scripts/linkedin_desk.py documenti [N]              # le persone in campagna Expandi senza documento (le segna in_corso)
  python3 scripts/linkedin_desk.py documento-salva <id> <pdf> # carica in linkedin/documenti/<slug>.pdf e segna «pronto»
  python3 scripts/linkedin_desk.py documento-errore <id> "<perche'>"
  python3 scripts/linkedin_desk.py nota-errore <id> "perche'" # segna che non e' riuscita (la persona puo' riprovare)

Dal 27/11 (v123) ogni persona ha un post al giorno: quelli «auto» li prepara il sistema (senza dettato: tema scelto
dalla routine), quelli «mio» nascono da un audio o un testo e prendono il posto dell'automatico del loro giorno.

I testi dei post non vanno mai nel repository (e' pubblico): stanno solo nel database.
"""
import datetime
import json
import os
import time
import sys
import urllib.parse
import urllib.error
import urllib.request
from zoneinfo import ZoneInfo

from stanza import CHIAVE, URL, sb, sb_tutte


def prendi():
    righe = sb("GET", "/rest/v1/linkedin_post?stato=eq.da_scrivere&order=origine.desc,uscita_il.asc.nullsfirst&limit=10"
                      "&select=id,autore,origine,uscita_il,dettato,foto,richiesta,versioni,scelta,testo")
    presi = []
    for r in righe or []:
        # si segna solo se e' ancora da scrivere: due giri insieme non scrivono lo stesso post
        ok = sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{r['id']}&stato=eq.da_scrivere",
                {"stato": "in_scrittura", "errore": None}, {"Prefer": "return=representation"})
        if ok:
            # chi scrive (v122): il suo profilo dice chi e', di cosa parla e come parla
            prof = sb("GET", f"/rest/v1/linkedin_profilo?utente=eq.{r['autore']}&select=nome,ruolo,temi,voce") if r.get("autore") else []
            r["profilo"] = prof[0] if prof else None
            presi.append(r)
    print(json.dumps(presi, ensure_ascii=False, indent=1))


def foto(id_, dove):
    r = sb("GET", f"/rest/v1/linkedin_post?id=eq.{id_}&select=foto")
    percorso = r[0]["foto"] if r else None
    if not percorso:
        print("nessuna foto")
        return
    req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/linkedin/{urllib.parse.quote(percorso)}",
                                 headers={"apikey": CHIAVE, "Authorization": "Bearer " + CHIAVE})
    with urllib.request.urlopen(req, timeout=60) as f, open(dove, "wb") as out:
        out.write(f.read())
    print(dove)


def salva(id_, file_):
    versioni = json.load(open(file_, encoding="utf-8"))
    assert isinstance(versioni, list) and versioni and all(v.get("testo") and v.get("framework") for v in versioni), \
        "servono versioni con framework e testo"
    r = sb("GET", f"/rest/v1/linkedin_post?id=eq.{id_}&select=uscita_il")
    # un post con il suo giorno e' programmato: esce da solo, la persona puo' cambiarlo fino all'ora.
    # 29/11, Dre: «voglio che sia automatico, non che devo approvare io: le vedo comunque nel Desk e se qualcosa non mi
    # va lo modifico, lo elimino o lo faccio rifare». Anche le storie scritte dal sistema escono da sole.
    # Restano ferme solo le domande del video: il video lo registra la persona (Dre, 27/11).
    rivedere = any(v.get("framework") == "Copy video" for v in versioni)
    stato = "programmato" if r and r[0].get("uscita_il") and not rivedere else "bozza"
    sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{id_}",
       {"versioni": versioni, "stato": stato, "richiesta": None, "scelta": 0, "testo": None, "errore": None})
    print(f"salvate {len(versioni)} versioni")


def senza_immagine():
    """I post automatici dei prossimi 10 giorni gia' scritti ma senza immagine (Dre, 27/11: «dove sono le immagini con il
    post?»): la routine fa un disegno per ciascuno."""
    fino = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=10)).strftime("%Y-%m-%dT%H:%M:%SZ")
    righe = sb("GET", "/rest/v1/linkedin_post?origine=eq.auto&stato=eq.programmato&foto=is.null"
                      f"&uscita_il=lte.{fino}&order=uscita_il.asc&select=id,autore,uscita_il,versioni,scelta,testo") or []
    print(json.dumps([{"id": r["id"], "uscita_il": r["uscita_il"],
                       "testo": r.get("testo") or ((r.get("versioni") or [{}])[r.get("scelta") or 0] or {}).get("testo", "")}
                      for r in righe], ensure_ascii=False, indent=1))


def immagine(id_, file_):
    """Carica l'immagine nello storage della persona e la attacca al post (esce con il post)."""
    r = sb("GET", f"/rest/v1/linkedin_post?id=eq.{id_}&select=autore,foto") or []
    if not r:
        sys.exit("post non trovato")
    # nome nuovo a ogni immagine: con lo stesso nome la CDN di Supabase mostra la vecchia per un'ora
    percorso = f"{r[0]['autore']}/auto/{id_}-{int(time.time())}.png"
    vecchia = r[0].get("foto")
    req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/linkedin/{percorso}", method="POST",
                                 data=open(file_, "rb").read(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "image/png", "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=180).read()
    sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{id_}", {"foto": percorso})
    if vecchia and vecchia != percorso:
        try:
            urllib.request.urlopen(urllib.request.Request(
                f"{URL.rstrip('/')}/storage/v1/object/linkedin/{vecchia}", method="DELETE",
                headers={"Authorization": "Bearer " + CHIAVE}), timeout=30).read()
        except Exception:
            pass
    print(f"immagine attaccata: {percorso}")


def documento(id_, file_, titolo):
    """Il carosello (PDF) diventa il media del post: esce su LinkedIn come documento da sfogliare con questo titolo."""
    r = sb("GET", f"/rest/v1/linkedin_post?id=eq.{id_}&select=autore,foto,versioni,scelta") or []
    if not r:
        sys.exit("post non trovato")
    titolo = (titolo or "").strip()[:100]
    assert titolo, "serve il titolo del documento"
    percorso = f"{r[0]['autore']}/auto/{id_}-{int(time.time())}.pdf"
    req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/linkedin/{percorso}", method="POST",
                                 data=open(file_, "rb").read(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "application/pdf", "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=180).read()
    versioni = r[0].get("versioni") or [{}]
    i = r[0].get("scelta") or 0
    versioni[i] = {**(versioni[i] or {}), "documento": titolo}
    sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{id_}", {"foto": percorso, "versioni": versioni})
    vecchia = r[0].get("foto")
    if vecchia and vecchia != percorso:
        try:
            urllib.request.urlopen(urllib.request.Request(
                f"{URL.rstrip('/')}/storage/v1/object/linkedin/{vecchia}", method="DELETE",
                headers={"Authorization": "Bearer " + CHIAVE}), timeout=30).read()
        except Exception:
            pass
    print(f"carosello attaccato: {percorso} ({titolo})")


def errore(id_, perche):
    sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{id_}", {"stato": "errore", "errore": perche[:400]})


def usati():
    da = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=14)).strftime("%Y-%m-%dT%H:%M:%SZ")
    righe = sb("GET", "/rest/v1/linkedin_post?select=versioni,scelta&stato=in.(bozza,programmato,pubblicato)"
                      f"&creato_il=gte.{da}&limit=100") or []
    print(json.dumps(sorted({(r["versioni"][r.get("scelta") or 0] or {}).get("framework", "")
                             for r in righe if r.get("versioni")} - {""}), ensure_ascii=False))


# Dre, 8/12: «non voglio fare video, voglio tutto automatico, al massimo grafiche belle e uno stile distintivo, basta che
# cresciamo». Tre post a settimana nello stile «quaderno» (repo contenuti, linkedin-carosello): lunedi' e venerdi' una storia
# dal lavoro come CAROSELLO (documento PDF), mercoledi' una notizia con un'immagine sola. Tutti escono da soli. Niente piu'
# domande del video il venerdi'. Prima (29/11): storia lun/mer, attualita' mar/gio, domande ven.
SETTIMANA = {0: "storia", 2: "attualita", 4: "storia"}
GIORNI_AUTOMATICI = set(SETTIMANA)


def riempi(giorni=7):
    """Per ogni persona che vuole i post automatici: i giorni di SETTIMANA dei prossimi N giorni, se vuoti,
    ricevono un post da scrivere. Gli altri giorni restano liberi per i post della persona."""
    roma = ZoneInfo("Europe/Rome")
    oggi = datetime.datetime.now(roma).date()
    nuovi = 0
    for prof in sb("GET", "/rest/v1/linkedin_profilo?automatici=eq.true&select=utente,ora") or []:
        fino = (datetime.datetime.combine(oggi + datetime.timedelta(days=giorni + 1), datetime.time(), roma)).isoformat()
        vivi = sb("GET", f"/rest/v1/linkedin_post?autore=eq.{prof['utente']}&stato=not.in.(scartato,errore)"
                         f"&uscita_il=lt.{urllib.parse.quote(fino)}&select=uscita_il") or []
        presi = {datetime.datetime.fromisoformat(v["uscita_il"]).astimezone(roma).date() for v in vivi if v.get("uscita_il")}
        h, m = (int(x) for x in prof["ora"].split(":"))
        for i in range(1, giorni + 1):   # da domani: oggi non si riempie all'ultimo
            g = oggi + datetime.timedelta(days=i)
            if g in presi or g.weekday() not in GIORNI_AUTOMATICI:
                continue
            quando = datetime.datetime.combine(g, datetime.time(h, m), roma)
            if SETTIMANA[g.weekday()] == "domande":
                # Dre, 29/11: «se non registro niente quel giorno non esce niente, non muore nessuno; quel copy mi si puo'
                # ripresentare la settimana dopo». Le domande di un venerdi' passato senza video tornano al venerdi' nuovo.
                ferme = sb("GET", f"/rest/v1/linkedin_post?autore=eq.{prof['utente']}&origine=eq.auto&stato=eq.bozza"
                                  f"&uscita_il=lt.{urllib.parse.quote(datetime.datetime.now(roma).isoformat())}"
                                  "&select=id,versioni&order=uscita_il.desc&limit=5") or []
                ferma = next((f for f in ferme if any((v or {}).get("framework") == "Copy video" for v in (f.get("versioni") or []))), None)
                if ferma:
                    sb("PATCH", f"/rest/v1/linkedin_post?id=eq.{ferma['id']}", {"uscita_il": quando.isoformat()})
                    print(f"domande del video senza video: riproposte per {g.isoformat()}")
                    continue
            riga = {"autore": prof["utente"], "origine": "auto", "stato": "da_scrivere", "dettato": "", "uscita_il": quando.isoformat()}
            if SETTIMANA[g.weekday()] == "domande":
                riga["richiesta"] = "copy_video"   # solo le domande: Dre registra, Achille monta, Dre pubblica
            sb("POST", "/rest/v1/linkedin_post", riga)
            nuovi += 1
    print(f"post automatici da scrivere: {nuovi}")


def settimana():
    """Dre, 27/11: «ogni settimana, un giorno vedi tu, prepara i post per tutta la settimana». Si fa la domenica
    (ora di Roma), per i 7 giorni dopo; se la settimana che arriva e' gia' piena non si aggiunge niente."""
    if datetime.datetime.now(ZoneInfo("Europe/Rome")).weekday() != 6:
        print("non e' domenica: la settimana si prepara la domenica")
        return
    riempi(8)


PERSONE_AL_GIORNO = 20


def persone():
    """Per chi ha acceso le persone del giorno: quante ne mancano a 20 da fare, il mercato, la zona e le aziende gia' viste
    (mai riproporre la stessa azienda)."""
    fuori = []
    for prof in sb("GET", "/rest/v1/linkedin_profilo?persone=eq.true&select=utente,nome,mercato,zona") or []:
        u = prof["utente"]
        da_fare = sb("GET", f"/rest/v1/linkedin_persone?autore=eq.{u}&stato=eq.da_fare&select=id") or []
        viste = sb_tutte(f"/rest/v1/linkedin_persone?autore=eq.{u}&select=id,azienda")
        fuori.append({"utente": u, "nome": prof["nome"], "mercato": prof["mercato"], "zona": prof["zona"],
                      "mancano": max(0, PERSONE_AL_GIORNO - len(da_fare)), "gia_viste": sorted({v["azienda"] for v in viste})})
    print(json.dumps(fuori, ensure_ascii=False, indent=1))


RUOLI = ["impiegato ufficio traffico", "addetto inserimento ordini", "impiegata back office logistica",
         "addetto programmazione mezzi", "impiegato ufficio noleggio", "customer service ordini"]
PROVINCE = ["Treviso", "Padova", "Vicenza", "Venezia", "Verona", "Pordenone", "Udine", "Trento", "Brescia"]
AGENZIE = ("adecco", "gi group", "gigroup", "randstad", "manpower", "umana", "openjob", "synergie", "etjca", "orienta",
           "temporary", "lavoropi", "staff", "ali spa", "tempor", "hunters", "selezione", "recruiting", "headhunt", "talent",
           "jobs", "risorse", "consulenza del lavoro", "e-work", "kelly", "hays", "michael page", "page personnel",
           "agenzia", "impiegando", "gruppo importante", "azienda cliente", "importante azienda", "cercas")


def _cerca_annunci(q):
    req = urllib.request.Request(f"{URL.rstrip('/')}/functions/v1/linkedin-annunci", method="POST",
                                 data=json.dumps({"q": q}).encode(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "application/json"})
    for prova in (1, 2):   # 27/11: Google Jobs a volte va oltre i 25 secondi (502): un secondo tentativo
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r).get("lavori", [])
        except Exception as e:   # una ricerca che non risponde non ferma le altre
            if prova == 2:
                print(f"  ricerca saltata ({q}): {e}", file=sys.stderr)
    return []


def annunci(utente, quante=24):
    """Gli annunci di lavoro che descrivono un gestionale fatto a mano: ruoli x province, al massimo `quante` ricerche al
    giorno (27/11: 24, perche' due annunci su tre sono di agenzie e si scartano) (un credito SearchAPI ciascuna). Toglie agenzie, aziende senza nome e aziende gia' viste."""
    import random
    viste = {v["azienda"].lower() for v in sb_tutte(f"/rest/v1/linkedin_persone?autore=eq.{utente}&select=id,azienda")}
    coppie = [(r, p) for r in RUOLI for p in PROVINCE]
    random.Random(datetime.date.today().toordinal()).shuffle(coppie)
    trovati = {}
    for ruolo, prov in coppie[:quante]:
        for j in _cerca_annunci(f"{ruolo} {prov}"):
            az = (j.get("azienda") or "").strip()
            if not az or az.lower() in viste or any(a in az.lower() for a in AGENZIE):
                continue
            trovati.setdefault(az.lower(), {"azienda": az, "annunci": []})["annunci"].append(
                {k: j.get(k) for k in ("titolo", "luogo", "quando", "via", "link", "descrizione")})
    print(json.dumps(list(trovati.values()), ensure_ascii=False, indent=1))


def _funzione(nome, corpo, timeout=60):
    req = urllib.request.Request(f"{URL.rstrip('/')}/functions/v1/{nome}", method="POST", data=json.dumps(corpo).encode(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        return {"errore": e.read().decode()[:300]}


def note():
    """Le note chieste con «Ha risposto»: le segna in_corso e le stampa. Anche quelle rimaste in_corso da piu' di due ore
    (un giro interrotto) tornano in lista."""
    vecchie = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=2)).isoformat()
    righe = (sb("GET", "/rest/v1/linkedin_persone?nota_stato=eq.richiesta&select=*") or []) + \
            (sb("GET", f"/rest/v1/linkedin_persone?nota_stato=eq.in_corso&nota_chiesta_il=lt.{urllib.parse.quote(vecchie)}&select=*") or [])
    for r in righe:
        sb("PATCH", f"/rest/v1/linkedin_persone?id=eq.{r['id']}", {"nota_stato": "in_corso", "nota_chiesta_il": datetime.datetime.now(datetime.timezone.utc).isoformat()})
    campi = ("id", "autore", "azienda", "settore", "citta", "perche", "fonte", "segnale", "sito", "persona", "ruolo")
    print(json.dumps([{k: r.get(k) for k in campi} for r in righe], ensure_ascii=False, indent=1))


def disegno(scena, out, dre=False, stile="disegno", marchio=True):
    """--senza-marchio: per i documenti (Dre 1/12), il disegno esce senza il bollino di Studio Galilei."""
    import base64
    d = _funzione("linkedin-disegno", {"scena": scena, "dre": dre, "stile": stile, "marchio": marchio}, timeout=170)
    if not d.get("png"):
        sys.exit(f"disegno non riuscito: {d.get('errore')}")
    open(out, "wb").write(base64.b64decode(d["png"]))
    print(f"disegno salvato in {out} (spesa del mese: {d.get('spesa_mese')} $)")


def meme(modello, out, righe):
    """Un meme nei formati che esistono gia' (memegen.link, gratis): modello = id (drake, fine, gru, buzz...)."""
    import base64
    d = _funzione("linkedin-disegno", {"modello": modello, "righe": righe}, timeout=60)
    if not d.get("png"):
        sys.exit(f"meme non riuscito: {d.get('errore')}")
    open(out, "wb").write(base64.b64decode(d["png"]))
    print(f"meme salvato in {out}")


def nota_salva(id_, file_):
    r = sb("GET", f"/rest/v1/linkedin_persone?id=eq.{id_}&select=autore") or []
    if not r:
        sys.exit("riga non trovata")
    percorso = f"{r[0]['autore']}/note/{id_}.pdf"
    req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/linkedin/{percorso}", method="POST",
                                 data=open(file_, "rb").read(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "application/pdf", "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=180).read()
    sb("PATCH", f"/rest/v1/linkedin_persone?id=eq.{id_}", {"nota_stato": "pronta", "nota_file": percorso, "nota_errore": None})
    print(f"nota pronta: {percorso}")


def nota_errore(id_, perche):
    sb("PATCH", f"/rest/v1/linkedin_persone?id=eq.{id_}", {"nota_stato": "errore", "nota_errore": perche[:200]})
    print("segnata come non riuscita")



# I DOCUMENTI DEL FUNNEL EXPANDI (29/11/2026). Dre: «non appena inviamo, parte gia' la preparazione dell'analisi,
# cosi' e' pronta, visibile e scaricabile dal Desk, e dopo va inviata senza che io debba fare niente».
# Ogni persona in campagna (tabella linkedin_lead) ha il suo «Gestionale Operativo AI - <azienda>.pdf»: il terzo
# messaggio lo apre da studiogalilei.com/d/<slug>. Prima chi ha accettato, poi i voti piu' alti.
def documenti(quante=3):
    vecchie = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=2)).isoformat()
    campi = "id,profilo,nome,cognome,titolo,azienda,citta,settore,dati_azienda,slug,stato,voto"
    righe = sb("GET", "/rest/v1/linkedin_lead?documento=is.null&doc_stato=is.null&stato=in.(accettato,risposto,in_campagna)"
                      f"&slug=not.is.null&select={campi}&order=accettato_il.desc.nullslast,voto.desc&limit={int(quante)}") or []
    righe += sb("GET", f"/rest/v1/linkedin_lead?documento=is.null&doc_stato=eq.in_corso&doc_iniziato_il=lt.{urllib.parse.quote(vecchie)}"
                       f"&select={campi}&limit=2") or []
    ora = datetime.datetime.now(datetime.timezone.utc).isoformat()
    for r in righe:
        sb("PATCH", f"/rest/v1/linkedin_lead?id=eq.{r['id']}", {"doc_stato": "in_corso", "doc_iniziato_il": ora})
    print(json.dumps(righe, ensure_ascii=False, indent=1))


def documento_salva(id_, file_):
    r = sb("GET", f"/rest/v1/linkedin_lead?id=eq.{id_}&select=slug") or []
    if not r or not r[0].get("slug"):
        sys.exit("persona non trovata o senza slug")
    percorso = f"documenti/{r[0]['slug']}.pdf"
    req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/linkedin/{percorso}", method="POST",
                                 data=open(file_, "rb").read(),
                                 headers={"Authorization": "Bearer " + CHIAVE, "Content-Type": "application/pdf", "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=180).read()
    nome = os.path.basename(file_)
    campi = {"documento": percorso, "documento_nome": nome, "doc_stato": "pronto", "doc_errore": None}
    # 1/12: la taglia del progetto (piccolo, medio, strutturale) sta nel dati.json accanto al PDF e va nel Desk
    dati = os.path.join(os.path.dirname(os.path.abspath(file_)), "dati.json")
    if os.path.exists(dati):
        d = json.load(open(dati, encoding="utf-8"))
        if d.get("taglia") in ("piccolo", "medio", "strutturale"):
            campi.update(taglia=d["taglia"], taglia_perche=(d.get("taglia_perche") or "")[:300] or None)
    sb("PATCH", f"/rest/v1/linkedin_lead?id=eq.{id_}", campi)
    print(f"documento pronto: {percorso}")


def documento_errore(id_, perche):
    sb("PATCH", f"/rest/v1/linkedin_lead?id=eq.{id_}", {"doc_stato": "errore", "doc_errore": perche[:200]})


# IL FILTRO DEI LEAD NUOVI (29/11/2026). Le liste di Expandi aggiungono da sole le persone nuove alla campagna
# automatica; il primo passo della campagna le manda al nostro sistema («nuovo»). La routine le giudica una per una
# prima della visita (che arriva dopo un giorno): «si» = Expandi riceve il link del documento, «no» = la persona si
# ferma in campagna prima di qualunque richiesta.
def lead_nuovi(quanti=40):
    campi = "id,profilo,nome,cognome,titolo,azienda,citta,dati_azienda,fonte,creato_il"
    print(json.dumps(sb("GET", f"/rest/v1/linkedin_lead?stato=eq.nuovo&select={campi}&order=creato_il.asc&limit={int(quanti)}") or [],
                     ensure_ascii=False, indent=1))


def lead_giudica(id_, esito, voto, motivo, azienda=""):
    if esito not in ("si", "no"):
        sys.exit("esito: si oppure no")
    d = _funzione("expandi", {"azione": "giudica", "id": id_, "esito": esito, "voto": int(voto), "motivo": motivo,
                              "azienda": azienda}, timeout=60)
    print(json.dumps(d, ensure_ascii=False))
    if d.get("errore"):
        sys.exit(1)


# IL GUARDIANO (29/11/2026, per due settimane). Dre: «non deve fare cose, deve solo guardare che non si rompa niente,
# cosi' se si rompe qualcosa non me ne devo accorgere io». Questo comando raccoglie lo stato in un JSON: la routine del
# guardiano lo legge, decide se c'e' una tappa nuova o un guasto, e avvisa Dre. Non cambia niente.
def guardiano():
    ora = datetime.datetime.now(datetime.timezone.utc)
    q = lambda t: urllib.parse.quote(t.isoformat())
    def conta(filtro):
        req = urllib.request.Request(f"{URL.rstrip('/')}/rest/v1/linkedin_lead?{filtro}&select=id",
                                     headers={"apikey": CHIAVE, "Authorization": "Bearer " + CHIAVE, "Prefer": "count=exact", "Range": "0-0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            return int((r.headers.get("Content-Range") or "*/0").split("/")[-1] or 0)
    def http(url):
        try:
            req = urllib.request.Request(url, method="GET", headers={"User-Agent": "Mozilla/5.0 guardiano"})
            class NoRedirect(urllib.request.HTTPRedirectHandler):
                def redirect_request(self, *a, **k): return None
            try:
                with urllib.request.build_opener(NoRedirect).open(req, timeout=30) as r:
                    return r.status
            except urllib.error.HTTPError as e:
                return e.code
        except Exception as e:
            return str(e)[:80]
    post = sb("GET", "/rest/v1/linkedin_post?origine=eq.auto&select=id,uscita_il,stato,errore,pubblicato_il,foto,versioni"
                     f"&uscita_il=gte.{q(ora - datetime.timedelta(days=2))}&uscita_il=lte.{q(ora + datetime.timedelta(days=2))}&order=uscita_il") or []
    stato = {
        "adesso": ora.isoformat(),
        "post": [{"uscita_il": r["uscita_il"], "stato": r["stato"], "errore": r.get("errore"), "pubblicato_il": r.get("pubblicato_il"),
                  "immagine": bool(r.get("foto")), "tipo": ((r.get("versioni") or [{}])[0] or {}).get("framework")} for r in post],
        "post_in_ritardo": [r["uscita_il"] for r in post if r["stato"] == "programmato" and r["uscita_il"] < (ora - datetime.timedelta(minutes=45)).isoformat()],
        "primo_post_auto_pubblicato": (sb("GET", "/rest/v1/linkedin_post?origine=eq.auto&stato=eq.pubblicato&pubblicato_il=gte.2026-11-30&select=pubblicato_il,linkedin_urn&order=pubblicato_il&limit=1") or [None])[0],
        "lead": {s: conta(f"stato=eq.{s}") for s in ("nuovo", "in_campagna", "accettato", "risposto", "scartato", "errore")},
        "lead_nuovi_da_piu_di_3_ore": conta(f"stato=eq.nuovo&creato_il=lt.{q(ora - datetime.timedelta(hours=3))}"),
        "dalle_liste_automatiche": sb("GET", "/rest/v1/linkedin_lead?fonte=eq.lista%20automatica&select=nome,cognome,titolo,azienda,stato,voto,motivo,contatto_expandi,creato_il&order=creato_il.desc&limit=40") or [],
        "documenti": {"pronti": conta("doc_stato=eq.pronto"), "in_corso": conta("doc_stato=eq.in_corso"), "errore": conta("doc_stato=eq.errore"),
                      "fermi_da_piu_di_3_ore": conta(f"doc_stato=eq.in_corso&doc_iniziato_il=lt.{q(ora - datetime.timedelta(hours=3))}"),
                      "mancanti_in_campagna": conta("stato=in.(in_campagna,accettato)&documento=is.null")},
        "documenti_aperti": sb("GET", "/rest/v1/linkedin_lead?documento_aperto_il=not.is.null&select=azienda,documento_aperto_il,aperture&order=documento_aperto_il&limit=10") or [],
        "risposte": sb("GET", "/rest/v1/linkedin_lead?stato=eq.risposto&select=nome,azienda,risposto_il&order=risposto_il.desc&limit=10") or [],
        "eventi_expandi_ultimi_2_giorni": {},
        "siti": {"desk": http("https://www.studiogalilei.com/desk"), "link_documento": http("https://www.studiogalilei.com/d/prova-guardiano")},
        "gia_annunciati": [r["chiave"] for r in (sb("GET", "/rest/v1/guardiano?select=chiave") or [])],
    }
    for e in sb("GET", f"/rest/v1/expandi_eventi?ricevuto_il=gte.{q(ora - datetime.timedelta(days=2))}&select=tipo&limit=2000") or []:
        stato["eventi_expandi_ultimi_2_giorni"][e["tipo"]] = stato["eventi_expandi_ultimi_2_giorni"].get(e["tipo"], 0) + 1
    print(json.dumps(stato, ensure_ascii=False, indent=1, default=str))


def guardiano_segna(chiave, nota=""):
    sb("POST", "/rest/v1/guardiano", {"chiave": chiave, "nota": nota[:300]})
    print(f"segnato: {chiave}")

def aggiungi(utente, file_):
    righe = json.load(open(file_, encoding="utf-8"))
    messe = 0
    for r in righe:
        if not (r.get("azienda") and r.get("perche")):
            continue
        r = {k: r.get(k) for k in ("azienda", "settore", "citta", "persona", "ruolo", "profilo", "cerca", "perche", "fonte", "segnale")}
        r["segnale"] = r["segnale"] or "annuncio"
        r["autore"] = utente
        try:
            sb("POST", "/rest/v1/linkedin_persone", r)
            messe += 1
        except RuntimeError as e:
            if "duplicate" not in str(e) and "23505" not in str(e):
                raise
    print(f"aziende aggiunte: {messe} su {len(righe)}")


if __name__ == "__main__":
    a = sys.argv[1:]
    {"prendi": lambda: prendi(), "foto": lambda: foto(a[1], a[2]), "salva": lambda: salva(a[1], a[2]),
     "errore": lambda: errore(a[1], a[2]), "usati": lambda: usati(),
     "riempi": lambda: riempi(int(a[1]) if len(a) > 1 else 7), "settimana": lambda: settimana(),
     "persone": lambda: persone(), "aggiungi": lambda: aggiungi(a[1], a[2]),
     "annunci": lambda: annunci(a[1], int(a[2]) if len(a) > 2 else 24),
     "note": lambda: note(),
     "maps": lambda: print(json.dumps(_funzione("linkedin-ricerca", {"tipo": "maps", "q": a[1]}), ensure_ascii=False, indent=1)),
     "recensioni": lambda: print(json.dumps(_funzione("linkedin-ricerca", {"tipo": "recensioni", "data_id": a[1], "pagine": 2}, 120), ensure_ascii=False, indent=1)),
     "google": lambda: print(json.dumps(_funzione("linkedin-ricerca", {"tipo": "google", "q": a[1]}), ensure_ascii=False, indent=1)),
     "disegno": lambda: disegno(a[1], a[2], "--dre" in a, next((x.split("=", 1)[1] for x in a if x.startswith("--stile=")), "disegno"), "--senza-marchio" not in a),
     "meme": lambda: meme(a[1], a[2], a[3:]),
     "senza-immagine": lambda: senza_immagine(),
     "immagine": lambda: immagine(a[1], a[2]),
     "documento": lambda: documento(a[1], a[2], a[3] if len(a) > 3 else ""),
     "nota-salva": lambda: nota_salva(a[1], a[2]),
     "documenti": lambda: documenti(*(a[1:2] or [3])),
     "lead-nuovi": lambda: lead_nuovi(*(a[1:2] or [40])),
     "guardiano": lambda: guardiano(),
     "guardiano-segna": lambda: guardiano_segna(a[1], a[2] if len(a) > 2 else ""),
     "lead-giudica": lambda: lead_giudica(a[1], a[2], a[3], a[4], a[5] if len(a) > 5 else ""),
     "documento-salva": lambda: documento_salva(a[1], a[2]),
     "documento-errore": lambda: documento_errore(a[1], a[2]),
     "nota-errore": lambda: nota_errore(a[1], a[2])}[a[0]]()
