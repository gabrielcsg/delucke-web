import "server-only";
import { supabase } from "@/integrations/supabase";
import type { OrderInput, OrderResult } from "@/types/store";
import { classifyOrderDatabaseError, OrderPersistenceError } from "@/domain/checkout";

export async function createOrder(input: OrderInput): Promise<OrderResult> {
  const { data, error } = await supabase("service").rpc("create_order", {
    p_idempotency_key: input.idempotencyKey,
    p_name: input.name,
    p_phone: input.phone,
    p_notes: input.notes,
    p_items: input.items.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
      personalization: item.personalization,
      expected_unit_price_cents: item.expectedUnitPriceCents,
    })),
  });
  if (error) {
    const classified = classifyOrderDatabaseError(error.code, error.message);
    if (classified instanceof OrderPersistenceError) {
      console.error("Supabase create_order failed.", { code: error.code });
    }
    throw classified;
  }
  return data as OrderResult;
}
