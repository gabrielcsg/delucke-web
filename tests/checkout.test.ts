import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classifyOrderDatabaseError,
  OrderConflictError,
  OrderInputError,
  validateOrder,
  whatsappUrl,
} from "../src/domain/checkout.ts";
import {
  createOrderHandler,
  MAX_ORDER_BODY_BYTES,
} from "../src/domain/order-handler.ts";
import type { OrderInput, OrderResult } from "../src/types/store.ts";

const valid = {
  idempotencyKey: "9fd61198-ad85-4aa7-91f9-554b296f3c10",
  name: " Ana ",
  phone: "(11) 99999-9999",
  notes: "",
  items: [{
    productId: "e4ea67a3-ebfd-42f3-a292-3f12218cfa8a",
    quantity: 2,
    personalization: "  Ana & João  ",
    expectedUnitPriceCents: 4290,
  }],
};

const orderResult: OrderResult = {
  id: "c1f02f1d-5746-4f17-8d03-1c11fdcd19a1",
  name: "Ana",
  phone: "(11) 99999-9999",
  notes: "",
  total_cents: 8580,
  items: [{
    name: "Caneca",
    quantity: 2,
    unit_price_cents: 4290,
    personalization: "Ana",
  }],
};

function makeHandler(overrides: {
  checkRateLimit?: (request: Request) => Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }>;
  createOrder?: (input: OrderInput) => Promise<OrderResult>;
} = {}) {
  return createOrderHandler({
    checkRateLimit: overrides.checkRateLimit ?? (async () => ({ allowed: true })),
    createOrder: overrides.createOrder ?? (async () => orderResult),
    getWhatsAppNumber: () => "5511999999999",
    logError: () => {},
  });
}

function requestWithBody(body: string, headers: HeadersInit = {}): Request {
  return new Request("https://store.example/api/pedidos", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

function requestWithStream(stream: ReadableStream<Uint8Array>, headers: HeadersInit = {}): Request {
  return new Request("https://store.example/api/pedidos", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: stream,
    duplex: "half",
  } as RequestInit);
}

async function postValidOrder(createOrder?: (input: OrderInput) => Promise<OrderResult>) {
  return makeHandler({ createOrder })(requestWithBody(JSON.stringify(valid)));
}

test("valida e normaliza dados do pedido", () => {
  const result = validateOrder(valid);
  assert.equal(result.name, "Ana");
  assert.equal(result.items[0]?.personalization, "Ana & João");
  assert.equal(result.items[0]?.expectedUnitPriceCents, 4290);
});

test("rejeita carrinho vazio, quantidade inválida e preço adulterado", () => {
  assert.throws(() => validateOrder({ ...valid, items: [] }), /carrinho/);
  assert.throws(() => validateOrder({ ...valid, items: [{ ...valid.items[0], quantity: 100 }] }), /quantidade/);
  assert.throws(() => validateOrder({ ...valid, items: [{ ...valid.items[0], expectedUnitPriceCents: -1 }] }), /Preço/);
  assert.throws(() => validateOrder({ ...valid, phone: "invalid" }), /telefone/);
});

test("formata mensagem do WhatsApp e codifica conteúdo personalizado", () => {
  const url = whatsappUrl("5511999999999", {
    id: "pedido-1", name: "Ana", phone: "(11) 99999-9999", notes: "Com & carinho", total_cents: 8580,
    items: [{ name: "Caneca", quantity: 2, unit_price_cents: 4290, personalization: "Ana & João" }],
  });
  const parsed = new URL(url);
  assert.equal(parsed.hostname, "wa.me");
  assert.equal(parsed.pathname, "/5511999999999");
  assert.match(parsed.searchParams.get("text")!, /Ana & João/);
  assert.match(parsed.searchParams.get("text")!, /85,80/);
  assert.throws(() => whatsappUrl("abc", {} as never), /WhatsApp/);
});

test("rejeita corpos acima de 64 KB durante leitura, mesmo sem Content-Length", async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(MAX_ORDER_BODY_BYTES));
      controller.enqueue(new Uint8Array(1));
    },
    cancel() {
      cancelled = true;
    },
  });
  const response = await makeHandler()(requestWithStream(stream));
  assert.equal(response.status, 413);
  assert.equal(cancelled, true);

  const declaredOversize = await makeHandler()(
    requestWithBody("{}", { "content-length": String(MAX_ORDER_BODY_BYTES + 1) }),
  );
  assert.equal(declaredOversize.status, 413);
});

test("rejeita Content-Length inválido e JSON inválido como HTTP 400", async () => {
  const invalidLength = await makeHandler()(requestWithBody("{}", { "content-length": "unknown" }));
  assert.equal(invalidLength.status, 400);
  const negativeLength = await makeHandler()(requestWithBody("{}", { "content-length": "-1" }));
  assert.equal(negativeLength.status, 400);

  const invalidJson = await makeHandler()(requestWithBody("{"));
  assert.equal(invalidJson.status, 400);
  assert.deepEqual(await invalidJson.json(), { error: "Corpo da requisição inválido." });
});

test("retorna HTTP 400 para dados inválidos sem chamar o banco", async () => {
  let called = false;
  const response = await makeHandler({
    createOrder: async () => {
      called = true;
      return orderResult;
    },
  })(requestWithBody(JSON.stringify({ ...valid, phone: "inválido" })));
  assert.equal(response.status, 400);
  assert.equal(called, false);
  assert.deepEqual(await response.json(), { error: "Informe um telefone válido com DDD." });
});

test("retorna HTTP 409 para produto indisponível e preço alterado", async () => {
  const databaseErrors = [
    ["Um produto não está mais disponível. Atualize seu carrinho.", "Um produto não está mais disponível. Revise o carrinho."],
    ["O preço de Caneca mudou. Remova o item e adicione novamente para conferir o valor atual.", "O preço de um produto mudou. Revise o carrinho."],
  ];

  for (const [databaseMessage, publicMessage] of databaseErrors) {
    const mapped = classifyOrderDatabaseError("P0001", databaseMessage);
    assert.ok(mapped instanceof OrderConflictError);
    const response = await postValidOrder(async () => { throw mapped; });
    assert.equal(response.status, 409);
    const body = await response.json();
    assert.deepEqual(body, { error: publicMessage });
    assert.doesNotMatch(JSON.stringify(body), /Caneca mudou|Atualize seu carrinho/);
  }
});

test("mapeia erros de dados emitidos pelo banco para HTTP 400", async () => {
  const mapped = classifyOrderDatabaseError("P0001", "Revise a personalização de Caneca.");
  assert.ok(mapped instanceof OrderInputError);
  const response = await postValidOrder(async () => { throw mapped; });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Revise os dados do pedido e tente novamente." });
});

test("retorna erro interno genérico sem expor detalhes do banco", async () => {
  const response = await postValidOrder(async () => {
    throw classifyOrderDatabaseError("XX000", "SQL, senha e detalhes internos");
  });
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    error: "Não foi possível registrar o pedido. Tente novamente.",
  });
});

test("retorna HTTP 429 e Retry-After quando o limite distribuído é excedido", async () => {
  let bodyRead = false;
  const request = {
    headers: new Headers(),
    get body() {
      bodyRead = true;
      return null;
    },
  } as Request;
  const response = await makeHandler({
    checkRateLimit: async () => ({ allowed: false, retryAfterSeconds: 30 }),
  })(request);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "30");
  assert.equal(bodyRead, false);
});

test("falha fechado com resposta genérica quando o rate limiter está indisponível", async () => {
  const response = await makeHandler({
    checkRateLimit: async () => { throw new Error("Redis token and SQL details"); },
  })(requestWithBody(JSON.stringify(valid)));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    error: "Não foi possível processar o pedido agora. Tente novamente.",
  });
});

test("mapeia apenas mensagens de negócio reconhecidas do banco", () => {
  assert.ok(classifyOrderDatabaseError("P0001", "O preço de Caneca mudou.").name === "OrderConflictError");
  assert.ok(classifyOrderDatabaseError("P0001", "mensagem inesperada com SQL").name === "OrderPersistenceError");
  assert.ok(classifyOrderDatabaseError("XX000", "credencial").name === "OrderPersistenceError");
});

test("mapeia indisponibilidade de escolhas para 409 e seleções incompletas para 400", async () => {
  for (const [message, status] of [
    ["A arte selecionada não está disponível.", 409],
    ["Um adicional selecionado não está disponível.", 409],
    ["Escolha uma arte para o produto.", 400],
    ["Revise as escolhas dos adicionais.", 400],
  ] as const) {
    const response = await postValidOrder(async () => { throw classifyOrderDatabaseError("P0001", message); });
    assert.equal(response.status, status);
  }
});
