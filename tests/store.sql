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
  begin
    perform public.create_order('9fd61198-ad85-4aa7-91f9-554b296f3c10', 'Outra pessoa', '11999999999', '', v_items);
    raise exception 'Pedido repetido com dados diferentes foi aceito.';
  exception when sqlstate 'P0001' then
    if sqlerrm not like 'Este identificador%' then raise; end if;
  end;
  update public.products set price_cents = 5000 where slug = 'caneca';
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
