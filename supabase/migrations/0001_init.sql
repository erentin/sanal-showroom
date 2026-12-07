-- FORMA sanal showroom: veritabanı şeması (Supabase / PostgreSQL)
-- Çalıştırma: Supabase panelinde SQL Editor'a yapıştırın, ardından supabase/seed.sql dosyasını çalıştırın.
-- Bu şema yazıldığı ortamda gerçek bir Supabase projesine karşı çalıştırılmadı (bkz. docs/LIMITATIONS.md).

-- ------------------------------------------------------------ kullanıcılar ve roller
create table if not exists profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text,
  role       text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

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

-- ------------------------------------------------------------ katalog
create table if not exists categories (
  id   text primary key,
  name text not null,
  sort integer not null default 0
);

create table if not exists products (
  id               text primary key,
  sku              text not null unique,
  category_id      text not null references categories(id),
  collection       text not null,
  name             text not null,
  description      text not null default '',
  width_cm         integer not null check (width_cm > 0),
  depth_cm         integer not null check (depth_cm > 0),
  height_cm        integer not null check (height_cm > 0),
  material         text not null default '',
  price            numeric(12,2) not null default 0 check (price >= 0),
  currency         text not null default 'TRY',
  model_url        text not null,            -- showroom'da kullanılan hafif model (ProductAssets)
  model_detail_url text,                     -- inceleme stüdyosunda indirilen ayrıntılı model
  -- ProductMaterials + ProductVariants: malzeme bölgeleri ve seçenekleri.
  -- [{id, name, materials:[GLB malzeme adları], options:[{id, name, mode, color, sheen_color, roughness, metalness, price_delta}]}]
  material_zones   jsonb not null default '[]'::jsonb,
  published        boolean not null default true,
  attribution      text,                     -- 3B model kaynağı, yazarı ve lisansı
  created_at       timestamptz not null default now()
);
create index if not exists products_collection_idx on products (collection);
create index if not exists products_category_idx on products (category_id);

-- ------------------------------------------------------------ showroom
create table if not exists showrooms (
  id   text primary key,
  name text not null
);
insert into showrooms (id, name) values ('forma-ana', 'FORMA Ana Showroom') on conflict do nothing;

-- Bölümler. Mimari geometri kodda tanımlıdır (src/showroom/plan.ts); bu tablo yerleşimleri gruplamak,
-- bölüm adlarını ve kamera başlangıç / navigasyon noktalarını veri olarak tutmak içindir.
create table if not exists showroom_zones (
  id          text primary key,
  showroom_id text not null references showrooms(id) on delete cascade default 'forma-ana',
  name        text not null,
  blurb       text not null default '',
  rects       jsonb not null,                -- [[x0, z0, x1, z1], ...] metre
  cam_x       double precision not null,     -- NavigationPoints: bölüme geçişte kamera noktası
  cam_z       double precision not null,
  look_x      double precision not null,
  look_z      double precision not null,
  sort        integer not null default 0
);

create table if not exists product_placements (
  id         text primary key,
  product_id text not null references products(id) on delete cascade,
  zone_id    text not null references showroom_zones(id),
  x          double precision not null,      -- metre; bina merkezi (0,0), +X doğu, +Z güney
  y          double precision not null default 0,
  z          double precision not null,
  rot_y      double precision not null default 0,   -- derece
  scale      double precision not null default 1 check (scale > 0)
);
create index if not exists placements_product_idx on product_placements (product_id);

-- Satışta olmayan dekor nesneleri ürünlerden ayrı tutulur
create table if not exists decor_placements (
  id        text primary key,
  asset_id  text not null,
  model_url text not null,
  zone_id   text not null references showroom_zones(id),
  x         double precision not null,
  y         double precision not null default 0,
  z         double precision not null,
  rot_y     double precision not null default 0,
  scale     double precision not null default 1
);

create table if not exists employees (
  id       text primary key,
  name     text not null,
  role     text not null,
  zone_id  text not null references showroom_zones(id),
  x        double precision not null,
  z        double precision not null,
  rot_y    double precision not null default 0,
  greeting text not null default ''
);

-- ------------------------------------------------------------ kişisel koleksiyonlar
create table if not exists collections (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create table if not exists collection_items (
  id            uuid primary key default gen_random_uuid(),
  collection_id uuid not null references collections(id) on delete cascade,
  product_id    text not null references products(id) on delete cascade,
  config        jsonb not null default '{}'::jsonb,   -- {bölge kimliği: seçenek kimliği}
  note          text not null default '' check (char_length(note) <= 200),
  qty           integer not null default 1 check (qty between 1 and 99)
);

-- ------------------------------------------------------------ teklif talepleri
create table if not exists quote_requests (
  id         uuid primary key,               -- istemcide üretilir
  number     text not null unique,           -- FRM-YYAAGG-XXXX
  user_id    uuid references auth.users(id) on delete set null,
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 160),
  phone      text not null default '' check (char_length(phone) <= 30),
  note       text not null default '' check (char_length(note) <= 1000),
  status     text not null default 'yeni' check (status in ('yeni', 'yanitlandi', 'kapandi')),
  admin_note text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists quote_request_items (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references quote_requests(id) on delete cascade,
  product_id   text not null references products(id),
  config       jsonb not null default '{}'::jsonb,
  config_label text not null default '',     -- talep anındaki seçimlerin okunur özeti
  unit_price   numeric(12,2) not null check (unit_price >= 0),
  qty          integer not null default 1 check (qty between 1 and 99)
);

-- ------------------------------------------------------------ satır düzeyi güvenlik
alter table profiles            enable row level security;
alter table categories          enable row level security;
alter table products            enable row level security;
alter table showrooms           enable row level security;
alter table showroom_zones      enable row level security;
alter table product_placements  enable row level security;
alter table decor_placements    enable row level security;
alter table employees           enable row level security;
alter table collections         enable row level security;
alter table collection_items    enable row level security;
alter table quote_requests      enable row level security;
alter table quote_request_items enable row level security;

-- Katalog ve showroom verisi: herkes okur, yalnızca yönetici yazar
do $$
declare t text;
begin
  foreach t in array array['categories','products','showrooms','showroom_zones','product_placements','decor_placements','employees'] loop
    execute format('drop policy if exists "herkes okur" on %I', t);
    execute format('create policy "herkes okur" on %I for select using (true)', t);
    execute format('drop policy if exists "yonetici yazar" on %I', t);
    execute format('create policy "yonetici yazar" on %I for all using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

drop policy if exists "kendi profili" on profiles;
create policy "kendi profili" on profiles for select using (id = auth.uid() or is_admin());

-- Koleksiyonlar: yalnızca sahibi görür ve değiştirir
drop policy if exists "kendi koleksiyonlari" on collections;
create policy "kendi koleksiyonlari" on collections for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "kendi koleksiyon kalemleri" on collection_items;
create policy "kendi koleksiyon kalemleri" on collection_items for all
  using (exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid()))
  with check (exists (select 1 from collections c where c.id = collection_id and c.user_id = auth.uid()));

-- Teklif talepleri: herkes oluşturabilir (yalnızca "yeni" durumda, yönetici notu olmadan);
-- yalnızca yönetici okur ve günceller. Anonim kullanıcı kendi talebini geri okuyamaz.
drop policy if exists "herkes talep olusturur" on quote_requests;
create policy "herkes talep olusturur" on quote_requests for insert
  with check (status = 'yeni' and admin_note = '' and (user_id is null or user_id = auth.uid()));
drop policy if exists "yonetici talepleri yonetir" on quote_requests;
create policy "yonetici talepleri yonetir" on quote_requests for all using (is_admin()) with check (is_admin());
drop policy if exists "herkes talep kalemi ekler" on quote_request_items;
create policy "herkes talep kalemi ekler" on quote_request_items for insert with check (true);
drop policy if exists "yonetici talep kalemlerini gorur" on quote_request_items;
create policy "yonetici talep kalemlerini gorur" on quote_request_items for select using (is_admin());

-- ------------------------------------------------------------ dosya depolama (ProductAssets)
insert into storage.buckets (id, name, public) values ('assets', 'assets', true) on conflict (id) do nothing;
drop policy if exists "assets herkes okur" on storage.objects;
create policy "assets herkes okur" on storage.objects for select using (bucket_id = 'assets');
drop policy if exists "assets yonetici yazar" on storage.objects;
create policy "assets yonetici yazar" on storage.objects for insert with check (bucket_id = 'assets' and is_admin());
drop policy if exists "assets yonetici siler" on storage.objects;
create policy "assets yonetici siler" on storage.objects for delete using (bucket_id = 'assets' and is_admin());

-- İlk yöneticiyi atamak için (Authentication > Users altında kullanıcıyı oluşturduktan sonra):
--   update profiles set role = 'admin' where id = (select id from auth.users where email = 'siz@ornek.com');
