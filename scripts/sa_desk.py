#!/usr/bin/env python3
"""IL SALES ASSISTANT DEL DESK, il lato della routine (10/12/2026).

Dre scrive nella zona S.A. del Desk (#/d/sa), anche con documenti allegati: la riga entra in `desk_sa` (da «dre»,
stato «nuovo»). La routine «Desk: Sales Assistant» (Claude Code in cloud, sull'abbonamento di Dre) usa questo script:

  python3 scripts/sa_desk.py prendi                 # i messaggi nuovi (li segna «in_corso») e gli ultimi scambi, JSON
  python3 scripts/sa_desk.py allegati <id> <cartella>   # scarica i file del messaggio, stampa i percorsi
  python3 scripts/sa_desk.py rispondi <id> <file.txt>   # la risposta va nella zona S.A., il messaggio diventa «fatto»
  python3 scripts/sa_desk.py errore <id> "perche'"      # risposta di errore, il messaggio diventa «errore»
  python3 scripts/sa_desk.py foglio '<json>'            # il foglio dei lead Touris: {"azione":"lista"} oppure
                                                        # {"azione":"aggiorna","id":"<email>","campi":{...}}

I campi che si possono aggiornare nel foglio: stato, data (ISO con l'ora di Roma, «2026-12-14T15:00:00+01:00»), chi, note, perso, sito,
profilo («Azienda in breve»), domande («Domande su misura»: prendono il posto delle domande standard nella scheda della
call). Il calendario Desk si rifà da solo dal foglio entro 10 minuti.

I testi dei messaggi non vanno mai nel repository (e' pubblico): stanno solo nel database.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

from stanza import CHIAVE, URL, sb


def prendi():
    nuovi = sb("GET", "/rest/v1/desk_sa?da=eq.dre&stato=eq.nuovo&order=creato.asc&select=id,creato,testo,allegati") or []
    presi = []
    for r in nuovi:
        # si segna solo se e' ancora nuovo: due giri insieme non fanno la stessa cosa
        ok = sb("PATCH", f"/rest/v1/desk_sa?id=eq.{r['id']}&stato=eq.nuovo", {"stato": "in_corso"},
                {"Prefer": "return=representation"})
        if ok:
            presi.append(r)
    prima = sb("GET", "/rest/v1/desk_sa?order=creato.desc&limit=16&select=creato,da,testo,allegati,stato") or []
    print(json.dumps({"presi": presi, "scambi_recenti": list(reversed(prima))}, ensure_ascii=False, indent=1))


def allegati(id_, cartella):
    r = sb("GET", f"/rest/v1/desk_sa?id=eq.{id_}&select=allegati")
    os.makedirs(cartella, exist_ok=True)
    for a in (r[0]["allegati"] if r else []):
        dove = os.path.join(cartella, os.path.basename(a["nome"]) or "file")
        req = urllib.request.Request(f"{URL.rstrip('/')}/storage/v1/object/sa/{urllib.parse.quote(a['percorso'])}",
                                     headers={"apikey": CHIAVE, "Authorization": "Bearer " + CHIAVE})
        with urllib.request.urlopen(req, timeout=120) as f, open(dove, "wb") as out:
            out.write(f.read())
        print(dove)


def _risposta(id_, testo, stato):
    sb("POST", "/rest/v1/desk_sa", {"da": "sa", "testo": testo.strip(), "stato": "fatto"})
    sb("PATCH", f"/rest/v1/desk_sa?id=eq.{id_}", {"stato": stato})
    print("ok")


def foglio(corpo):
    # passa dalla funzione desk-foglio: l'indirizzo dello script del foglio resta nei segreti di Supabase
    json.loads(corpo)
    req = urllib.request.Request(f"{URL.rstrip('/')}/functions/v1/desk-foglio", data=corpo.encode("utf-8"),
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer " + CHIAVE})
    with urllib.request.urlopen(req, timeout=70) as f:
        print(f.read().decode("utf-8"))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["prendi"]:
        prendi()
    elif a[:1] == ["allegati"] and len(a) == 3:
        allegati(a[1], a[2])
    elif a[:1] == ["rispondi"] and len(a) == 3:
        _risposta(a[1], open(a[2], encoding="utf-8").read(), "fatto")
    elif a[:1] == ["errore"] and len(a) == 3:
        _risposta(a[1], a[2], "errore")
    elif a[:1] == ["foglio"] and len(a) == 2:
        foglio(a[1])
    else:
        sys.exit(__doc__)
