-- Sanal Mobilya Showroom: veritabanı şeması (Supabase / PostgreSQL)
-- Supabase panelinde SQL Editor'a yapıştırıp çalıştırın. Ardından seed.sql dosyasını çalıştırın.

create table if not exists categories (
  id   text primary key,
  name text not null,
  sort integer not null default 0
);

create table if not exists products (
  id               text primary key,
  category_id      text not null references categories(id),
  name             text not null,
  description      text not null default '',
  width_cm         integer not null,
  depth_cm         integer not null,
  height_cm        integer not null,
  material         text not null default '',
  price            double precision not null default 0,
  currency         text not null default 'TRY',
  model_url        text not null,           -- showroom'da kullanılan hafif model
  model_detail_url text,                    -- yakın incelemede indirilen ayrıntılı model
  cover_url        text,
  published        boolean not null default true,
  attribution      text,                    -- model kaynağı ve lisansı
  created_at       timestamptz not null default now()
);

create table if not exists product_variants (
  id              text primary key,
  product_id      text not null references products(id) on delete cascade,
  name            text not null,
  target_material text not null,            -- GLB içindeki malzeme adı
  color           text not null,            -- ana renk, #rrggbb
  sheen_color     text,                     -- kadife parlama rengi (isteğe bağlı)
  roughness       double precision,
  metalness       double precision,
  price_delta     double precision not null default 0,
  sort            integer not null default 0
);

create table if not exists product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id text not null references products(id) on delete cascade,
  url        text not null,
  sort       integer not null default 0
);

create table if not exists scene_placements (
  id         text primary key,
  product_id text not null references products(id) on delete cascade,
  x          double precision not null,     -- metre; oda merkezi (0,0)
  z          double precision not null,
  rot_y      double precision not null default 0,  -- derece
  scale      double precision not null default 1
);

-- Kullanıcı profilleri: auth.users ile bire bir; rol 'user' veya 'admin'
create table if not exists profiles (
  id   uuid primary key references auth.users(id) on delete cascade,
  name text,
  role text not null default 'user' check (role in ('user', 'admin'))
);

-- Hesaba bağlı koleksiyon (uygulama şu an koleksiyonu tarayıcıda tutar; tablo hesap eşitlemesi için hazırdır)
create table if not exists collection_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  product_id text not null references products(id) on delete cascade,
  variant_id text references product_variants(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists quote_requests (
  id         uuid primary key,              -- istemcide üretilir
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 160),
  phone      text not null default '',
  note       text not null default '' check (char_length(note) <= 1000),
  status     text not null default 'yeni' check (status in ('yeni', 'yanitlandi', 'kapandi')),
  created_at timestamptz not null default now()
);

create table if not exists quote_request_items (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references quote_requests(id) on delete cascade,
  product_id text not null references products(id),
  variant_id text references product_variants(id) on delete set null,
  qty        integer not null default 1 check (qty between 1 and 99)
);

-- Yeni kayıt olan kullanıcıya profil satırı aç
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name) values (new.id, new.raw_user_meta_data->>'name') on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ------------------------------------------------------------ satır düzeyi güvenlik
alter table categories          enable row level security;
alter table products            enable row level security;
alter table product_variants    enable row level security;
alter table product_images      enable row level security;
alter table scene_placements    enable row level security;
alter table profiles            enable row level security;
alter table collection_items    enable row level security;
alter table quote_requests      enable row level security;
alter table quote_request_items enable row level security;

-- Katalog: herkes okur, yalnızca yönetici yazar
do $$
declare t text;
begin
  foreach t in array array['categories','products','product_variants','product_images','scene_placements'] loop
    execute format('drop policy if exists "herkes okur" on %I', t);
    execute format('create policy "herkes okur" on %I for select using (true)', t);
    execute format('drop policy if exists "yonetici yazar" on %I', t);
    execute format('create policy "yonetici yazar" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

drop policy if exists "kendi profili" on profiles;
create policy "kendi profili" on profiles for select using (id = auth.uid() or is_admin());

drop policy if exists "kendi koleksiyonu" on collection_items;
create policy "kendi koleksiyonu" on collection_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Teklif talebi: herkes oluşturur; yalnızca yönetici görür ve günceller
drop policy if exists "herkes talep olusturur" on quote_requests;
create policy "herkes talep olusturur" on quote_requests for insert with check (status = 'yeni');
drop policy if exists "yonetici talepleri yonetir" on quote_requests;
create policy "yonetici talepleri yonetir" on quote_requests for all using (is_admin()) with check (is_admin());
drop policy if exists "herkes talep satiri ekler" on quote_request_items;
create policy "herkes talep satiri ekler" on quote_request_items for insert with check (true);
drop policy if exists "yonetici talep satirlarini gorur" on quote_request_items;
create policy "yonetici talep satirlarini gorur" on quote_request_items for select using (is_admin());

-- ------------------------------------------------------------ dosya depolama
insert into storage.buckets (id, name, public) values ('assets', 'assets', true) on conflict (id) do nothing;
drop policy if exists "assets herkes okur" on storage.objects;
create policy "assets herkes okur" on storage.objects for select using (bucket_id = 'assets');
drop policy if exists "assets yonetici yazar" on storage.objects;
create policy "assets yonetici yazar" on storage.objects for insert with check (bucket_id = 'assets' and is_admin());

-- İlk yöneticiyi atamak için (Authentication > Users altında kullanıcıyı oluşturduktan sonra):
--   update profiles set role = 'admin' where id = (select id from auth.users where email = 'siz@ornek.com');
