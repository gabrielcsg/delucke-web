import { test } from "node:test";
import assert from "node:assert/strict";
import { cartItemKey, configureProduct, discountPrice, parseCart } from "../src/domain/catalog.ts";
import { checkoutPayload, parseCheckoutSession, prepareCheckoutSession } from "../src/domain/checkout-session.ts";
import { isOrderResult, validateOrder, whatsappUrl } from "../src/domain/checkout.ts";
import type { CartItem, OrderResult, ProductDetail } from "../src/types/store.ts";

const productId = "e4ea67a3-ebfd-42f3-a292-3f12218cfa8a";
const artId = "78b7d60e-dac2-40da-9829-82350c90f975";
const otherArtId = "49b7d60e-dac2-40da-9829-82350c90f975";
const optionId = "a2b06624-dc62-4273-916d-0495afaf73ab";
const otherOptionId = "b2b06624-dc62-4273-916d-0495afaf73ab";
const key = "9fd61198-ad85-4aa7-91f9-554b296f3c10";
const newKey = "b8d22f21-85e1-4bb8-abd4-becf5ac14678";

const product: ProductDetail = {
  id: productId, slug: "kit", name: "Kit", description: "Presente", price_cents: 7000,
  compare_at_price_cents: 9000, product_kind: "gift_kit", art_required: true,
  image_url: null, image_alt: null, category_id: key, personalization_label: "Nome", personalization_required: true,
  arts: [artId, otherArtId].map((id) => ({ id, slug: id, name: "Flores", description: "", image_url: null, image_alt: null })),
  optionGroups: [{
    id: "90707a8f-baba-40c0-8d97-037b98437a03", name: "Complementos", min_selections: 1, max_selections: 1,
    options: [
      { id: optionId, option_id: optionId, name: "Cartão", description: "", price_cents: 500 },
      { id: otherOptionId, option_id: otherOptionId, name: "Laço", description: "", price_cents: 0 },
    ],
  }],
  kitComponents: [{ name: "Caneca", quantity: 1, receivesArt: true }, { name: "Caixa", quantity: 1, receivesArt: false }],
};

const legacy: CartItem = {
  productId, name: "Kit", slug: "kit", priceCents: 7500, imageUrl: null, quantity: 2, personalization: "Ana",
};
const configured = configureProduct(product, artId, [optionId]);
const cartItem: CartItem = { ...legacy, basePriceCents: product.price_cents, configuration: configured.configuration };
const payload = checkoutPayload([cartItem], "Ana", "11999999999", "");

test("calcula preço configurado sem cobrar novamente a composição e preserva nomes", () => {
  assert.equal(configured.priceCents, 7500);
  assert.equal(configured.configuration.options[0]?.name, "Cartão");
  assert.equal(configured.configuration.kitComponents[0]?.name, "Caneca");
  assert.equal(configureProduct(product, artId, [otherOptionId]).priceCents, 7000);
});

test("valida arte, associação, duplicatas e limites de escolhas", () => {
  assert.throws(() => configureProduct(product, null, [optionId]), /arte/);
  assert.throws(() => configureProduct(product, key, [optionId]), /arte/);
  assert.throws(() => configureProduct(product, artId, []), /Complementos/);
  assert.throws(() => configureProduct(product, artId, [optionId, otherOptionId]), /Complementos/);
  assert.throws(() => configureProduct(product, artId, [optionId, optionId]), /escolhas/);
  assert.throws(() => configureProduct(product, artId, [key]), /disponível/);
  assert.throws(() => configureProduct({ ...product, price_cents: 2147483647 }, artId, [optionId]), /limite/);
});

test("permite arte ausente e adicionais ausentes somente quando opcionais", () => {
  const optional = { ...product, art_required: false, optionGroups: product.optionGroups.map((group) => ({ ...group, min_selections: 0 })) };
  assert.equal(configureProduct(optional, null, []).priceCents, 7000);
});

test("anuncia desconto apenas com referência superior e inclui extras no denominador", () => {
  for (const reference of [null, undefined, 0, 7000, 6999]) assert.equal(discountPrice(7000, reference, 500), null);
  assert.deepEqual(discountPrice(7000, 9000, 500), { referenceCents: 9500, savingsCents: 2000, percent: 21 });
  assert.equal(discountPrice(2147483647, 2147483647, 500), null);
});

test("migra carrinho legado sem inventar escolhas e rejeita configuração malformada", () => {
  const restored = parseCart([legacy, cartItem]);
  assert.deepEqual(restored[0], legacy);
  assert.equal(restored[0]?.configuration, undefined);
  assert.deepEqual(restored[1]?.configuration, configured.configuration);
  assert.throws(() => parseCart([{ ...legacy, configuration: { version: 2 } }]), /Carrinho/);
  assert.throws(() => parseCart([{ ...legacy, quantity: 100 }]), /Carrinho/);
  assert.throws(() => parseCart([{ ...legacy, configuration: { ...configured.configuration, options: [configured.configuration.options[0], configured.configuration.options[0]] } }]), /Carrinho/);
});

test("identidade do carrinho diferencia artes e opções, mas ignora ordem das opções", () => {
  const other = { ...cartItem, configuration: configureProduct(product, otherArtId, [optionId]).configuration };
  assert.notEqual(cartItemKey(cartItem), cartItemKey(other));
  assert.notEqual(cartItemKey(cartItem), cartItemKey({ ...cartItem, configuration: configureProduct(product, artId, [otherOptionId]).configuration }));
  const both = { ...cartItem, configuration: configureProduct({
    ...product, optionGroups: product.optionGroups.map((group) => ({ ...group, max_selections: 2 })),
  }, artId, [optionId, otherOptionId]).configuration };
  assert.equal(cartItemKey(both), cartItemKey({ ...both, configuration: { ...both.configuration, options: [...both.configuration.options].reverse() } }));
});

test("contrato 2 normaliza UUIDs e escolhas e rejeita versão inválida ou configuração no legado", () => {
  const input = validateOrder({ ...payload, idempotencyKey: key, items: [{
    ...payload.items[0], productId: productId.toUpperCase(), artId: artId.toUpperCase(),
    selectedOptions: [{ productOptionId: otherOptionId.toUpperCase() }, { productOptionId: optionId.toUpperCase() }],
  }] });
  assert.equal(input.schemaVersion, 2);
  assert.equal(input.items[0]?.artId, artId);
  assert.equal(input.items[0]?.productId, productId);
  assert.deepEqual(input.items[0]?.selectedOptions, [{ productOptionId: optionId }, { productOptionId: otherOptionId }]);
  assert.throws(() => validateOrder({ ...payload, schemaVersion: 1, idempotencyKey: key }), /versão/);
  assert.throws(() => validateOrder({ ...payload, schemaVersion: null, idempotencyKey: key }), /Versão/);
  for (const line of [
    { ...payload.items[0], artId: undefined },
    { ...payload.items[0], artId: [artId, otherArtId] },
    { ...payload.items[0], selectedOptions: null },
    { ...payload.items[0], selectedOptions: [{ productOptionId: optionId }, { productOptionId: optionId.toUpperCase() }] },
  ]) assert.throws(() => validateOrder({ ...payload, items: [line], idempotencyKey: key }));
});

test("retry legado preserva versão e chave depois da atualização da interface", () => {
  const oldPayload = { name: "Ana", phone: "11999999999", notes: "", items: [{
    productId, quantity: 2, personalization: "Ana", expectedUnitPriceCents: 7500,
  }] };
  const previous = parseCheckoutSession({ fingerprint: JSON.stringify(oldPayload), key });
  const retry = prepareCheckoutSession(checkoutPayload([legacy], "Ana", "11999999999", ""), previous, () => newKey);
  assert.equal(retry.session.key, key);
  assert.equal(retry.session.fingerprint, previous.fingerprint);
  assert.equal(retry.input.schemaVersion, 1);
  assert.equal(retry.input.items[0]?.artId, undefined);
});

test("retry configurado preserva chave; mudar arte, preço ou adicional gera outra chave", () => {
  const previous = prepareCheckoutSession(payload, null, () => key).session;
  assert.equal(prepareCheckoutSession(payload, previous, () => newKey).session.key, key);
  for (const line of [
    { ...payload.items[0]!, artId: otherArtId },
    { ...payload.items[0]!, expectedUnitPriceCents: 8000 },
    { ...payload.items[0]!, selectedOptions: [{ productOptionId: otherOptionId }] },
  ]) assert.equal(prepareCheckoutSession({ ...payload, items: [line] }, previous, () => newKey).session.key, newKey);
  assert.throws(() => parseCheckoutSession({ key, fingerprint: "invalid json" }));
});

test("valida snapshots e totais da resposta e inclui configuração no WhatsApp", () => {
  const order: OrderResult = { id: key, name: "Ana", phone: "11999999999", notes: "", total_cents: 15000,
    items: [{ name: "Kit", quantity: 2, personalization: "Ana", unit_price_cents: 7500,
      base_unit_price_cents: 7000, compare_at_price_cents: 9000, configuration_snapshot: configured.configuration }] };
  assert.equal(isOrderResult(order), true);
  assert.equal(isOrderResult({ ...order, total_cents: 1 }), false);
  assert.equal(isOrderResult({ ...order, items: [{ ...order.items[0], base_unit_price_cents: 6000 }] }), false);
  const message = new URL(whatsappUrl("5511999999999", order)).searchParams.get("text")!;
  assert.match(message, /Arte: Flores/);
  assert.match(message, /Complementos: Cartão/);
  assert.match(message, /Composição: 1x Caneca, 1x Caixa/);
  assert.match(message, /150,00/);
});
