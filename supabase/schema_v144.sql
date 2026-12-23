-- 23/12/2026, Dre: «per LinkedIn disattiva il sistema». Spento = il giro linkedin_pubblica di pg_cron non e' attivo
-- (select cron.alter_job(jobid, active := false) from cron.job where jobname = 'linkedin_pubblica'), e la routine che
-- scrive i post e' in pausa. Il Desk lo chiede qui, cosi' la schermata non promette uscite che non ci sono.
create or replace function public.linkedin_acceso() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select active from cron.job where jobname = 'linkedin_pubblica'), false) $$;
revoke all on function public.linkedin_acceso() from public, anon;
grant execute on function public.linkedin_acceso() to authenticated;
