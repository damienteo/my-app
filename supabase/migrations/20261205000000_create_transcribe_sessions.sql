create table if not exists public.transcribe_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  entries jsonb not null default '[]'::jsonb,
  doc_id text,
  doc_url text,
  vocab_items jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transcribe_sessions_user_updated_idx
  on public.transcribe_sessions (user_id, updated_at desc);

alter table public.transcribe_sessions enable row level security;

grant select, insert, update, delete on public.transcribe_sessions to authenticated;

create policy "MFA users can read own transcribe sessions"
  on public.transcribe_sessions for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can insert own transcribe sessions"
  on public.transcribe_sessions for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can update own transcribe sessions"
  on public.transcribe_sessions for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can delete own transcribe sessions"
  on public.transcribe_sessions for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
