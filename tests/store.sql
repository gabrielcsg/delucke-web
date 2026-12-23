begin;

insert into public.categories (id, name, slug)
values ('d76a8af2-45ef-4645-8a83-8464848ff907', 'Canecas', 'canecas');
insert into public.products (id, category_id, slug, name, description, price_cents, active, personalization_label, personalization_required)
values
('e4ea67a3-ebfd-42f3-a292-3f12218cfa8a', 'd76a8af2-45ef-4645-8a83-8464848ff907', 'caneca', 'Caneca', 'Descrição', 4290, true, 'Nome', true),
('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', 'd76a8af2-45ef-4645-8a83-8464848ff907', 'kit', 'Kit', 'Descrição', 1000, true, null, false);

do $$
declare
  v_first jsonb;
  v_repeat jsonb;
  v_invalid record;
  v_invalid_items jsonb;
  v_key uuid;
  v_items jsonb := '[
    {"product_id":"e4ea67a3-ebfd-42f3-a292-3f12218cfa8a","quantity":2,"personalization":"Ana","expected_unit_price_cents":4290},
    {"product_id":"48d2a12b-7ca1-4bb5-b12c-ae0c449f570a","quantity":1,"personalization":"","expected_unit_price_cents":1000}
  ]';
begin
  if has_table_privilege('anon', 'public.orders', 'select')
    or has_function_privilege('anon', 'public.create_order(uuid,text,text,text,jsonb)', 'execute') then
    raise exception 'Dados de pedidos ou função estão acessíveis a anon.';
  end if;
  v_first := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '', v_items);
  v_repeat := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '', v_items);
  if v_first <> v_repeat or (v_first->>'total_cents')::integer <> 9580
    or (select count(*) from public.orders) <> 1
    or jsonb_array_length(v_first->'items') <> 2 then
    raise exception 'Falha ao criar ou repetir pedido: %, %', v_first, v_repeat;
  end if;

  for v_invalid in
    select * from (values
      (null::uuid, 'Ana'::text, '11999999999'::text, ''::text, v_items),
      ('9fd61198-ad85-4aa7-91f9-554b296f3c10'::uuid, null::text, '11999999999'::text, ''::text, v_items),
      ('9fd61198-ad85-4aa7-91f9-554b296f3c10'::uuid, 'Ana'::text, null::text, ''::text, v_items),
      ('9fd61198-ad85-4aa7-91f9-554b296f3c10'::uuid, 'Ana'::text, '11999999999'::text, null::text, v_items),
      ('9fd61198-ad85-4aa7-91f9-554b296f3c10'::uuid, 'Ana'::text, '11999999999'::text, ''::text, null::jsonb)
    ) as cases(idempotency_key, customer_name, phone, notes, items)
  loop
    begin
      perform public.create_order(v_invalid.idempotency_key, v_invalid.customer_name, v_invalid.phone, v_invalid.notes, v_invalid.items);
      raise exception 'Entrada SQL NULL foi aceita.';
    exception when sqlstate 'P0001' then
      if sqlerrm <> 'Dados do pedido inválidos.' then raise; end if;
    end;
  end loop;

  for v_invalid_items in
    select value from jsonb_array_elements(jsonb_build_array(
      'null'::jsonb,
      '{}'::jsonb,
      '"texto"'::jsonb,
      '[]'::jsonb,
      (select jsonb_agg(v_items->0) from generate_series(1, 51)),
      '[null]'::jsonb,
      '[{}]'::jsonb,
      jsonb_set(v_items, '{0,product_id}', 'null'::jsonb),
      jsonb_set(v_items, '{0,product_id}', '"não é uuid"'::jsonb),
      jsonb_set(v_items, '{0,quantity}', 'null'::jsonb),
      jsonb_set(v_items, '{0,quantity}', '"2"'::jsonb),
      jsonb_set(v_items, '{0,quantity}', '100'::jsonb),
      jsonb_set(v_items, '{0,expected_unit_price_cents}', 'null'::jsonb),
      v_items #- '{0,expected_unit_price_cents}',
      jsonb_set(v_items, '{0,expected_unit_price_cents}', '2147483648'::jsonb),
      jsonb_set(v_items, '{0,personalization}', 'null'::jsonb),
      jsonb_set(v_items, '{0,personalization}', to_jsonb(repeat('a', 201)))
    ))
  loop
    foreach v_key in array array[
      '9fd61198-ad85-4aa7-91f9-554b296f3c10'::uuid,
      'b8d22f21-85e1-4bb8-abd4-becf5ac14678'::uuid
    ] loop
      begin
        perform public.create_order(v_key, 'Ana', '11999999999', '', v_invalid_items);
        raise exception 'Itens nulos ou malformados foram aceitos.';
      exception when sqlstate 'P0001' then
        if sqlerrm not in ('Dados do pedido inválidos.', 'Item do pedido inválido.') then raise; end if;
      end;
    end loop;
  end loop;

  begin
    insert into public.order_items (order_id, product_id, product_name, position, quantity, unit_price_cents, personalization)
    select order_id, product_id, product_name, position, quantity, unit_price_cents, personalization
    from public.order_items where order_id = (v_first->>'id')::uuid and position = 0;
    raise exception 'Posição duplicada foi aceita.';
  exception when unique_violation then
    null;
  end;

  begin
    perform public.create_order(
      '9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '',
      jsonb_build_array(v_items->1, v_items->0)
    );
    raise exception 'Itens em ordem diferente foram aceitos.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Este identificador%' then raise; end if;
  end;

  begin
    perform public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Outra pessoa', '11999999999', '', v_items);
    raise exception 'Pedido repetido com dados diferentes foi aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Este identificador%' then raise; end if;
  end;
  update public.products set price_cents = 5000 where slug = 'caneca';
  v_repeat := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '', v_items);
  if v_repeat <> v_first then raise exception 'Repetição não preservou o snapshot original.'; end if;
  begin
    perform public.create_order('b8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_items);
    raise exception 'Preço desatualizado foi aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'O preço de%' then raise; end if;
  end;
  if (select count(*) from public.orders) <> 1 then raise exception 'Pedido inválido não foi revertido.'; end if;
end;
$$;
rollback;
