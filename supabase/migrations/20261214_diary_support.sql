-- Add diary support without replacing or clearing existing profile data.
alter table public.user_profiles
  add column if not exists diary_pin_salt text,
  add column if not exists diary_pin_check text;

create table if not exists public.diaries (
  id text primary key,
  user_id text not null,
  "dateKey" text not null,
  iv text not null,
  ciphertext text not null,
  updated_at timestamptz not null default now()
);

create index if not exists diaries_user_date_idx
  on public.diaries (user_id, "dateKey");

grant select, insert, update, delete on table public.diaries to anon, authenticated;
alter table public.diaries enable row level security;

drop policy if exists "Users can manage their own diaries" on public.diaries;
create policy "Users can manage their own diaries" on public.diaries
  for all to authenticated
  using (auth.jwt()->>'sub' = user_id)
  with check (auth.jwt()->>'sub' = user_id);

-- Make PostgREST notice the two new profile fields immediately.
notify pgrst, 'reload schema';
