-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Creates the shared table for check-ins and a public Storage bucket for attachments
-- and the Markdown "central repo" copies.

create table if not exists public.checkins (
  id           uuid primary key,
  submitted_at timestamptz not null default now(),
  data         jsonb not null
);
create index if not exists checkins_submitted_at_idx on public.checkins (submitted_at desc);

-- Lock the table down: only the server (using the secret key) can read/write.
alter table public.checkins enable row level security;

-- Auto-tracked AI usage events (sent by the company's AI platform, one row per employee per day).
create table if not exists public.usage_events (
  id       uuid primary key,
  employee text not null,
  day      date not null,
  data     jsonb not null
);
create index if not exists usage_events_day_idx on public.usage_events (day desc);
alter table public.usage_events enable row level security;

-- Make sure the server's secret key can use both tables even if "auto-expose new tables" was off.
grant all on public.checkins, public.usage_events to service_role;

-- Public bucket so attached pictures / video / audio can be shown in the dashboard.
insert into storage.buckets (id, name, public)
values ('checkin-files', 'checkin-files', true)
on conflict (id) do nothing;
