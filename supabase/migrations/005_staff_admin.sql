-- Staff admin (/team-access/): every client in one place for the four staff.
-- Clients, the emails sent to and from them (read from each staff member's
-- connected Gmail), urgent flags and brand kits. Tasks and meetings still come
-- from Notion. Only the website (secret key) reads and writes these tables.

create table if not exists public.admin_clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- Matches a client dashboard in src/lib/clients.ts, which also links the
  -- Pixel office traffic light. Empty for clients without a dashboard.
  dashboard_slug text unique,
  status text not null default 'active' check (status in ('active', 'paused', 'lead', 'former')),
  owner_slug text check (owner_slug in ('max', 'tash', 'mariette', 'natasha')),
  -- Email domains (theirbusiness.co.uk) and full addresses (name@gmail.com)
  -- used to recognise this client's emails.
  email_match text[] not null default '{}',
  contact_name text,
  contact_email text,
  contact_phone text,
  website text,
  -- What the Notion "Client" field calls them, when it differs from the name.
  notion_name text,
  notes text not null default '',
  -- Days without a reply before a check-in is due.
  followup_days integer not null default 7 check (followup_days between 1 and 60),
  snoozed_until date,
  checked_in_at timestamptz,
  checked_in_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One row per staff mailbox. The refresh token is encrypted with AUTH_SECRET.
create table if not exists public.admin_mailboxes (
  staff_slug text primary key check (staff_slug in ('max', 'tash', 'mariette', 'natasha')),
  email text not null,
  refresh_token_enc text not null,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  -- Set to null to look back over the full window again (after client emails change).
  synced_through timestamptz,
  last_error text
);

-- Only emails to or from a known client are kept; nothing else is stored.
-- Subject and the short Gmail preview only, never the body.
create table if not exists public.admin_emails (
  id text primary key, -- staff_slug:gmail message id
  client_id uuid not null references public.admin_clients (id) on delete cascade,
  staff_slug text not null,
  thread_id text not null,
  direction text not null check (direction in ('out', 'in')),
  from_email text not null,
  to_emails text[] not null default '{}',
  subject text not null default '',
  snippet text not null default '',
  sent_at timestamptz not null
);
create index if not exists admin_emails_client_sent on public.admin_emails (client_id, sent_at desc);

create table if not exists public.admin_urgent (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.admin_clients (id) on delete cascade,
  title text not null,
  detail text not null default '',
  assignee_slug text check (assignee_slug in ('max', 'tash', 'mariette', 'natasha')),
  due_date date,
  created_by text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by text
);
create index if not exists admin_urgent_open on public.admin_urgent (created_at desc) where resolved_at is null;

-- Brand kit: colours, fonts, links and uploaded files (in the private
-- brand-kits storage bucket, which the website creates on first upload).
create table if not exists public.admin_brand_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.admin_clients (id) on delete cascade,
  kind text not null check (kind in ('colour', 'font', 'link', 'file', 'note')),
  label text not null default '',
  value text not null default '', -- hex, font name, URL or note
  file_path text,
  file_type text,
  file_size bigint,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_brand_items_client on public.admin_brand_items (client_id, kind);

alter table public.admin_clients enable row level security;
alter table public.admin_mailboxes enable row level security;
alter table public.admin_emails enable row level security;
alter table public.admin_urgent enable row level security;
alter table public.admin_brand_items enable row level security;

-- Start with the clients that already have dashboards. Email domains are added in the admin.
insert into public.admin_clients (name, dashboard_slug) values
  ('Auric Performance', 'auric-performance-dashboard'),
  ('Aspects of Oak', 'aspects-of-oak-dashboard'),
  ('BFB Carpentry', 'bfb-carpentry-dashboard'),
  ('Lost In Hound', 'lost-in-hound-dashboard'),
  ('MTD Complete', 'mtd-complete-dashboard'),
  ('Oriels Exeter', 'oriels-exeter-dashboard'),
  ('Palace Nightclub', 'palace-nightclub-dashboard'),
  ('Richard N Philip', 'richard-n-philip-dashboard'),
  ('SDR The Car Buying Service', 'sdr-the-car-buying-service-dashboard'),
  ('Yvonne Coomber Art', 'yvonne-coomber-art-dashboard'),
  ('Captrad', 'captrad-dashboard'),
  ('Vaala', 'vaala-dashboard'),
  ('Waldron’s Patisserie', 'waldrons-patisserie-dashboard'),
  ('Evolution Padel', 'evolution-padel-2'),
  ('New Reflexions', 'new-reflexions-dashboard'),
  ('Search Mortgage Solutions', 'search-mortgage-solutions-dashboard'),
  ('The Loft Hair Studio', 'the-loft-hair-studio-dashboard'),
  ('Tors Vodka', 'tors-vodka-dashboard'),
  ('Bastion', 'bastion-dashboard'),
  ('Forth', 'intentional-dating-dashboard'),
  ('My Prop Pilot', 'my-prop-pilot-dashboard'),
  ('Pebble Brook Clinic', 'pebble-brook-clinic-dashboard'),
  ('My Private GP', 'my-private-gp-dashboard')
on conflict (dashboard_slug) do nothing;
