-- v131 (9/12/2026): LE NOTIFICHE DEL DESK. Dre: «calendar e' solo per i meeting»; le cose da fare
-- (chiamare, richiamare, sentire per la proposta) avvisano dal Desk: 10 minuti prima, all'ora, e
-- «Com'è andata con Nome?» dopo. Le manda la funzione desk-avvisi, che il database sveglia ogni 5 minuti.

-- i telefoni che hanno detto si' (uno per indirizzo push; ognuno vede e scrive solo i suoi)
create table if not exists public.desk_push (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  p256dh text not null,
  auth text not null,
  creato_il timestamptz not null default now()
);
alter table public.desk_push enable row level security;
drop policy if exists desk_push_miei on public.desk_push;
create policy desk_push_miei on public.desk_push for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and email = lower(auth.jwt() ->> 'email'));

-- chi del foglio (Dre, Carlo, Giacomo) e' quale account: le righe si scrivono da qui, non dal repo (e' pubblico)
create table if not exists public.desk_persone (email text primary key, chi text not null);
alter table public.desk_persone enable row level security;

-- gli avvisi gia' partiti, perche' niente arrivi due volte
create table if not exists public.desk_avvisi (chiave text primary key, inviato_il timestamptz not null default now());
alter table public.desk_avvisi enable row level security;

-- le chiavi VAPID: solo il servizio le legge (nessuna regola = nessun accesso dal Desk)
create table if not exists public.desk_segreti (nome text primary key, valore text not null);
alter table public.desk_segreti enable row level security;

-- ogni minuto (ogni 5 l'avviso arrivava fino a 4 minuti in ritardo)
select cron.unschedule(jobid) from cron.job where jobname = 'desk_avvisi';
select cron.schedule('desk_avvisi', '* * * * *', $$
  select net.http_post(
    url := 'https://tqssfcuzezlczfceqsmk.supabase.co/functions/v1/desk-avvisi',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
$$);
