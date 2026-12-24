import type { CartItem, OrderInput, OrderResult } from "../types/store.ts";
import { isRecord, uuidPattern } from "./catalog.ts";
import { isOrderResult, validateOrder } from "./checkout.ts";

export type Confirmation = { order: OrderResult; whatsappUrl: string };
export type CheckoutSession = { fingerprint: string; key: string; confirmation?: Confirmation };
export type CheckoutPayload = Omit<OrderInput, "idempotencyKey">;

export function isConfirmation(value: unknown): value is Confirmation {
  if (!isRecord(value) || !isOrderResult(value.order) || typeof value.whatsappUrl !== "string") return false;
  try {
    const url = new URL(value.whatsappUrl);
    return url.protocol === "https:" && url.hostname === "wa.me" && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

export function sessionOrder(session: CheckoutSession): OrderInput {
  const payload: unknown = JSON.parse(session.fingerprint);
  if (!isRecord(payload)) throw new Error("Sessão do checkout inválida.");
  return validateOrder({ ...payload, idempotencyKey: session.key });
}

export function parseCheckoutSession(value: unknown): CheckoutSession {
  if (!isRecord(value) || typeof value.fingerprint !== "string" || typeof value.key !== "string" ||
    !uuidPattern.test(value.key) || (value.confirmation !== undefined && !isConfirmation(value.confirmation))) {
    throw new Error("Sessão do checkout inválida.");
  }
  const session = { fingerprint: value.fingerprint, key: value.key,
    ...(isConfirmation(value.confirmation) ? { confirmation: value.confirmation } : {}) };
  sessionOrder(session);
  return session;
}

export function checkoutPayload(items: CartItem[], name: string, phone: string, notes: string): CheckoutPayload {
  return { schemaVersion: 2, name, phone, notes, items: items.map((item) => ({
    productId: item.productId, quantity: item.quantity, personalization: item.personalization,
    expectedUnitPriceCents: item.priceCents, artId: item.configuration?.art?.id ?? null,
    selectedOptions: item.configuration?.options.map((option) => ({ productOptionId: option.productOptionId }))
      .sort((a, b) => a.productOptionId.localeCompare(b.productOptionId)) ?? [],
  })) };
}

export function prepareCheckoutSession(payload: CheckoutPayload, previous: CheckoutSession | null, createKey: () => string) {
  if (previous) {
    const previousInput = sessionOrder(previous);
    const noNewChoices = payload.items.every((item) => !item.artId && !item.selectedOptions?.length);
    const candidate = previousInput.schemaVersion === 1 && noNewChoices
      ? { name: payload.name, phone: payload.phone, notes: payload.notes, items: payload.items.map((item) => ({
        productId: item.productId, quantity: item.quantity, personalization: item.personalization,
        expectedUnitPriceCents: item.expectedUnitPriceCents,
      })) }
      : payload;
    const currentInput = validateOrder({ ...candidate, idempotencyKey: previous.key });
    if (JSON.stringify(previousInput) === JSON.stringify(currentInput)) {
      return { session: previous, input: previousInput };
    }
  }
  const session = { fingerprint: JSON.stringify(payload), key: createKey() };
  return { session, input: sessionOrder(session) };
}
