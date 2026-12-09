-- Team HQ's own meetings, added on the dashboard (not from Notion).
create table if not exists public.admin_meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_id uuid references public.admin_clients (id) on delete set null,
  meeting_date date not null,
  start_time text, -- "14:30", or null for all day
  location text not null default '',
  attendees text[] not null default '{}', -- staff slugs: max, tash, mariette, natasha
  notes text not null default '',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_meetings_date on public.admin_meetings (meeting_date);

-- Only the website's server (service role) reads and writes it.
alter table public.admin_meetings enable row level security;
