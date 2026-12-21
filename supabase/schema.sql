-- Modelo inicial de Mercurio Web. PostgreSQL/Supabase; no copia contraseñas
-- ni datos personales de la base MySQL original.
create extension if not exists pgcrypto;

create type public.guide_status as enum (
  'created', 'received', 'in_transit', 'out_for_delivery', 'delivered',
  'exception', 'returned', 'cancelled'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'operator' check (role in ('admin', 'supervisor', 'operator', 'courier', 'accounting', 'viewer')),
  agency_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agencies (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  name text not null, city text not null, address text, phone text,
  active boolean not null default true, created_at timestamptz not null default now()
);
alter table public.profiles add constraint profiles_agency_fk foreign key (agency_id) references public.agencies(id) on delete set null;

create table public.customers (
  id uuid primary key default gen_random_uuid(), code text unique,
  business_name text not null, tax_id text, contact_name text, email text,
  phone text, address text, city text, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.municipalities (
  id uuid primary key default gen_random_uuid(), code text unique,
  name text not null, department text not null, postal_code text,
  active boolean not null default true
);
create table public.zones (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  name text not null, municipality_id uuid not null references public.municipalities(id),
  active boolean not null default true
);
create table public.couriers (
  id uuid primary key default gen_random_uuid(), employee_code text unique,
  full_name text not null, phone text, agency_id uuid references public.agencies(id) on delete set null,
  active boolean not null default true, created_at timestamptz not null default now()
);

create table public.guides (
  id uuid primary key default gen_random_uuid(), guide_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  origin_agency_id uuid references public.agencies(id) on delete set null,
  destination_municipality_id uuid references public.municipalities(id) on delete set null,
  zone_id uuid references public.zones(id) on delete set null,
  recipient_name text not null, recipient_phone text, destination_address text not null,
  service_type text not null default 'parcel', piece_count integer not null default 1 check (piece_count > 0),
  declared_value numeric(14,2) not null default 0 check (declared_value >= 0), notes text,
  status public.guide_status not null default 'created',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.guide_events (
  id uuid primary key default gen_random_uuid(),
  guide_id uuid not null references public.guides(id) on delete cascade,
  status public.guide_status not null, agency_id uuid references public.agencies(id) on delete set null,
  courier_id uuid references public.couriers(id) on delete set null, description text not null,
  occurred_at timestamptz not null default now(),
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.routes (
  id uuid primary key default gen_random_uuid(), route_date date not null default current_date,
  agency_id uuid not null references public.agencies(id),
  courier_id uuid references public.couriers(id) on delete set null, name text not null,
  status text not null default 'planned' check (status in ('planned','in_progress','completed','cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.route_guides (
  route_id uuid not null references public.routes(id) on delete cascade,
  guide_id uuid not null references public.guides(id) on delete cascade,
  sequence integer not null default 0, primary key (route_id, guide_id), unique (route_id, sequence)
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(), invoice_number text not null unique,
  customer_id uuid not null references public.customers(id),
  agency_id uuid references public.agencies(id) on delete set null,
  issued_on date not null default current_date, due_on date,
  status text not null default 'draft' check (status in ('draft','issued','paid','void','overdue')),
  subtotal numeric(14,2) not null default 0, tax numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0, created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  guide_id uuid references public.guides(id) on delete set null, description text not null,
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null check (unit_price >= 0),
  line_total numeric(14,2) not null check (line_total >= 0)
);

create index guides_status_created_idx on public.guides(status, created_at desc);
create index guides_customer_idx on public.guides(customer_id, created_at desc);
create index guides_destination_idx on public.guides(destination_municipality_id, status);
create index guide_events_guide_time_idx on public.guide_events(guide_id, occurred_at desc);
create index routes_agency_date_idx on public.routes(agency_id, route_date desc);
create index invoices_customer_status_idx on public.invoices(customer_id, status, issued_on desc);

create view public.guide_status_summary with (security_invoker = true) as
  select status, count(*)::bigint as total
  from public.guides
  group by status;

create view public.guide_activity_daily with (security_invoker = true) as
  select (occurred_at at time zone 'America/Bogota')::date as activity_day,
         status, count(*)::bigint as total
  from public.guide_events
  group by 1, 2;

-- Mantiene la línea de tiempo sin depender de una segunda petición del navegador.
create or replace function public.log_guide_status_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.guide_events (guide_id, status, agency_id, description, recorded_by)
    values (new.id, new.status, new.origin_agency_id, 'Guía creada', new.created_by);
  elsif old.status is distinct from new.status then
    insert into public.guide_events (guide_id, status, agency_id, description, recorded_by)
    values (new.id, new.status, new.origin_agency_id, 'Estado actualizado', new.created_by);
  end if;
  return new;
end;
$$;
create trigger guide_status_history
  after insert or update of status on public.guides
  for each row execute function public.log_guide_status_change();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;
create trigger customers_touch_updated_at before update on public.customers
  for each row execute function public.touch_updated_at();
create trigger guides_touch_updated_at before update on public.guides
  for each row execute function public.touch_updated_at();
create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();

-- mercurio_access y mercurio_role se asignan en app_metadata desde un proceso
-- de confianza; nunca se usan claims editables de user_metadata para autorizar.
create or replace function public.has_mercurio_access()
returns boolean language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'mercurio_access')::boolean, false) $$;

alter table public.profiles enable row level security;
alter table public.agencies enable row level security;
alter table public.customers enable row level security;
alter table public.municipalities enable row level security;
alter table public.zones enable row level security;
alter table public.couriers enable row level security;
alter table public.guides enable row level security;
alter table public.guide_events enable row level security;
alter table public.routes enable row level security;
alter table public.route_guides enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;

create policy "Users can read their own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or public.has_mercurio_access());
create policy "Admins can manage profiles" on public.profiles
  for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'mercurio_role') = 'admin')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'mercurio_role') = 'admin');

do $$
declare t text;
begin
  foreach t in array array['agencies','customers','municipalities','zones','couriers','guides','guide_events','routes','route_guides','invoices','invoice_lines'] loop
    execute format('create policy %I on public.%I for all to authenticated using (public.has_mercurio_access()) with check (public.has_mercurio_access())', 'Mercurio operators access ' || t, t);
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.agencies, public.customers,
  public.municipalities, public.zones, public.couriers, public.guides, public.guide_events,
  public.routes, public.route_guides, public.invoices, public.invoice_lines to authenticated;
grant select on public.guide_status_summary to authenticated;
grant select on public.guide_activity_daily to authenticated;
grant execute on function public.has_mercurio_access() to authenticated;
revoke all on function public.has_mercurio_access() from public, anon;
revoke all on function public.log_guide_status_change() from public, anon;
revoke all on function public.touch_updated_at() from public, anon;
grant execute on function public.log_guide_status_change() to authenticated;
grant execute on function public.touch_updated_at() to authenticated;

-- Usuario administrador por defecto para Mercurio Web (idempotente)
-- Correo: admin@jojama.com | Contraseña inicial: 12345678
do $$
declare
  v_admin_id uuid;
begin
  select id into v_admin_id
  from auth.users
  where lower(email) = 'admin@jojama.com'
  limit 1;

  if v_admin_id is null then
    v_admin_id := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_admin_id,
      'authenticated',
      'authenticated',
      'admin@jojama.com',
      extensions.crypt('12345678', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"],"mercurio_access":true,"mercurio_role":"admin"}'::jsonb,
      '{"full_name":"Administrador","email_verified":true}'::jsonb,
      now(),
      now(),
      '', '', '', ''
    );

    insert into auth.identities (
      provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      v_admin_id::text,
      v_admin_id,
      jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@jojama.com', 'email_verified', true),
      'email',
      now(),
      now(),
      now()
    );
  else
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
          || '{"mercurio_access": true, "mercurio_role": "admin"}'::jsonb,
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
          || '{"full_name": "Administrador"}'::jsonb,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        updated_at = now()
    where id = v_admin_id;
  end if;

  insert into public.profiles (id, full_name, email, role, active)
  values (v_admin_id, 'Administrador', 'admin@jojama.com', 'admin', true)
  on conflict (id) do update
  set full_name = excluded.full_name,
      email = excluded.email,
      role = 'admin',
      active = true,
      updated_at = now();
end $$;

