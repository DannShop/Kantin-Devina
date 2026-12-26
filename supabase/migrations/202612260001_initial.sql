begin;

create schema kantin_private;
revoke all on schema kantin_private from public, anon, authenticated;

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text check (full_name is null or char_length(full_name) <= 120),
    role text not null default 'viewer' check (role in ('viewer', 'admin')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.menu_categories (
    id uuid primary key default gen_random_uuid(),
    name text not null check (char_length(btrim(name)) between 1 and 120),
    slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    sort_order integer not null default 0 check (sort_order >= 0),
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.menus (
    id uuid primary key default gen_random_uuid(),
    category_id uuid not null references public.menu_categories(id) on delete restrict,
    name text not null check (char_length(btrim(name)) between 1 and 120),
    slug text not null unique check (char_length(slug) <= 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    description text check (char_length(description) <= 1200),
    image_path text unique check (image_path ~ '^menus/[0-9a-f-]{36}\.(jpg|png|webp)$'),
    price numeric(12, 2),
    price_type text not null default 'variable' check (price_type in ('fixed', 'variable', 'contact')),
    is_available boolean not null default true,
    sort_order integer not null default 0 check (sort_order >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint menu_price_matches_type check (
        (price_type = 'fixed' and price is not null and price between 0 and 9999999999.99)
        or (price_type in ('variable', 'contact') and price is null)
    )
);

create index menus_category_id_idx on public.menus(category_id);

create table public.banners (
    id uuid primary key default gen_random_uuid(),
    title text not null check (char_length(btrim(title)) between 1 and 120),
    subtitle text not null check (char_length(btrim(subtitle)) between 1 and 1200),
    image_path text unique check (image_path ~ '^banners/[0-9a-f-]{36}\.(jpg|png|webp)$'),
    cta_label text check (char_length(btrim(cta_label)) between 1 and 80),
    cta_url text check (char_length(cta_url) <= 2048 and cta_url ~* '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$'),
    is_active boolean not null default false,
    start_at timestamptz,
    end_at timestamptz,
    sort_order integer not null default 0 check (sort_order >= 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint banner_cta_pair check ((cta_label is null) = (cta_url is null)),
    constraint banner_schedule_order check (start_at is null or end_at is null or start_at < end_at)
);

create table public.site_settings (
    id uuid primary key default '00000000-0000-4000-8000-000000000001'
        check (id = '00000000-0000-4000-8000-000000000001'),
    business_name text not null check (char_length(btrim(business_name)) between 1 and 120),
    tagline text not null check (char_length(btrim(tagline)) between 1 and 180),
    about_description text not null check (char_length(btrim(about_description)) between 1 and 2000),
    address text not null check (char_length(btrim(address)) between 1 and 600),
    opening_hours jsonb not null check (
        jsonb_typeof(opening_hours) = 'object'
        and opening_hours ? 'display'
        and jsonb_typeof(opening_hours->'display') = 'string'
        and char_length(btrim(opening_hours->>'display')) between 1 and 250
    ),
    instagram_url text check (char_length(instagram_url) <= 2048 and instagram_url ~* '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$'),
    whatsapp_number text check (whatsapp_number ~ '^[1-9][0-9]{7,14}$'),
    google_maps_url text check (char_length(google_maps_url) <= 2048 and google_maps_url ~* '^https://[^/@?#[:space:]]+([/?#][^[:space:]]*)?$'),
    updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menus enable row level security;
alter table public.banners enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.profiles, public.menu_categories, public.menus, public.banners, public.site_settings
    from public, anon, authenticated;
grant select (id, role) on public.profiles to authenticated;
grant select on public.menu_categories, public.menus, public.banners, public.site_settings to anon, authenticated;
grant insert, update, delete on public.menu_categories, public.menus, public.banners to authenticated;
grant insert, update on public.site_settings to authenticated;

create function kantin_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'admin'
    );
$$;

revoke all on function kantin_private.is_admin() from public, anon, authenticated;
grant usage on schema kantin_private to authenticated;
grant execute on function kantin_private.is_admin() to authenticated;

create function kantin_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := greatest(clock_timestamp(), old.updated_at + interval '1 microsecond');
    return new;
end;
$$;

revoke all on function kantin_private.touch_updated_at() from public, anon, authenticated;

create trigger profiles_touch before update on public.profiles
    for each row execute function kantin_private.touch_updated_at();
create trigger categories_touch before update on public.menu_categories
    for each row execute function kantin_private.touch_updated_at();
create trigger menus_touch before update on public.menus
    for each row execute function kantin_private.touch_updated_at();
create trigger banners_touch before update on public.banners
    for each row execute function kantin_private.touch_updated_at();
create trigger settings_touch before update on public.site_settings
    for each row execute function kantin_private.touch_updated_at();

create policy profiles_own_role_read on public.profiles for select to authenticated
    using (id = (select auth.uid()));

create policy categories_public_read on public.menu_categories for select to anon, authenticated
    using (is_active);
create policy menus_public_read on public.menus for select to anon, authenticated
    using (exists (
        select 1 from public.menu_categories as category
        where category.id = menus.category_id and category.is_active
    ));
create policy banners_public_read on public.banners for select to anon, authenticated
    using (is_active
        and (start_at is null or start_at <= now())
        and (end_at is null or end_at > now()));
create policy settings_public_read on public.site_settings for select to anon, authenticated
    using (true);

create policy categories_admin_manage on public.menu_categories for all to authenticated
    using ((select kantin_private.is_admin())) with check ((select kantin_private.is_admin()));
create policy menus_admin_manage on public.menus for all to authenticated
    using ((select kantin_private.is_admin())) with check ((select kantin_private.is_admin()));
create policy banners_admin_manage on public.banners for all to authenticated
    using ((select kantin_private.is_admin())) with check ((select kantin_private.is_admin()));
create policy settings_admin_insert on public.site_settings for insert to authenticated
    with check ((select kantin_private.is_admin()));
create policy settings_admin_update on public.site_settings for update to authenticated
    using ((select kantin_private.is_admin())) with check ((select kantin_private.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kantin-media', 'kantin-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- Public downloads use the bucket's public URL. Listing and writes need admin access.
-- The CMS replaces an image with a new path and then removes the old object.
create policy kantin_media_admin_read on storage.objects for select to authenticated
    using (bucket_id = 'kantin-media'
        and name ~ '^(menus|banners)/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and (select kantin_private.is_admin()));
create policy kantin_media_admin_upload on storage.objects for insert to authenticated
    with check (bucket_id = 'kantin-media'
        and name ~ '^(menus|banners)/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and (select kantin_private.is_admin()));
create policy kantin_media_admin_delete on storage.objects for delete to authenticated
    using (bucket_id = 'kantin-media'
        and name ~ '^(menus|banners)/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and (select kantin_private.is_admin()));

insert into public.site_settings (business_name, tagline, about_description, address, opening_hours)
values (
    'Kantin Devina',
    'Makan Enak, Hemat, dan Bebas Pilih.',
    'Kantin Devina adalah kantin prasmanan di Pontianak Selatan dengan pilihan lauk dan porsi sesuai selera.',
    'Jl. Letjen Soeprapto No. 19, RT 03/RW 34, Kelurahan Benua Melayu Darat, Kecamatan Pontianak Selatan, Kota Pontianak, Kalimantan Barat 78122',
    '{"display":"06.00–22.00 WIB"}'
);

commit;
