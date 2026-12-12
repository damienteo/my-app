-- Travel Map & Highlights schema (draft — apply once real Instagram export is ready)

create table if not exists public.travel_trips (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  country text not null,
  country_code text not null,
  region text,
  city text not null,
  start_date date,
  end_date date,
  notes text,
  related_post_slug text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.travel_media (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.travel_trips(id) on delete set null,
  cloudinary_public_id text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  captured_at timestamptz not null,
  country text not null,
  country_code text not null,
  region text,
  city text not null,
  landmark text not null,
  tags text[] not null default '{}',
  -- City-level normalized map percentages (0..100); never raw EXIF GPS
  pin_x double precision not null check (pin_x >= 0 and pin_x <= 100),
  pin_y double precision not null check (pin_y >= 0 and pin_y <= 100),
  japan_pin_x double precision check (
    japan_pin_x is null or (japan_pin_x >= 0 and japan_pin_x <= 100)
  ),
  japan_pin_y double precision check (
    japan_pin_y is null or (japan_pin_y >= 0 and japan_pin_y <= 100)
  ),
  notes text,
  story_title text,
  related_post_slug text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for timeline filtering, country/city grouping, tag array search, and FK joins
create index if not exists travel_media_captured_at_idx
  on public.travel_media (captured_at desc);

create index if not exists travel_media_country_city_idx
  on public.travel_media (country_code, city);

create index if not exists travel_media_tags_gin_idx
  on public.travel_media using gin (tags);

create index if not exists travel_media_trip_id_idx
  on public.travel_media (trip_id);

-- Row-Level Security: public read-only; writes strictly via service_role import scripts
alter table public.travel_trips enable row level security;
alter table public.travel_media enable row level security;

grant select on public.travel_trips to anon, authenticated;
grant select on public.travel_media to anon, authenticated;

create policy "Public can read travel trips"
  on public.travel_trips for select
  to anon, authenticated
  using (true);

create policy "Public can read travel media"
  on public.travel_media for select
  to anon, authenticated
  using (true);
