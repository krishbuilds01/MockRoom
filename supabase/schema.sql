create table if not exists public.sessions (
  id text primary key,
  user_id text not null,
  user_email text,
  data jsonb not null,
  overall numeric,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_created_idx
  on public.sessions (user_id, created_at desc);

alter table public.sessions enable row level security;

-- No policies on purpose: the app reads and writes this table only from
-- server routes using the Supabase service role key, which bypasses RLS.
-- The anon and authenticated keys must never be used for this table.

-- Per-user API keys (bring your own key). key_enc holds the key encrypted
-- with AES-256-GCM on the server; plaintext keys are never stored.
create table if not exists public.user_keys (
  user_id text not null,
  provider text not null,
  key_enc text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.user_keys enable row level security;

-- Same rule as sessions: no policies, service role only, from server routes.
