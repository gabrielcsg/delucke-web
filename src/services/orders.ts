import "server-only";
import { supabase } from "@/integrations/supabase";
import type { OrderInput, OrderResult } from "@/types/store";
import { classifyOrderDatabaseError, isOrderResult, OrderPersistenceError } from "@/domain/checkout";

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
      ...(input.schemaVersion === 2 ? {
        configuration_version: 2,
        art_id: item.artId,
        selected_options: item.selectedOptions?.map((option) => ({ product_option_id: option.productOptionId })),
      } : {}),
    })),
  });
  if (error) {
    const classified = classifyOrderDatabaseError(error.code, error.message);
    if (classified instanceof OrderPersistenceError) {
      console.error("Supabase create_order failed.", { code: error.code });
    }
    throw classified;
  }
  if (!isOrderResult(data) || (input.schemaVersion === 2 && data.items.some((item) => !item.configuration_snapshot))) {
    console.error("Supabase create_order returned an invalid order.");
    throw new OrderPersistenceError();
  }
  return data;
}
