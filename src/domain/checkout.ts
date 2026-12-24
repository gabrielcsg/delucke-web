import type { OrderInput, OrderResult } from "../types/store.ts";
import { isConfigurationSnapshot, isPrice, isRecord, MAX_SELECTED_OPTIONS, uuidPattern as uuid } from "./catalog.ts";

export class OrderInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderInputError";
  }
}

export class OrderConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderConflictError";
  }
}

export class OrderPersistenceError extends Error {
  constructor() {
    super("Não foi possível registrar o pedido. Tente novamente.");
    this.name = "OrderPersistenceError";
  }
}

export function classifyOrderDatabaseError(code: string | undefined, message: string | undefined): Error {
  if (code !== "P0001" || !message) return new OrderPersistenceError();
  if (/^O preço de .+ mudou\./.test(message)) {
    return new OrderConflictError("O preço de um produto mudou. Revise o carrinho.");
  }
  if (message.startsWith("Um produto não está mais disponível")) {
    return new OrderConflictError("Um produto não está mais disponível. Revise o carrinho.");
  }
  if (message.startsWith("Este identificador já foi usado")) {
    return new OrderConflictError("Este pedido já foi processado com dados diferentes. Revise o checkout.");
  }
  if (message === "A arte selecionada não está disponível." || message === "Um adicional selecionado não está disponível.") {
    return new OrderConflictError("Uma escolha não está mais disponível. Revise a configuração do produto.");
  }
  if (
    message === "Dados do pedido inválidos." ||
    message === "Item do pedido inválido." ||
    message === "Valor do pedido excede o limite." ||
    message === "Escolha uma arte para o produto." ||
    message === "Revise as escolhas dos adicionais." ||
    message.startsWith("Revise a personalização de ")
  ) {
    return new OrderInputError("Revise os dados do pedido e tente novamente.");
  }
  return new OrderPersistenceError();
}

export function validateOrder(value: unknown): OrderInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new OrderInputError("Dados do pedido inválidos.");
  const data = value as Record<string, unknown>;
  const schemaVersion = data.schemaVersion === undefined ? 1 : data.schemaVersion;
  if (schemaVersion !== 1 && schemaVersion !== 2) throw new OrderInputError("Versão do pedido inválida.");
  if (typeof data.idempotencyKey !== "string" || !uuid.test(data.idempotencyKey)) throw new OrderInputError("Identificador do pedido inválido.");
  if (typeof data.name !== "string" || data.name.trim().length < 2 || data.name.trim().length > 100) throw new OrderInputError("Informe um nome com 2 a 100 caracteres.");
  if (typeof data.phone !== "string" || !/^[\d\s()+-]+$/.test(data.phone) || data.phone.replace(/\D/g, "").length < 10 || data.phone.replace(/\D/g, "").length > 15) throw new OrderInputError("Informe um telefone válido com DDD.");
  if (typeof data.notes !== "string" || data.notes.length > 1000) throw new OrderInputError("As observações devem ter até 1000 caracteres.");
  if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 50) throw new OrderInputError("O carrinho deve ter de 1 a 50 itens.");
  const items = data.items.map((item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new OrderInputError("Item do carrinho inválido.");
    const line = item as Record<string, unknown>;
    if (typeof line.productId !== "string" || !uuid.test(line.productId)) throw new OrderInputError("Produto inválido.");
    if (!Number.isInteger(line.quantity) || typeof line.quantity !== "number" || line.quantity < 1 || line.quantity > 99) throw new OrderInputError("A quantidade deve ser de 1 a 99.");
    if (typeof line.expectedUnitPriceCents !== "number" || !Number.isSafeInteger(line.expectedUnitPriceCents) || line.expectedUnitPriceCents < 0 || line.expectedUnitPriceCents > 2147483647) throw new OrderInputError("Preço do item inválido.");
    if (typeof line.personalization !== "string" || line.personalization.length > 200) throw new OrderInputError("A personalização deve ter até 200 caracteres.");
    const base = { productId: line.productId.toLowerCase(), quantity: line.quantity, personalization: line.personalization.trim(), expectedUnitPriceCents: line.expectedUnitPriceCents };
    if (schemaVersion === 1) {
      if ("artId" in line || "selectedOptions" in line) throw new OrderInputError("Revise a versão da configuração do pedido.");
      return base;
    }
    if (!(line.artId === null || (typeof line.artId === "string" && uuid.test(line.artId)))) {
      throw new OrderInputError("Arte inválida.");
    }
    if (!Array.isArray(line.selectedOptions) || line.selectedOptions.length > MAX_SELECTED_OPTIONS) {
      throw new OrderInputError("Revise as escolhas dos adicionais.");
    }
    const selectedOptions = line.selectedOptions.map((option: unknown) => {
      if (!isRecord(option) || typeof option.productOptionId !== "string" || !uuid.test(option.productOptionId)) {
        throw new OrderInputError("Adicional inválido.");
      }
      return { productOptionId: option.productOptionId.toLowerCase() };
    }).sort((a, b) => a.productOptionId.localeCompare(b.productOptionId));
    if (new Set(selectedOptions.map((option) => option.productOptionId)).size !== selectedOptions.length) {
      throw new OrderInputError("Não repita o mesmo adicional.");
    }
    return { ...base, artId: line.artId?.toLowerCase() ?? null, selectedOptions };
  });
  return { schemaVersion, idempotencyKey: data.idempotencyKey.toLowerCase(), name: data.name.trim(), phone: data.phone.trim(), notes: data.notes.trim(), items };
}

function isOrderItem(item: unknown): item is OrderResult["items"][number] {
  if (!(isRecord(item) && typeof item.name === "string" &&
      typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 99 &&
      isPrice(item.unit_price_cents) && typeof item.personalization === "string" &&
      (item.base_unit_price_cents === undefined || isPrice(item.base_unit_price_cents)) &&
      (item.compare_at_price_cents === undefined || item.compare_at_price_cents === null || isPrice(item.compare_at_price_cents)) &&
      (item.configuration_snapshot === undefined || item.configuration_snapshot === null || isConfigurationSnapshot(item.configuration_snapshot)))) return false;
  return !isConfigurationSnapshot(item.configuration_snapshot) || (isPrice(item.base_unit_price_cents) &&
    item.unit_price_cents === item.base_unit_price_cents +
      item.configuration_snapshot.options.reduce((sum, option) => sum + option.unitPriceCents, 0));
}

export function isOrderResult(value: unknown): value is OrderResult {
  return isRecord(value) && typeof value.id === "string" && uuid.test(value.id) &&
    typeof value.name === "string" && typeof value.phone === "string" && typeof value.notes === "string" &&
    isPrice(value.total_cents) && Array.isArray(value.items) && value.items.length >= 1 && value.items.length <= 50 &&
    value.items.every(isOrderItem) &&
    value.total_cents === value.items.reduce((sum, item) => sum + item.unit_price_cents * item.quantity, 0);
}

export function formatMoney(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

export function whatsappUrl(phone: string, order: OrderResult): string {
  if (!/^[1-9]\d{9,14}$/.test(phone)) throw new Error("Número do WhatsApp da loja não configurado corretamente.");
  const lines = [
    `Olá! Gostaria de conversar sobre o pedido ${order.id}.`,
    `Nome: ${order.name}`,
    `Telefone: ${order.phone}`,
    "",
    ...order.items.map((item) => [
      `• ${item.quantity}x ${item.name} — ${formatMoney(item.unit_price_cents * item.quantity)}`,
      ...(item.personalization ? [`  Personalização: ${item.personalization}`] : []),
      ...(item.configuration_snapshot?.art ? [`  Arte: ${item.configuration_snapshot.art.name}`] : []),
      ...(item.configuration_snapshot?.options.map((option) => `  ${option.groupName}: ${option.name} (+${formatMoney(option.unitPriceCents)} por unidade)`) ?? []),
      ...(item.configuration_snapshot?.kitComponents.length ? [
        `  Composição: ${item.configuration_snapshot.kitComponents.map((component) => `${component.quantity}x ${component.name}`).join(", ")}`,
      ] : []),
    ].join("\n")),
    "",
    `Subtotal: ${formatMoney(order.total_cents)}`,
    "Entrega e pagamento a combinar.",
    ...(order.notes ? [`Observações: ${order.notes}`] : []),
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
