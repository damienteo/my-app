create table if not exists public.jp_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.jp_chapters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.jp_projects(id) on delete cascade,
  title text not null,
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.jp_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.jp_chapters(id) on delete cascade,
  page_number integer not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'error')),
  error_message text,
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists jp_projects_user_updated_idx
  on public.jp_projects (user_id, updated_at desc);

create index if not exists jp_chapters_project_order_idx
  on public.jp_chapters (project_id, order_index asc, created_at asc);

create index if not exists jp_pages_chapter_page_idx
  on public.jp_pages (chapter_id, page_number asc);

alter table public.jp_projects enable row level security;
alter table public.jp_chapters enable row level security;
alter table public.jp_pages enable row level security;

grant select, insert, update, delete on public.jp_projects to authenticated;
grant select, insert, update, delete on public.jp_chapters to authenticated;
grant select, insert, update, delete on public.jp_pages to authenticated;

-- jp_projects RLS (aal2 MFA)
create policy "MFA users can read own jp_projects"
  on public.jp_projects for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can insert own jp_projects"
  on public.jp_projects for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can update own jp_projects"
  on public.jp_projects for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can delete own jp_projects"
  on public.jp_projects for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

-- jp_chapters RLS (aal2 MFA)
create policy "MFA users can read own jp_chapters"
  on public.jp_chapters for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can insert own jp_chapters"
  on public.jp_chapters for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can update own jp_chapters"
  on public.jp_chapters for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can delete own jp_chapters"
  on public.jp_chapters for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

-- jp_pages RLS (aal2 MFA)
create policy "MFA users can read own jp_pages"
  on public.jp_pages for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can insert own jp_pages"
  on public.jp_pages for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can update own jp_pages"
  on public.jp_pages for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

create policy "MFA users can delete own jp_pages"
  on public.jp_pages for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
