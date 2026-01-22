-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- --------------------------------------------------------
-- 1. Pharmacies (Tenants)
-- --------------------------------------------------------
create table public.pharmacies (
  id uuid default uuid_generate_v4() primary key,
  nom text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Pharmacies
alter table public.pharmacies enable row level security;

create policy "Users can view their own pharmacy" on public.pharmacies
  for select using (
    id in (select pharmacy_id from public.profiles where id = auth.uid())
  );

create policy "Users can create pharmacy during signup" on public.pharmacies
  for insert with check (true);

-- --------------------------------------------------------
-- 2. Profiles (Users linked to Pharmacies)
-- --------------------------------------------------------
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  role text check (role in ('admin', 'staff')) default 'admin',
  full_name text,
  updated_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Profiles
alter table public.profiles enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (id = auth.uid());

create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid());

create policy "Users can insert own profile during signup" on public.profiles
  for insert with check (id = auth.uid());

-- Helper function to get current user's pharmacy_id
-- This creates a secure way to filter data by tenant
create or replace function get_my_pharmacy_id()
returns uuid as $$
  select pharmacy_id from public.profiles where id = auth.uid() limit 1;
$$ language sql stable security definer;

-- --------------------------------------------------------
-- 3. Products
-- --------------------------------------------------------
create table public.products (
  id uuid default uuid_generate_v4() primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  sku text,
  nom text not null,
  code_barres text,
  prix_achat numeric(10,2) default 0,
  prix_vente numeric(10,2) default 0,
  stock integer default 0,
  seuil_alerte integer default 5,
  expiration_date date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes
create index idx_products_pharmacy on public.products(pharmacy_id);
create index idx_products_code_barres on public.products(code_barres);
create index idx_products_expiration on public.products(expiration_date); -- Optimisation Dashboard
create index idx_products_stock on public.products(stock); -- Optimisation Dashboard

-- RLS: Products
alter table public.products enable row level security;

create policy "View pharmacy products" on public.products
  for select using (pharmacy_id = get_my_pharmacy_id());

create policy "Manage pharmacy products" on public.products
  for all using (pharmacy_id = get_my_pharmacy_id());

-- --------------------------------------------------------
-- 4. Suppliers
-- --------------------------------------------------------
create table public.suppliers (
  id uuid default uuid_generate_v4() primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  nom text not null,
  telephone text,
  email text,
  adresse text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Suppliers
alter table public.suppliers enable row level security;

create policy "View pharmacy suppliers" on public.suppliers
  for select using (pharmacy_id = get_my_pharmacy_id());

create policy "Manage pharmacy suppliers" on public.suppliers
  for all using (pharmacy_id = get_my_pharmacy_id());

-- --------------------------------------------------------
-- 5. Supplier Products (Relation)
-- --------------------------------------------------------
create table public.supplier_products (
  id uuid default uuid_generate_v4() primary key,
  supplier_id uuid references public.suppliers(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete cascade not null,
  prix_fournisseur numeric(10,2),
  delai_livraison_jours integer,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Supplier Products
alter table public.supplier_products enable row level security;

create policy "Manage supplier products" on public.supplier_products
  for all using (
    exists (
      select 1 from public.suppliers s
      where s.id = supplier_products.supplier_id
      and s.pharmacy_id = get_my_pharmacy_id()
    )
  );

-- --------------------------------------------------------
-- 6. Sales
-- --------------------------------------------------------
-- Mettre à jour la contrainte pour inclure MIXTE si elle existe déjà, sinon la créer
alter table public.sales drop constraint if exists sales_mode_paiement_check;

create table if not exists public.sales (
  id uuid default uuid_generate_v4() primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  user_id uuid references public.profiles(id), -- Changed from auth.users(id) to allow PostgREST joins
  total numeric(10,2) not null default 0,
  remise numeric(10,2) default 0,
  net_a_payer numeric(10,2) not null default 0,
  mode_paiement text check (mode_paiement in ('ESPECES', 'CARTE', 'VIREMENT', 'CHEQUE', 'MIXTE')) default 'ESPECES',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes
create index if not exists idx_sales_pharmacy on public.sales(pharmacy_id);
create index if not exists idx_sales_created_at on public.sales(created_at);

-- RLS: Sales
alter table public.sales enable row level security;

create policy "View pharmacy sales" on public.sales
  for select using (pharmacy_id = get_my_pharmacy_id());

create policy "Create pharmacy sales" on public.sales
  for insert with check (pharmacy_id = get_my_pharmacy_id());

-- --------------------------------------------------------
-- 7. Sale Items
-- --------------------------------------------------------
create table public.sale_items (
  id uuid default uuid_generate_v4() primary key,
  sale_id uuid references public.sales(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete set null,
  quantite integer not null check (quantite > 0),
  prix_unitaire numeric(10,2) not null,
  prix_achat_unitaire numeric(10,2) not null, -- Snapshot cost for profit calc
  total_ligne numeric(10,2) not null
);

-- Indexes
create index idx_sale_items_sale on public.sale_items(sale_id);
create index idx_sale_items_product on public.sale_items(product_id); -- Optimisation Dashboard

-- RLS: Sale Items
alter table public.sale_items enable row level security;

create policy "View sale items" on public.sale_items
  for select using (
    exists (
      select 1 from public.sales s
      where s.id = sale_items.sale_id
      and s.pharmacy_id = get_my_pharmacy_id()
    )
  );

create policy "Create sale items" on public.sale_items
  for insert with check (
    exists (
      select 1 from public.sales s
      where s.id = sale_items.sale_id
      and s.pharmacy_id = get_my_pharmacy_id()
    )
  );

-- --------------------------------------------------------
-- 8. Stock Movements
-- --------------------------------------------------------
create table public.stock_movements (
  id uuid default uuid_generate_v4() primary key,
  pharmacy_id uuid references public.pharmacies(id) on delete cascade not null,
  product_id uuid references public.products(id) on delete cascade not null,
  type text check (type in ('IN', 'OUT', 'ADJUST')) not null,
  quantite integer not null,
  note text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Stock Movements
alter table public.stock_movements enable row level security;

create policy "Manage stock movements" on public.stock_movements
  for all using (pharmacy_id = get_my_pharmacy_id());

-- --------------------------------------------------------
-- 9. Functions (RPC)
-- --------------------------------------------------------
create or replace function decrement_stock(row_id uuid, quantity int)
returns void as $$
begin
  update public.products
  set stock = stock - quantity
  where id = row_id;
end;
$$ language plpgsql;