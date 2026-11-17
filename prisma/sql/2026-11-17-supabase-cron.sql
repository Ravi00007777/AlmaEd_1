-- The site's scheduled jobs, run by Supabase itself (pg_cron + pg_net), so they don't depend on
-- GitHub's throttled schedule or on the owner's Mac being awake. Run once in Supabase with
-- <CRON_SECRET> replaced by the real secret (it is in ~/almaed/.env; never commit it). Re-running
-- updates the jobs in place (same names). The WhatsApp relay still calls the reminder route too;
-- every send is claimed first, so two callers never send twice.
--   almaed-class-alerts     every 5 minutes  /api/cron/class-alerts
--   almaed-class-reminders  every 5 minutes  /api/cron/class-reminders (relay's route: only called)
--   almaed-last-call        every minute     /api/cron/class-reminders?only=last-call
-- See runs: select * from cron.job_run_details order by start_time desc limit 20;
-- Answers: select status_code, created from net._http_response order by created desc limit 20;
-- Stop one: select cron.unschedule('almaed-last-call');
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.schedule('almaed-class-alerts', '*/5 * * * *', $$
  select net.http_get(url := 'https://alma-ed-1.vercel.app/api/cron/class-alerts',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'), timeout_milliseconds := 60000)
$$);
select cron.schedule('almaed-class-reminders', '2-59/5 * * * *', $$
  select net.http_get(url := 'https://alma-ed-1.vercel.app/api/cron/class-reminders',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'), timeout_milliseconds := 60000)
$$);
select cron.schedule('almaed-last-call', '* * * * *', $$
  select net.http_get(url := 'https://alma-ed-1.vercel.app/api/cron/class-reminders?only=last-call',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'), timeout_milliseconds := 30000)
$$);
