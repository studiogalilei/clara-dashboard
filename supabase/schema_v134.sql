-- 10/12/2026, Dre: chi e' l'azienda del lead e quanto fattura, in cima alla scheda della call.
-- desk_aziende ricorda le ricerche fatte (una per lead); la funzione desk-aziende gira ogni 5 minuti.
create table if not exists public.desk_aziende (id text primary key, testo text not null, dati jsonb, cercata_il timestamptz not null default now());
alter table public.desk_aziende enable row level security;

select cron.unschedule(jobid) from cron.job where jobname = 'desk_aziende';
select cron.schedule('desk_aziende', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://tqssfcuzezlczfceqsmk.supabase.co/functions/v1/desk-aziende',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000)
$$);
