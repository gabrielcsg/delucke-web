create or replace function public.create_order(
  p_idempotency_key uuid, p_name text, p_phone text, p_notes text, p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_product public.products%rowtype;
  v_item jsonb;
  v_choice jsonb;
  v_items jsonb := '[]'::jsonb;
  v_choices jsonb;
  v_version integer;
  v_item_version integer;
  v_id uuid;
  v_group record;
  v_option record;
  v_art jsonb;
  v_options jsonb;
  v_components jsonb;
  v_selected integer;
  v_quantity integer;
  v_unit bigint;
  v_total bigint := 0;
  v_position integer := 0;
  v_result jsonb;
begin
  if p_idempotency_key is null or p_name is null or p_phone is null or p_notes is null or p_items is null then
    raise exception 'Dados do pedido inválidos.' using errcode = 'P0001';
  end if;
  if length(trim(p_name)) not between 2 and 100
    or p_phone !~ '^[0-9 ()+-]+$'
    or length(regexp_replace(p_phone, '[^0-9]', '', 'g')) not between 10 and 15
    or length(p_notes) > 1000 or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Dados do pedido inválidos.' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Dados do pedido inválidos.' using errcode = 'P0001';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) is distinct from 'object'
      or jsonb_typeof(v_item->'product_id') is distinct from 'string'
      or jsonb_typeof(v_item->'quantity') is distinct from 'number'
      or jsonb_typeof(v_item->'expected_unit_price_cents') is distinct from 'number'
      or jsonb_typeof(v_item->'personalization') is distinct from 'string' then
      raise exception 'Item do pedido inválido.' using errcode = 'P0001';
    end if;
    if (v_item->>'product_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or (v_item->>'quantity') !~ '^[1-9][0-9]?$'
      or (v_item->>'expected_unit_price_cents') !~ '^(0|[1-9][0-9]{0,9})$'
      or length(v_item->>'personalization') > 200 then
      raise exception 'Item do pedido inválido.' using errcode = 'P0001';
    end if;
    if (v_item->>'expected_unit_price_cents')::bigint > 2147483647 then
      raise exception 'Item do pedido inválido.' using errcode = 'P0001';
    end if;
    if not (v_item ? 'configuration_version') then
      v_item_version := 1;
    elsif v_item->'configuration_version' in ('1'::jsonb, '2'::jsonb) then
      v_item_version := case when v_item->'configuration_version' = '2'::jsonb then 2 else 1 end;
    else
      raise exception 'Item do pedido inválido.' using errcode = 'P0001';
    end if;
    if v_version is not null and v_version <> v_item_version then
      raise exception 'Item do pedido inválido.' using errcode = 'P0001';
    end if;
    v_version := v_item_version;
    v_choices := '[]'::jsonb;
    if v_version = 1 then
      if v_item ? 'art_id' or v_item ? 'selected_options' then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
    else
      if not (v_item ? 'art_id') or jsonb_typeof(v_item->'art_id') not in ('string', 'null')
        or jsonb_typeof(v_item->'selected_options') is distinct from 'array' then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
      if v_item->>'art_id' is not null and (v_item->>'art_id') !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
      if jsonb_array_length(v_item->'selected_options') > 50 then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
      for v_choice in select value from jsonb_array_elements(v_item->'selected_options') loop
        if jsonb_typeof(v_choice) is distinct from 'object'
          or jsonb_typeof(v_choice->'product_option_id') is distinct from 'string' then
          raise exception 'Item do pedido inválido.' using errcode = 'P0001';
        end if;
        if (v_choice->>'product_option_id') !~*
          '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
          raise exception 'Item do pedido inválido.' using errcode = 'P0001';
        end if;
        v_choices := v_choices || jsonb_build_array((v_choice->>'product_option_id')::uuid);
      end loop;
      if (select count(distinct value) from jsonb_array_elements(v_choices)) <> jsonb_array_length(v_choices) then
        raise exception 'Item do pedido inválido.' using errcode = 'P0001';
      end if;
      select coalesce(jsonb_agg(value order by value), '[]'::jsonb) into v_choices from jsonb_array_elements(v_choices);
    end if;
    v_items := v_items || jsonb_build_array(
      jsonb_build_object('product_id', (v_item->>'product_id')::uuid,
        'quantity', (v_item->>'quantity')::integer,
        'personalization', trim(v_item->>'personalization'),
        'expected_unit_price_cents', (v_item->>'expected_unit_price_cents')::integer)
      || case when v_version = 2 then jsonb_build_object(
        'art_id', (v_item->>'art_id')::uuid, 'selected_options', v_choices) else '{}'::jsonb end
    );
  end loop;

  insert into public.orders (idempotency_key, customer_name, customer_phone, notes, request_version, items_request_snapshot)
  values (p_idempotency_key, trim(p_name), trim(p_phone), trim(p_notes), v_version, v_items)
  on conflict (idempotency_key) do nothing returning * into v_order;
  if v_order.id is null then
    select * into v_order from public.orders where idempotency_key = p_idempotency_key;
    if v_order.customer_name is distinct from trim(p_name)
      or v_order.customer_phone is distinct from trim(p_phone)
      or v_order.notes is distinct from trim(p_notes)
      or v_order.request_version is distinct from v_version
      or coalesce(v_order.items_request_snapshot,
        (select jsonb_agg(jsonb_build_object('product_id', product_id, 'quantity', quantity,
          'personalization', personalization, 'expected_unit_price_cents', unit_price_cents) order by position)
         from public.order_items where order_id = v_order.id)) is distinct from v_items then
      raise exception 'Este identificador já foi usado para outro pedido.' using errcode = 'P0001';
    end if;
  else
    -- Lock all product parents in the same order, including repeated configurations.
    for v_id in select p.id from public.products p
      where p.id in (select (value->>'product_id')::uuid from jsonb_array_elements(v_items))
      order by p.id for share
    loop
      null;
    end loop;
    for v_item in select value from jsonb_array_elements(v_items) loop
      select * into v_product from public.products where id = (v_item->>'product_id')::uuid and active;
      if not found then
        raise exception 'Um produto não está mais disponível. Atualize seu carrinho.' using errcode = 'P0001';
      end if;
      if v_product.product_kind is null or not v_product.art_required then
        raise exception 'Um produto não está mais disponível. Atualize seu carrinho.' using errcode = 'P0001';
      end if;
      v_quantity := (v_item->>'quantity')::integer;
      v_unit := v_product.price_cents;
      v_art := null;
      v_options := '[]'::jsonb;
      v_components := '[]'::jsonb;
      if v_version = 1 or v_item->>'art_id' is null then
        raise exception 'Escolha uma arte para o produto.' using errcode = 'P0001';
      end if;
      if v_version = 2 and v_item->>'art_id' is not null then
        select jsonb_build_object('id', a.id, 'name', a.name, 'imageUrl', a.image_url)
        into v_art from public.arts a join public.product_arts pa on pa.art_id = a.id
        where pa.product_id = v_product.id and a.id = (v_item->>'art_id')::uuid and pa.active and a.active
        for share of a, pa;
        if not found then
          raise exception 'A arte selecionada não está disponível.' using errcode = 'P0001';
        end if;
      end if;
      if v_version = 2 then
        for v_choice in select value from jsonb_array_elements(v_item->'selected_options') loop
          select po.*, o.name, g.name as group_name into v_option
          from public.product_options po
          join public.options o on o.id = po.option_id
          join public.option_groups g on g.id = po.group_id
          join public.product_option_groups pg on pg.product_id = po.product_id and pg.group_id = po.group_id
          where po.id = (v_choice #>> '{}')::uuid and po.product_id = v_product.id
            and po.active and o.active and g.active and pg.active
          for share of po, o, g, pg;
          if not found then
            raise exception 'Um adicional selecionado não está disponível.' using errcode = 'P0001';
          end if;
          v_unit := v_unit + v_option.price_cents;
          v_options := v_options || jsonb_build_array(jsonb_build_object(
            'productOptionId', v_option.id, 'optionId', v_option.option_id,
            'groupId', v_option.group_id, 'groupName', v_option.group_name,
            'name', v_option.name, 'unitPriceCents', v_option.price_cents));
        end loop;
      end if;
      for v_group in select pg.*, g.active as group_active from public.product_option_groups pg
        join public.option_groups g on g.id = pg.group_id
        where pg.product_id = v_product.id and pg.active order by pg.group_id for share of pg, g
      loop
        if not v_group.group_active then
          raise exception 'Um adicional selecionado não está disponível.' using errcode = 'P0001';
        end if;
        select count(*) into v_selected from jsonb_array_elements(v_options)
          where (value->>'groupId')::uuid = v_group.group_id;
        if v_selected not between v_group.min_selections and v_group.max_selections then
          raise exception 'Revise as escolhas dos adicionais.' using errcode = 'P0001';
        end if;
      end loop;
      if v_unit > 2147483647 then
        raise exception 'Valor do pedido excede o limite.' using errcode = 'P0001';
      end if;
      if v_unit <> (v_item->>'expected_unit_price_cents')::integer then
        raise exception 'O preço de % mudou. Revise o carrinho.', v_product.name using errcode = 'P0001';
      end if;
      if (v_product.personalization_label is null and v_item->>'personalization' <> '')
        or (v_product.personalization_required and v_item->>'personalization' = '') then
        raise exception 'Revise a personalização de %.', v_product.name using errcode = 'P0001';
      end if;
      select coalesce(jsonb_agg(jsonb_build_object('name', name, 'quantity', quantity,
        'receivesArt', receives_art) order by position), '[]'::jsonb)
        into v_components from public.product_kit_components where product_id = v_product.id;
      v_total := v_total + v_unit * v_quantity;
      if v_total > 2147483647 then
        raise exception 'Valor do pedido excede o limite.' using errcode = 'P0001';
      end if;
      insert into public.order_items (order_id, product_id, product_name, position, quantity,
        unit_price_cents, personalization, base_unit_price_cents, compare_at_price_cents, configuration_snapshot)
      values (v_order.id, v_product.id, v_product.name, v_position, v_quantity, v_unit,
        v_item->>'personalization', v_product.price_cents, v_product.compare_at_price_cents,
        case when v_version = 2 then jsonb_build_object('version', 2, 'productKind', v_product.product_kind,
          'art', v_art, 'options', v_options, 'kitComponents', v_components) else null end);
      v_position := v_position + 1;
    end loop;
    update public.orders set total_cents = v_total where id = v_order.id returning * into v_order;
  end if;
  select jsonb_build_object('id', v_order.id, 'name', v_order.customer_name,
    'phone', v_order.customer_phone, 'notes', v_order.notes, 'total_cents', v_order.total_cents,
    'items', coalesce(jsonb_agg(
      jsonb_build_object('name', product_name, 'quantity', quantity, 'unit_price_cents', unit_price_cents,
        'personalization', personalization)
      || case when v_order.request_version = 2 then jsonb_build_object(
        'base_unit_price_cents', base_unit_price_cents, 'compare_at_price_cents', compare_at_price_cents,
        'configuration_snapshot', configuration_snapshot) else '{}'::jsonb end
      order by position), '[]'::jsonb))
    into v_result from public.order_items where order_id = v_order.id;
  return v_result;
end;
$$;
revoke all on function public.create_order(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_order(uuid, text, text, text, jsonb) to service_role;
