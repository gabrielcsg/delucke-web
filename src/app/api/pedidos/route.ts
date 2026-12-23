import { createOrderHandler } from "@/domain/order-handler";
import { checkOrderRateLimit } from "@/integrations/order-rate-limit";
import { createOrder } from "@/services/orders";

export const runtime = "nodejs";

export const POST = createOrderHandler({
  checkRateLimit: checkOrderRateLimit,
  createOrder,
  getWhatsAppNumber: () => process.env.STORE_WHATSAPP_NUMBER,
});
