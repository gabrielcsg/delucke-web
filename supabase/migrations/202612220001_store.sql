create extension if not exists pgcrypto;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 150),
  description text not null,
  price_cents integer not null check (price_cents >= 0),
  image_url text,
  image_alt text,
  active boolean not null default false,
  personalization_label text,
  personalization_required boolean not null default false,
  check (not personalization_required or (personalization_label is not null and length(trim(personalization_label)) > 0)),
  check ((image_url is null and image_alt is null) or (image_url is not null and image_url ~ '^https://' and image_alt is not null and length(trim(image_alt)) > 0))
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  customer_name text not null,
  customer_phone text not null,
  notes text not null default '',
  total_cents integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  position integer not null check (position >= 0),
  quantity integer not null check (quantity between 1 and 99),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  personalization text not null default ''
);

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
create policy "Categorias públicas" on public.categories for select to anon, authenticated using (true);
create policy "Produtos ativos públicos" on public.products for select to anon, authenticated using (active);
grant select on public.categories, public.products to anon, authenticated;
revoke all on public.orders, public.order_items from anon, authenticated;

create function public.create_order(
  p_idempotency_key uuid, p_name text, p_phone text, p_notes text, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_product public.products%rowtype;
  v_item jsonb;
  v_quantity integer;
  v_personalization text;
  v_total bigint := 0;
  v_position integer := 0;
  v_result jsonb;
begin
  if p_idempotency_key is null or length(trim(p_name)) not between 2 and 100
    or p_phone !~ '^[0-9 ()+-]+$' or length(regexp_replace(p_phone, '[^0-9]', '', 'g')) not between 10 and 15
    or length(p_notes) > 1000 or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Dados do pedido inválidos.' using errcode = 'P0001';
  end if;

  insert into public.orders (idempotency_key, customer_name, customer_phone, notes)
  values (p_idempotency_key, trim(p_name), trim(p_phone), trim(p_notes))
  on conflict (idempotency_key) do nothing returning * into v_order;

  if v_order.id is null then
    select * into v_order from public.orders where idempotency_key = p_idempotency_key;
    if v_order.customer_name <> trim(p_name) or v_order.customer_phone <> trim(p_phone) or v_order.notes <> trim(p_notes)
      or (select jsonb_agg(jsonb_build_object('product_id', product_id, 'quantity', quantity, 'personalization', personalization, 'expected_unit_price_cents', unit_price_cents) order by position)
          from public.order_items where order_id = v_order.id)
         is distinct from (select jsonb_agg(jsonb_build_object('product_id', (value->>'product_id')::uuid, 'quantity', (value->>'quantity')::integer, 'personalization', trim(value->>'personalization'), 'expected_unit_price_cents', (value->>'expected_unit_price_cents')::integer) order by ord)
                           from jsonb_array_elements(p_items) with ordinality as i(value, ord)) then
      raise exception 'Este identificador já foi usado para outro pedido.' using errcode = 'P0001';
    end if;
  else
    for v_item in select * from jsonb_array_elements(p_items) loop
      v_quantity := (v_item->>'quantity')::integer;
      v_personalization := trim(v_item->>'personalization');
      if v_quantity not between 1 and 99 or v_personalization is null or length(v_personalization) > 200 then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
      select * into v_product from public.products where id = (v_item->>'product_id')::uuid and active for share;
      if not found then raise exception 'Um produto não está mais disponível. Atualize seu carrinho.' using errcode = 'P0001'; end if;
      if v_product.price_cents <> (v_item->>'expected_unit_price_cents')::integer then
        raise exception 'O preço de % mudou. Remova o item e adicione novamente para conferir o valor atual.', v_product.name using errcode = 'P0001';
      end if;
      if (v_product.personalization_label is null and v_personalization <> '')
        or (v_product.personalization_required and v_personalization = '') then
        raise exception 'Revise a personalização de %.', v_product.name using errcode = 'P0001';
      end if;
      v_total := v_total + v_product.price_cents::bigint * v_quantity;
      if v_total > 2147483647 then raise exception 'Valor do pedido excede o limite.' using errcode = 'P0001'; end if;
      insert into public.order_items (order_id, product_id, product_name, position, quantity, unit_price_cents, personalization)
      values (v_order.id, v_product.id, v_product.name, v_position, v_quantity, v_product.price_cents, v_personalization);
      v_position := v_position + 1;
    end loop;
    update public.orders set total_cents = v_total where id = v_order.id returning * into v_order;
  end if;

  select jsonb_build_object(
    'id', v_order.id, 'name', v_order.customer_name, 'phone', v_order.customer_phone,
    'notes', v_order.notes, 'total_cents', v_order.total_cents,
    'items', coalesce(jsonb_agg(jsonb_build_object('name', product_name, 'quantity', quantity,
      'unit_price_cents', unit_price_cents, 'personalization', personalization) order by position), '[]'::jsonb)
  ) into v_result from public.order_items where order_id = v_order.id;
  return v_result;
end;
$$;
revoke all on function public.create_order(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order(uuid, text, text, text, jsonb) to service_role;
