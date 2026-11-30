-- MM Academy: free access for MM Digital clients (for example the Supercharged
-- package). Staff add a client's email; while the grant is active, the student
-- with that email can open every course. Matching by email means a grant works
-- even if the client signs up after it's added.

create table if not exists public.academy_grants (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  note text,
  granted_by text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by text
);

-- One active grant per email (case-insensitive).
create unique index if not exists academy_grants_active_email
  on public.academy_grants (lower(email))
  where revoked_at is null;

-- Only the website (secret key) reads and writes grants.
alter table public.academy_grants enable row level security;
