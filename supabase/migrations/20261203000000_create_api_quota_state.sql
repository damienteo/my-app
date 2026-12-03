create table if not exists public.api_quota_state (
  key text primary key,
  fallback_until timestamptz not null,
  reason text not null,
  updated_at timestamptz not null default now()
);

alter table public.api_quota_state enable row level security;

grant select, insert, update on public.api_quota_state to authenticated;

create policy "MFA users can read quota state"
  on public.api_quota_state for select
  to authenticated
  using (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can insert quota state"
  on public.api_quota_state for insert
  to authenticated
  with check (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can update quota state"
  on public.api_quota_state for update
  to authenticated
  using (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
