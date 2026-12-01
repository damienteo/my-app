create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  slug text unique not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  cover_image_url text,
  tags text[] not null default '{}',
  reading_time_minutes integer not null default 1,
  title_en text not null,
  excerpt_en text,
  content_en text not null,
  title_jp text,
  excerpt_jp text,
  content_jp text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blog_posts_published
  on public.blog_posts (published_at desc)
  where status = 'published';

create index if not exists idx_blog_posts_tags
  on public.blog_posts using gin (tags);

create index if not exists idx_blog_posts_author_id
  on public.blog_posts (author_id);

create or replace function public.set_blog_posts_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_blog_posts_updated_at on public.blog_posts;
create trigger trg_blog_posts_updated_at
  before update on public.blog_posts
  for each row
  execute function public.set_blog_posts_updated_at();

alter table public.blog_posts enable row level security;

grant select on public.blog_posts to anon, authenticated;
grant insert, update, delete on public.blog_posts to authenticated;

create policy "Public can read published blog posts"
  on public.blog_posts for select
  to anon, authenticated
  using (status = 'published');

create policy "Authors can read own blog posts"
  on public.blog_posts for select
  to authenticated
  using ((select auth.uid()) = author_id);

create policy "Authors can insert own blog posts"
  on public.blog_posts for insert
  to authenticated
  with check ((select auth.uid()) = author_id);

create policy "Authors can update own blog posts"
  on public.blog_posts for update
  to authenticated
  using ((select auth.uid()) = author_id)
  with check ((select auth.uid()) = author_id);

create policy "Authors can delete own blog posts"
  on public.blog_posts for delete
  to authenticated
  using ((select auth.uid()) = author_id);

insert into storage.buckets (id, name, public)
values ('blog-images', 'blog-images', true)
on conflict (id) do nothing;

create policy "Public can view blog images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'blog-images');

create policy "Authenticated users can upload own blog images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'blog-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Authenticated users can update own blog images"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'blog-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'blog-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Authenticated users can delete own blog images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'blog-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
