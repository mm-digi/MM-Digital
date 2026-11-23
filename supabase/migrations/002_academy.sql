-- MM Academy: who has bought what, memberships and lesson progress.
-- Course content itself lives in the repo under content/academy/.
-- Students sign up through Supabase Auth, so every row hangs off auth.users.
-- The website writes these tables with the secret key; the policies below
-- let a signed-in student read only their own rows (for the app later on).

-- One Stripe customer per student, reused for course purchases and memberships.
create table if not exists public.academy_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at timestamptz not null default now()
);

-- A course bought outright. Theirs to keep, whatever happens to a membership.
create table if not exists public.academy_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_slug text not null,
  stripe_checkout_session_id text unique,
  amount_pence integer,
  currency text not null default 'gbp',
  created_at timestamptz not null default now(),
  unique (user_id, course_slug)
);

-- A membership (Stripe subscription). While active it unlocks every course.
create table if not exists public.academy_subscriptions (
  stripe_subscription_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id text not null,
  status text not null,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists academy_subscriptions_user_idx
  on public.academy_subscriptions (user_id);

-- Lessons a student has marked as done.
create table if not exists public.academy_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  course_slug text not null,
  lesson_slug text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, course_slug, lesson_slug)
);

alter table public.academy_customers enable row level security;
alter table public.academy_purchases enable row level security;
alter table public.academy_subscriptions enable row level security;
alter table public.academy_progress enable row level security;

drop policy if exists "own customer row" on public.academy_customers;
create policy "own customer row" on public.academy_customers
  for select using (user_id = auth.uid());

drop policy if exists "own purchases" on public.academy_purchases;
create policy "own purchases" on public.academy_purchases
  for select using (user_id = auth.uid());

drop policy if exists "own subscriptions" on public.academy_subscriptions;
create policy "own subscriptions" on public.academy_subscriptions
  for select using (user_id = auth.uid());

drop policy if exists "own progress" on public.academy_progress;
create policy "own progress" on public.academy_progress
  for select using (user_id = auth.uid());
