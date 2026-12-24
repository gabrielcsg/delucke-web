-- Run only in an isolated test database with all migrations applied.
begin;

insert into public.categories(id, name, slug)
values ('d76a8af2-45ef-4645-8a83-8464848ff907', 'Presentes', 'presentes-teste');
insert into public.products(id, category_id, slug, name, description, price_cents,
  compare_at_price_cents, product_kind, art_required, active)
values
  ('e4ea67a3-ebfd-42f3-a292-3f12218cfa8a', 'd76a8af2-45ef-4645-8a83-8464848ff907',
    'caneca-teste', 'Caneca', '', 7000, 9000, 'personalized_mug', true, true),
  ('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', 'd76a8af2-45ef-4645-8a83-8464848ff907',
    'kit-teste', 'Kit', '', 10000, null, 'gift_kit', true, true),
  ('f4ea67a3-ebfd-42f3-a292-3f12218cfa8a', 'd76a8af2-45ef-4645-8a83-8464848ff907',
    'legado-teste', 'Legado', '', 1000, null, null, false, false);
insert into public.product_kit_components(product_id, position, name, quantity, receives_art)
values ('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', 0, 'Caneca', 1, true),
  ('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', 1, 'Chocolate', 2, false);
insert into public.arts(id, slug, name, active) values
  ('78b7d60e-dac2-40da-9829-82350c90f975', 'flores-teste', 'Flores', true),
  ('49b7d60e-dac2-40da-9829-82350c90f975', 'outra-teste', 'Outra', true);
insert into public.product_arts(product_id, art_id, active)
select p.id, a.id, true from public.products p cross join public.arts a;
insert into public.option_groups(id, slug, name, active)
values ('90707a8f-baba-40c0-8d97-037b98437a03', 'complementos-teste', 'Complementos', true);
insert into public.options(id, group_id, name, active) values
  ('05f18138-a933-4f78-b29a-893258d55cba', '90707a8f-baba-40c0-8d97-037b98437a03', 'Cartão', true),
  ('15f18138-a933-4f78-b29a-893258d55cba', '90707a8f-baba-40c0-8d97-037b98437a03', 'Laço', true),
  ('25f18138-a933-4f78-b29a-893258d55cba', '90707a8f-baba-40c0-8d97-037b98437a03', 'Chocolate extra', true);
insert into public.product_option_groups(product_id, group_id, min_selections, max_selections, active)
values
  ('e4ea67a3-ebfd-42f3-a292-3f12218cfa8a', '90707a8f-baba-40c0-8d97-037b98437a03', 1, 2, true),
  ('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', '90707a8f-baba-40c0-8d97-037b98437a03', 0, 1, true);
insert into public.product_options(id, product_id, group_id, option_id, price_cents, active) values
  ('a2b06624-dc62-4273-916d-0495afaf73ab', 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a',
    '90707a8f-baba-40c0-8d97-037b98437a03', '05f18138-a933-4f78-b29a-893258d55cba', 500, true),
  ('b2b06624-dc62-4273-916d-0495afaf73ab', 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a',
    '90707a8f-baba-40c0-8d97-037b98437a03', '15f18138-a933-4f78-b29a-893258d55cba', 0, true),
  ('e2b06624-dc62-4273-916d-0495afaf73ab', 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a',
    '90707a8f-baba-40c0-8d97-037b98437a03', '25f18138-a933-4f78-b29a-893258d55cba', 100, true),
  ('c2b06624-dc62-4273-916d-0495afaf73ab', '48d2a12b-7ca1-4bb5-b12c-ae0c449f570a',
    '90707a8f-baba-40c0-8d97-037b98437a03', '05f18138-a933-4f78-b29a-893258d55cba', 800, true);

set constraints all immediate;
set constraints all deferred;

-- A historical order exists before publication rules; it has no request snapshot.
insert into public.orders(id, idempotency_key, customer_name, customer_phone, notes, total_cents)
values ('d8d22f21-85e1-4bb8-abd4-becf5ac14679', 'c8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', 1000);
insert into public.order_items(order_id, product_id, product_name, position, quantity, unit_price_cents, personalization, base_unit_price_cents)
values ('d8d22f21-85e1-4bb8-abd4-becf5ac14679', 'f4ea67a3-ebfd-42f3-a292-3f12218cfa8a',
  'Legado', 0, 1, 1000, '', 1000);

do $$
declare
  v_first jsonb;
  v_retry jsonb;
  v_legacy jsonb;
  v_case record;
  v_items jsonb := '[{
    "configuration_version":2,
    "product_id":"e4ea67a3-ebfd-42f3-a292-3f12218cfa8a",
    "quantity":2,"personalization":"","expected_unit_price_cents":7500,
    "art_id":"78b7d60e-dac2-40da-9829-82350c90f975",
    "selected_options":[
      {"product_option_id":"a2b06624-dc62-4273-916d-0495afaf73ab"},
      {"product_option_id":"b2b06624-dc62-4273-916d-0495afaf73ab"}
    ]
  }]';
  v_kit jsonb := '[{
    "configuration_version":2,
    "product_id":"48d2a12b-7ca1-4bb5-b12c-ae0c449f570a",
    "quantity":1,"personalization":"","expected_unit_price_cents":10800,
    "art_id":"78b7d60e-dac2-40da-9829-82350c90f975",
    "selected_options":[{"product_option_id":"c2b06624-dc62-4273-916d-0495afaf73ab"}]
  }]';
  v_legacy_items jsonb := '[{"product_id":"f4ea67a3-ebfd-42f3-a292-3f12218cfa8a",
    "quantity":1,"personalization":"","expected_unit_price_cents":1000}]';
begin
  if has_table_privilege('anon', 'public.product_options', 'insert')
    or has_table_privilege('authenticated', 'public.arts', 'update')
    or has_function_privilege('anon', 'public.create_order(uuid,text,text,text,jsonb)', 'execute')
    or not has_function_privilege('service_role', 'public.create_order(uuid,text,text,text,jsonb)', 'execute') then
    raise exception 'Permissões incorretas.';
  end if;
  begin
    update public.products set active = true where id = 'f4ea67a3-ebfd-42f3-a292-3f12218cfa8a';
    raise exception 'Produto sem tipo publicado.';
  exception when check_violation then null;
  end;
  for v_case in select * from (values (6999), (7000)) cases(reference_price) loop
    begin
      update public.products set compare_at_price_cents = v_case.reference_price
        where id = 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a';
      raise exception 'Preço de referência inválido aceito.';
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.products set price_cents = 9000 where id = 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a';
    raise exception 'Venda igual à referência aceita.';
  exception when check_violation then null;
  end;
  for v_case in select * from (values ('zero'), ('duas'), ('quantidade')) cases(scenario) loop
    begin
      if v_case.scenario = 'zero' then
        delete from public.product_kit_components
          where product_id = '48d2a12b-7ca1-4bb5-b12c-ae0c449f570a' and receives_art;
      elsif v_case.scenario = 'duas' then
        insert into public.product_kit_components(product_id, position, name, quantity, receives_art)
          values ('48d2a12b-7ca1-4bb5-b12c-ae0c449f570a', 2, 'Outra caneca', 1, true);
      else
        update public.product_kit_components set quantity = 2
          where product_id = '48d2a12b-7ca1-4bb5-b12c-ae0c449f570a' and receives_art;
      end if;
      set constraints all immediate;
      raise exception 'Composição inválida aceita.';
    exception when sqlstate 'P0001' then
      if sqlerrm <> 'Configuração do catálogo inválida para publicação.' then raise; end if;
    end;
  end loop;
  v_first := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '', v_items);
  if (v_first->>'total_cents')::integer <> 15000
    or v_first#>>'{items,0,configuration_snapshot,art,name}' <> 'Flores'
    or v_first#>>'{items,0,configuration_snapshot,options,0,name}' <> 'Cartão'
    or (v_first#>>'{items,0,base_unit_price_cents}')::integer <> 7000 then
    raise exception 'Preço ou snapshot incorreto.';
  end if;
  v_retry := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '',
    jsonb_set(v_items, '{0,selected_options}', jsonb_build_array(v_items#>'{0,selected_options,1}', v_items#>'{0,selected_options,0}')));
  if v_retry is distinct from v_first then raise exception 'Ordem das opções alterou a idempotência.'; end if;
  v_retry := public.create_order('b8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_kit);
  if (v_retry->>'total_cents')::integer <> 10800
    or jsonb_array_length(v_retry#>'{items,0,configuration_snapshot,kitComponents}') <> 2 then
    raise exception 'Composição cobrada novamente ou ausente.';
  end if;

  for v_case in select * from (values
    (jsonb_set(v_items, '{0,art_id}', 'null'), 'Escolha uma arte para o produto.'),
    (jsonb_set(v_items, '{0,art_id}', '["78b7d60e-dac2-40da-9829-82350c90f975"]'), 'Item do pedido inválido.'),
    (jsonb_set(v_items, '{0,art_id}', '"9fd61198-ad85-4aa7-91f9-554b296f3c10"'), 'A arte selecionada não está disponível.'),
    (jsonb_set(v_items, '{0,selected_options}', '[]'), 'Revise as escolhas dos adicionais.'),
    (jsonb_set(v_items, '{0,selected_options}', '[{"product_option_id":"c2b06624-dc62-4273-916d-0495afaf73ab"}]'), 'Um adicional selecionado não está disponível.'),
    (jsonb_set(v_items, '{0,selected_options}', '[{"product_option_id":"a2b06624-dc62-4273-916d-0495afaf73ab"},{"product_option_id":"a2b06624-dc62-4273-916d-0495afaf73ab"}]'), 'Item do pedido inválido.'),
    (jsonb_set(v_items, '{0,selected_options}', 'null'), 'Item do pedido inválido.'),
    (jsonb_set(v_items, '{0,selected_options}', '[null]'), 'Item do pedido inválido.'),
    (jsonb_set(v_items, '{0,selected_options}', '[{"product_option_id":"a2b06624-dc62-4273-916d-0495afaf73ab"},{"product_option_id":"b2b06624-dc62-4273-916d-0495afaf73ab"},{"product_option_id":"e2b06624-dc62-4273-916d-0495afaf73ab"}]'), 'Revise as escolhas dos adicionais.'),
    (v_items #- '{0,art_id}', 'Item do pedido inválido.'),
    (v_items #- '{0,configuration_version}', 'Item do pedido inválido.')
  ) cases(items, message) loop
    begin
      perform public.create_order('d8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_case.items);
      raise exception 'Entrada inválida aceita.';
    exception when sqlstate 'P0001' then
      if sqlerrm <> v_case.message then raise; end if;
    end;
  end loop;
  begin
    perform public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '',
      jsonb_set(v_items, '{0,art_id}', '"49b7d60e-dac2-40da-9829-82350c90f975"'));
    raise exception 'Arte diferente aceita com a mesma chave.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Este identificador%' then raise; end if;
  end;
  update public.product_options set price_cents = 900 where id = 'a2b06624-dc62-4273-916d-0495afaf73ab';
  begin
    perform public.create_order('d8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_items);
    raise exception 'Preço antigo aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'O preço de%' then raise; end if;
  end;
  update public.arts set active = false, name = 'Flores alteradas' where id = '78b7d60e-dac2-40da-9829-82350c90f975';
  update public.product_options set active = false where id = 'a2b06624-dc62-4273-916d-0495afaf73ab';
  v_retry := public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Ana', '11999999999', '', v_items);
  if v_retry is distinct from v_first then raise exception 'Retry perdeu os snapshots.'; end if;

  begin
    perform public.create_order('d8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '',
      jsonb_set(jsonb_set(v_legacy_items, '{0,product_id}', '"e4ea67a3-ebfd-42f3-a292-3f12218cfa8a"'),
        '{0,expected_unit_price_cents}', '7000'));
    raise exception 'Pedido novo legado sem arte foi aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'Escolha uma arte para o produto.' then raise; end if;
  end;
  v_legacy := public.create_order('c8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_legacy_items);
  v_retry := public.create_order('c8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Ana', '11999999999', '', v_legacy_items);
  if v_retry is distinct from v_legacy then raise exception 'Retry histórico incompatível.'; end if;
  begin
    perform public.create_order('c8d22f21-85e1-4bb8-abd4-becf5ac14678', 'Outra pessoa', '11999999999', '', v_legacy_items);
    raise exception 'Retry histórico alterado foi aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Este identificador%' then raise; end if;
  end;
  if (select count(*) from public.orders) <> 3 then raise exception 'Pedido inválido deixou registros.'; end if;

  begin
    update public.product_option_groups set min_selections = 3, max_selections = 3
      where product_id = 'e4ea67a3-ebfd-42f3-a292-3f12218cfa8a';
    set constraints all immediate;
    raise exception 'Grupo impossível publicado.';
  exception when sqlstate 'P0001' then
    if sqlerrm <> 'Configuração do catálogo inválida para publicação.' then raise; end if;
  end;
end;
$$;
set constraints all immediate;
rollback;
