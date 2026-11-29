-- v129 (29/11/2026): il funnel LinkedIn con Expandi.
-- expandi_eventi: tutto quello che Expandi manda (liste spinte, accettazioni, risposte), com'e' arrivato.
-- linkedin_lead: una riga per persona, dal momento in cui entra a quando risponde o esce.
create table if not exists expandi_eventi (
  id bigint generated always as identity primary key,
  ricevuto_il timestamptz not null default now(),
  tipo text,
  profilo text,
  dati jsonb not null
);
create index if not exists expandi_eventi_profilo on expandi_eventi (profilo);
alter table expandi_eventi enable row level security;

create table if not exists linkedin_lead (
  id uuid primary key default gen_random_uuid(),
  creato_il timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  profilo text not null unique,          -- link del profilo LinkedIn, normalizzato
  nome text, cognome text, titolo text, azienda text, citta text,
  fonte text,                            -- ricerca, post:<link>, pagina:<nome>, segnale
  voto int,                              -- fit 1-10
  motivo text,                           -- perche' il voto
  settore text, difficolta1 text, difficolta2 text,   -- le frasi del secondo messaggio
  slug text unique,                      -- il documento: studiogalilei.com/d/<slug>
  stato text not null default 'nuovo',   -- nuovo, scartato, in_campagna, accettato, risposto, finito, errore
  contatto_expandi text,                 -- id del contatto in campagna (per mettere in pausa)
  accettato_il timestamptz, risposto_il timestamptz, ultima_risposta text,
  documento text, documento_aperto_il timestamptz
);
create index if not exists linkedin_lead_stato on linkedin_lead (stato);
alter table linkedin_lead enable row level security;
-- il Desk legge (solo chi e' dentro); scrivono funzioni e routine con la chiave di servizio
drop policy if exists linkedin_lead_leggi on linkedin_lead;
create policy linkedin_lead_leggi on linkedin_lead for select to authenticated using (true);
alter table linkedin_lead add column if not exists dati_azienda jsonb;  -- sito, settori, dipendenti dall'export di Expandi
-- i documenti per chi e' in campagna: si preparano da soli, il Desk li mostra e li scarica
alter table linkedin_lead add column if not exists doc_stato text;          -- in_corso, pronto, errore
alter table linkedin_lead add column if not exists doc_iniziato_il timestamptz;
alter table linkedin_lead add column if not exists doc_errore text;
alter table linkedin_lead add column if not exists documento_nome text;
alter table linkedin_lead add column if not exists aperture int not null default 0;
drop policy if exists "linkedin documenti: chi e' dentro legge" on storage.objects; create policy "linkedin documenti: chi e' dentro legge" on storage.objects for select to authenticated using (bucket_id = 'linkedin' and (storage.foldername(name))[1] = 'documenti');
-- il guardiano delle prime due settimane: le tappe gia' annunciate a Dre e i guasti gia' segnalati (per non ripetere)
create table if not exists guardiano (chiave text primary key, quando timestamptz not null default now(), nota text);
alter table guardiano enable row level security;
