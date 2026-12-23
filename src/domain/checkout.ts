import type { OrderInput, OrderResult } from "../types/store.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  if (
    message === "Dados do pedido inválidos." ||
    message === "Item do pedido inválido." ||
    message === "Valor do pedido excede o limite." ||
    message.startsWith("Revise a personalização de ")
  ) {
    return new OrderInputError("Revise os dados do pedido e tente novamente.");
  }
  return new OrderPersistenceError();
}

export function validateOrder(value: unknown): OrderInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new OrderInputError("Dados do pedido inválidos.");
  const data = value as Record<string, unknown>;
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
    return { productId: line.productId, quantity: line.quantity, personalization: line.personalization.trim(), expectedUnitPriceCents: line.expectedUnitPriceCents };
  });
  return { idempotencyKey: data.idempotencyKey, name: data.name.trim(), phone: data.phone.trim(), notes: data.notes.trim(), items };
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
    ...order.items.map((item) => `• ${item.quantity}x ${item.name} — ${formatMoney(item.unit_price_cents * item.quantity)}${item.personalization ? `\n  Personalização: ${item.personalization}` : ""}`),
    "",
    `Subtotal: ${formatMoney(order.total_cents)}`,
    "Entrega e pagamento a combinar.",
    ...(order.notes ? [`Observações: ${order.notes}`] : []),
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}
