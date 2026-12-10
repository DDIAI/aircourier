-- Scheduled jobs. Requires the pg_cron and pg_net extensions (enable them in the Supabase dashboard)
-- and two Vault secrets: 'project_url' and 'service_role_key'.
-- Guarded so the migration is a no-op where pg_cron isn't available (local tests).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;

    -- Hourly: pay travellers whose delivery window passed without a dispute.
    perform cron.schedule('release-payouts', '0 * * * *', $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/release-payouts',
        headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'),
                                      'Content-Type', 'application/json'),
        body := '{}'::jsonb)
    $job$);

    -- Daily: reveal reviews still waiting for the other side after 14 days.
    perform cron.schedule('reveal-reviews', '15 3 * * *', $job$
      select public.reveal_reviews(r.order_id)
      from (select distinct order_id from public.reviews
            where not revealed and created_at < now() - interval '14 days') r
    $job$);
  end if;
end $$;
