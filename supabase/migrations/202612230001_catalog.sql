alter table public.products
  add column product_kind text check (product_kind in ('personalized_mug', 'gift_kit', 'corporate_kit')),
  add column compare_at_price_cents integer,
  add column art_required boolean not null default false;

-- Existing products have no type or art associations; preserve them as drafts.
update public.products set active = false where active;

alter table public.products
  add constraint products_published_kind_check check (not active or product_kind is not null),
  add constraint products_compare_at_price_check check (
    compare_at_price_cents is null or compare_at_price_cents > price_cents
  );

create table public.arts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 150),
  description text not null default '',
  image_url text,
  image_alt text,
  active boolean not null default false,
  check ((image_url is null and image_alt is null) or
    (image_url is not null and image_url ~ '^https://' and image_alt is not null and length(trim(image_alt)) > 0))
);

create table public.product_arts (
  product_id uuid not null references public.products(id),
  art_id uuid not null references public.arts(id),
  active boolean not null default false,
  position integer not null default 0 check (position >= 0),
  primary key (product_id, art_id)
);
create index product_arts_art_id_idx on public.product_arts(art_id);

create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 100),
  active boolean not null default false
);

create table public.options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.option_groups(id),
  name text not null check (length(trim(name)) between 1 and 150),
  description text not null default '',
  active boolean not null default false,
  unique (id, group_id)
);
create index options_group_id_idx on public.options(group_id);

create table public.product_option_groups (
  product_id uuid not null references public.products(id),
  group_id uuid not null references public.option_groups(id),
  min_selections integer not null default 0,
  max_selections integer not null default 1,
  active boolean not null default false,
  position integer not null default 0 check (position >= 0),
  primary key (product_id, group_id),
  check (min_selections >= 0 and max_selections >= min_selections and max_selections <= 50)
);
create index product_option_groups_group_id_idx on public.product_option_groups(group_id);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null,
  group_id uuid not null,
  option_id uuid not null,
  price_cents integer not null check (price_cents >= 0),
  active boolean not null default false,
  position integer not null default 0 check (position >= 0),
  unique (product_id, group_id, option_id),
  foreign key (product_id, group_id) references public.product_option_groups(product_id, group_id),
  foreign key (option_id, group_id) references public.options(id, group_id)
);
create index product_options_option_group_idx on public.product_options(option_id, group_id);

create table public.product_kit_components (
  product_id uuid not null references public.products(id),
  position integer not null check (position >= 0),
  name text not null check (length(trim(name)) between 1 and 150),
  quantity integer not null check (quantity between 1 and 99),
  receives_art boolean not null default false,
  primary key (product_id, position)
);

alter table public.orders
  add column request_version smallint not null default 1 check (request_version in (1, 2)),
  add column items_request_snapshot jsonb check (jsonb_typeof(items_request_snapshot) = 'array');
alter table public.order_items
  add column base_unit_price_cents integer check (base_unit_price_cents >= 0),
  add column compare_at_price_cents integer check (compare_at_price_cents >= 0),
  add column configuration_snapshot jsonb check (jsonb_typeof(configuration_snapshot) = 'object');
update public.order_items set base_unit_price_cents = unit_price_cents;

alter table public.arts enable row level security;
alter table public.product_arts enable row level security;
alter table public.option_groups enable row level security;
alter table public.options enable row level security;
alter table public.product_option_groups enable row level security;
alter table public.product_options enable row level security;
alter table public.product_kit_components enable row level security;

create policy "Artes ativas públicas" on public.arts for select to anon, authenticated using (active);
create policy "Artes disponíveis no produto" on public.product_arts for select to anon, authenticated using (
  active and exists (select 1 from public.products p where p.id = product_id and p.active)
  and exists (select 1 from public.arts a where a.id = art_id and a.active)
);
create policy "Grupos ativos públicos" on public.option_groups for select to anon, authenticated using (active);
create policy "Opções ativas públicas" on public.options for select to anon, authenticated using (
  active and exists (select 1 from public.option_groups g where g.id = group_id and g.active)
);
create policy "Grupos disponíveis no produto" on public.product_option_groups for select to anon, authenticated using (
  active and exists (select 1 from public.products p where p.id = product_id and p.active)
  and exists (select 1 from public.option_groups g where g.id = group_id and g.active)
);
create policy "Adicionais disponíveis no produto" on public.product_options for select to anon, authenticated using (
  active and exists (select 1 from public.product_option_groups pg
    where pg.product_id = product_options.product_id and pg.group_id = product_options.group_id and pg.active)
  and exists (select 1 from public.options o where o.id = option_id and o.active)
);
create policy "Composição de kits públicos" on public.product_kit_components for select to anon, authenticated using (
  exists (select 1 from public.products p where p.id = product_id and p.active)
);
revoke all on public.arts, public.product_arts, public.option_groups, public.options,
  public.product_option_groups, public.product_options, public.product_kit_components from anon, authenticated;
grant select on public.arts, public.product_arts, public.option_groups, public.options,
  public.product_option_groups, public.product_options, public.product_kit_components to anon, authenticated;

-- Child writes lock the product, preventing new associations during an order snapshot.
create function public.lock_catalog_products() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_id uuid;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  for v_id in
    select p.id from public.products p where
      p.id in ((v_old->>'product_id')::uuid, (v_new->>'product_id')::uuid)
      or (tg_table_name = 'arts' and exists (
        select 1 from public.product_arts pa where pa.product_id = p.id
          and pa.art_id in ((v_old->>'id')::uuid, (v_new->>'id')::uuid)))
      or (tg_table_name = 'option_groups' and exists (
        select 1 from public.product_option_groups pg where pg.product_id = p.id
          and pg.group_id in ((v_old->>'id')::uuid, (v_new->>'id')::uuid)))
      or (tg_table_name = 'options' and exists (
        select 1 from public.product_options po where po.product_id = p.id
          and po.option_id in ((v_old->>'id')::uuid, (v_new->>'id')::uuid)))
    order by p.id for update
  loop
    null;
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.lock_catalog_products() from public, anon, authenticated;

create function public.validate_catalog_publication() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (
    select 1 from public.products p where p.active and (
      (p.product_kind is null or not p.art_required)
      or (p.art_required and not exists (
        select 1 from public.product_arts pa join public.arts a on a.id = pa.art_id
        where pa.product_id = p.id and pa.active and a.active))
      or (p.product_kind in ('gift_kit', 'corporate_kit') and (
        (select count(*) from public.product_kit_components c
          where c.product_id = p.id and c.receives_art) <> 1
        or exists (select 1 from public.product_kit_components c
          where c.product_id = p.id and c.receives_art and c.quantity <> 1)))
      or (p.product_kind = 'personalized_mug' and exists (
        select 1 from public.product_kit_components c where c.product_id = p.id))
      or exists (
        select 1 from public.product_option_groups pg join public.option_groups g on g.id = pg.group_id
        where pg.product_id = p.id and pg.active and (
          not g.active or pg.min_selections > (
            select count(*) from public.product_options po join public.options o on o.id = po.option_id
            where po.product_id = p.id and po.group_id = pg.group_id and po.active and o.active)))
      or (select coalesce(sum(pg.min_selections), 0) from public.product_option_groups pg
          where pg.product_id = p.id and pg.active) > 50
    )
  ) then
    raise exception 'Configuração do catálogo inválida para publicação.' using errcode = 'P0001';
  end if;
  return null;
end;
$$;
revoke all on function public.validate_catalog_publication() from public, anon, authenticated;

do $$
declare v_table text;
begin
  foreach v_table in array array['arts', 'product_arts', 'option_groups', 'options',
    'product_option_groups', 'product_options', 'product_kit_components'] loop
    execute format('create trigger lock_catalog_products before insert or update or delete on public.%I
      for each row execute function public.lock_catalog_products()', v_table);
    execute format('create constraint trigger validate_catalog_publication after insert or update or delete on public.%I
      deferrable initially deferred for each row execute function public.validate_catalog_publication()', v_table);
  end loop;
end;
$$;
create constraint trigger validate_catalog_publication after insert or update or delete on public.products
  deferrable initially deferred for each row execute function public.validate_catalog_publication();
