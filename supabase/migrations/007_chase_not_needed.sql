-- "Chase-up not needed": emails sent on or before this moment never ask for a chase.
-- Emailing the client again starts the usual follow-up clock.
alter table public.admin_clients add column if not exists chase_cleared_at timestamptz;
