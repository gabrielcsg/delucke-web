import {
  OrderConflictError,
  OrderInputError,
  validateOrder,
  whatsappUrl,
} from "./checkout.ts";
import type { OrderInput, OrderResult } from "../types/store";

export const MAX_ORDER_BODY_BYTES = 64 * 1024;

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("Rate limiting is unavailable.");
    this.name = "RateLimitUnavailableError";
  }
}

class InvalidRequestError extends Error {}
class RequestBodyTooLargeError extends Error {}

type OrderHandlerDependencies = {
  checkRateLimit: (request: Request) => Promise<RateLimitDecision>;
  createOrder: (input: OrderInput) => Promise<OrderResult>;
  getWhatsAppNumber: () => string | undefined;
  logError?: (message: string) => void;
};

function jsonResponse(body: unknown, status: number, headers?: HeadersInit): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...Object.fromEntries(new Headers(headers)) },
  });
}

async function readJsonBody(request: Request): Promise<unknown> {
  const rawLength = request.headers.get("content-length");
  if (rawLength !== null) {
    const length = rawLength.trim();
    if (!/^\d+$/.test(length)) throw new InvalidRequestError();
    if (BigInt(length) > BigInt(MAX_ORDER_BODY_BYTES)) throw new RequestBodyTooLargeError();
  }

  if (!request.body) throw new InvalidRequestError();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await reader.read();
      } catch {
        throw new InvalidRequestError();
      }
      if (result.done) break;
      totalBytes += result.value.byteLength;
      if (totalBytes > MAX_ORDER_BODY_BYTES) {
        try {
          await reader.cancel();
        } catch {
          console.warn("Unable to cancel oversized order request body.");
        }
        throw new RequestBodyTooLargeError();
      }
      chunks.push(result.value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return JSON.parse(text) as unknown;
  } catch {
    throw new InvalidRequestError();
  }
}

export function createOrderHandler(dependencies: OrderHandlerDependencies) {
  const logError = dependencies.logError ?? ((message: string) => console.error(message));
  return async function POST(request: Request): Promise<Response> {
    let rateLimit: RateLimitDecision;
    try {
      rateLimit = await dependencies.checkRateLimit(request);
    } catch {
      logError("Order rate limiter unavailable.");
      return jsonResponse({ error: "Não foi possível processar o pedido agora. Tente novamente." }, 503);
    }

    if (!rateLimit.allowed) {
      const retryAfter = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds));
      return jsonResponse(
        { error: "Muitas tentativas de pedido. Aguarde antes de tentar novamente." },
        429,
        { "Retry-After": String(retryAfter) },
      );
    }

    let input: OrderInput;
    try {
      input = validateOrder(await readJsonBody(request));
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return jsonResponse({ error: "Pedido muito grande." }, 413);
      }
      if (error instanceof OrderInputError) {
        return jsonResponse({ error: error.message }, 400);
      }
      if (error instanceof InvalidRequestError || error instanceof SyntaxError) {
        return jsonResponse({ error: "Corpo da requisição inválido." }, 400);
      }
      console.error("Unable to read order request body.");
      return jsonResponse({ error: "Não foi possível processar o pedido. Tente novamente." }, 500);
    }

    const number = dependencies.getWhatsAppNumber();
    if (!number || !/^[1-9]\d{9,14}$/.test(number)) {
      logError("Store WhatsApp number is not configured.");
      return jsonResponse({ error: "A loja ainda não está configurada para receber pedidos." }, 503);
    }

    try {
      const order = await dependencies.createOrder(input);
      return jsonResponse(
        { order, whatsappUrl: whatsappUrl(number, order) },
        200,
        { "Cache-Control": "no-store" },
      );
    } catch (error) {
      if (error instanceof OrderInputError) {
        return jsonResponse({ error: error.message }, 400);
      }
      if (error instanceof OrderConflictError) {
        return jsonResponse({ error: error.message }, 409);
      }
      logError("Unable to create order.");
      return jsonResponse({ error: "Não foi possível registrar o pedido. Tente novamente." }, 500);
    }
  };
}
