import type { Art, CartItem, ConfigurationSnapshot, Product, ProductDetail } from "../types/store.ts";

export const MAX_SELECTED_OPTIONS = 50;
export const MAX_PRICE_CENTS = 2147483647;
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_PRICE_CENTS;
}

export function isProductKind(value: unknown): value is Product["product_kind"] {
  return value === null || value === "personalized_mug" || value === "gift_kit" || value === "corporate_kit";
}

export function isArt(value: unknown): value is Art {
  return isRecord(value) && typeof value.id === "string" && uuidPattern.test(value.id) &&
    ["slug", "name", "description"].every((key) => typeof value[key] === "string") &&
    (value.image_url === null || typeof value.image_url === "string") &&
    (value.image_alt === null || typeof value.image_alt === "string");
}

export function isProduct(value: unknown): value is Product {
  return isRecord(value) && typeof value.id === "string" && uuidPattern.test(value.id) &&
    ["slug", "name", "description", "category_id"].every((key) => typeof value[key] === "string") &&
    isPrice(value.price_cents) && (value.compare_at_price_cents === null || isPrice(value.compare_at_price_cents)) &&
    isProductKind(value.product_kind) && typeof value.art_required === "boolean" &&
    (value.image_url === null || typeof value.image_url === "string") &&
    (value.image_alt === null || typeof value.image_alt === "string") &&
    (value.personalization_label === null || typeof value.personalization_label === "string") &&
    typeof value.personalization_required === "boolean";
}

export function isConfigurationSnapshot(value: unknown): value is ConfigurationSnapshot {
  if (!isRecord(value) || value.version !== 2 ||
    !isProductKind(value.productKind) ||
    !Array.isArray(value.options) || value.options.length > MAX_SELECTED_OPTIONS || !Array.isArray(value.kitComponents)) return false;
  if (value.art !== null && (!isRecord(value.art) || typeof value.art.id !== "string" ||
    !uuidPattern.test(value.art.id) || typeof value.art.name !== "string" ||
    !(value.art.imageUrl === null || typeof value.art.imageUrl === "string"))) return false;
  if (!value.options.every((option) => isRecord(option) &&
    ["productOptionId", "optionId", "groupId"].every((key) => typeof option[key] === "string" && uuidPattern.test(option[key])) &&
    typeof option.name === "string" && typeof option.groupName === "string" && isPrice(option.unitPriceCents))) return false;
  return new Set(value.options.map((option) => option.productOptionId)).size === value.options.length &&
    value.kitComponents.every((component) => isRecord(component) && typeof component.name === "string" &&
      typeof component.quantity === "number" && Number.isInteger(component.quantity) &&
      component.quantity >= 1 && component.quantity <= 99 && typeof component.receivesArt === "boolean");
}

export function discountPrice(priceCents: number, compareAtPriceCents: number | null | undefined, extrasCents = 0) {
  if (!isPrice(priceCents) || !isPrice(extrasCents) || !isPrice(compareAtPriceCents) || compareAtPriceCents <= priceCents) return null;
  const reference = compareAtPriceCents + extrasCents;
  const current = priceCents + extrasCents;
  if (!isPrice(reference) || !isPrice(current)) return null;
  return { referenceCents: reference, savingsCents: reference - current, percent: Math.floor((reference - current) * 100 / reference) };
}

export function cartItemKey(item: CartItem): string {
  return JSON.stringify([item.productId.toLowerCase(), item.personalization, item.configuration?.art?.id.toLowerCase() ?? null,
    item.configuration?.options.map((option) => option.productOptionId.toLowerCase()).sort() ?? []]);
}

export function parseCart(value: unknown): CartItem[] {
  if (!Array.isArray(value) || value.length > 50) throw new Error("Carrinho inválido.");
  return value.map((item: unknown) => {
    if (!isRecord(item) || typeof item.productId !== "string" || !uuidPattern.test(item.productId) ||
      typeof item.name !== "string" || typeof item.slug !== "string" || !isPrice(item.priceCents) ||
      !(item.imageUrl === null || typeof item.imageUrl === "string") ||
      typeof item.personalization !== "string" || item.personalization.length > 200 ||
      typeof item.quantity !== "number" || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99 ||
      (item.configuration !== undefined && !isConfigurationSnapshot(item.configuration)) ||
      (item.basePriceCents !== undefined && !isPrice(item.basePriceCents)) ||
      (item.compareAtPriceCents !== undefined && item.compareAtPriceCents !== null && !isPrice(item.compareAtPriceCents))) {
      throw new Error("Carrinho inválido.");
    }
    return {
      productId: item.productId, name: item.name, slug: item.slug, priceCents: item.priceCents,
      imageUrl: item.imageUrl, quantity: item.quantity, personalization: item.personalization,
      ...(isPrice(item.basePriceCents) ? { basePriceCents: item.basePriceCents } : {}),
      ...(item.compareAtPriceCents === null || isPrice(item.compareAtPriceCents) ? { compareAtPriceCents: item.compareAtPriceCents } : {}),
      ...(isConfigurationSnapshot(item.configuration) ? { configuration: item.configuration } : {}),
    };
  });
}

export function configureProduct(product: ProductDetail, artId: string | null, selectedIds: string[]): { configuration: ConfigurationSnapshot; priceCents: number } {
  const art = product.arts.find((entry) => entry.id === artId);
  if (product.art_required && !art) throw new Error("Escolha uma arte para o produto.");
  if (artId && !art) throw new Error("A arte selecionada não está disponível.");
  if (selectedIds.length > MAX_SELECTED_OPTIONS || new Set(selectedIds).size !== selectedIds.length) {
    throw new Error("Revise as escolhas dos adicionais.");
  }
  const options = product.optionGroups.flatMap((group) => group.options
    .filter((option) => selectedIds.includes(option.id))
    .map((option) => ({ productOptionId: option.id, optionId: option.option_id, groupId: group.id,
      groupName: group.name, name: option.name, unitPriceCents: option.price_cents })));
  if (options.length !== selectedIds.length) throw new Error("Um adicional selecionado não está disponível.");
  for (const group of product.optionGroups) {
    const count = options.filter((option) => option.groupId === group.id).length;
    if (count < group.min_selections || count > group.max_selections) {
      throw new Error(`${group.name}: escolha de ${group.min_selections} a ${group.max_selections} opções.`);
    }
  }
  const priceCents = product.price_cents + options.reduce((sum, option) => sum + option.unitPriceCents, 0);
  if (!isPrice(priceCents)) throw new Error("Valor do produto excede o limite.");
  return { priceCents, configuration: { version: 2, productKind: product.product_kind,
    art: art ? { id: art.id, name: art.name, imageUrl: art.image_url } : null,
    options: options.sort((a, b) => a.productOptionId.localeCompare(b.productOptionId)), kitComponents: product.kitComponents } };
}
