-- LA TAGLIA DEL PROGETTO (1/12/2026). Dre: bandi e agevolazioni solo per i progetti strutturali, sopra circa 20.000 euro.
-- La routine scrive nel dati.json di ogni documento la taglia (piccolo, medio, strutturale) e il motivo in una frase;
-- documento-salva la copia qui, e il Desk la mostra accanto alla persona, cosi' prima della call si sa con chi si parla.
alter table linkedin_lead add column if not exists taglia text check (taglia in ('piccolo', 'medio', 'strutturale'));
alter table linkedin_lead add column if not exists taglia_perche text;
