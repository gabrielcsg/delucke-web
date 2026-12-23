import { test } from "node:test";
import assert from "node:assert/strict";
import { getClientIp } from "../src/integrations/client-ip.ts";

function request(headers: Record<string, string>) {
  return new Request("https://example.test/api/pedidos", { headers });
}

test("estratégia local usa identidade compartilhada e ignora cabeçalhos do cliente", () => {
  const identity = getClientIp(request({}), "local", undefined, "development");
  assert.equal(identity, "local-development");
  assert.equal(getClientIp(request({ "x-real-ip": "203.0.113.7" }), "local", undefined, "development"), identity);
  assert.equal(getClientIp(request({ "x-forwarded-for": "198.51.100.1" }), "local", undefined, "development"), identity);
});

test("estratégia local falha fechado fora do desenvolvimento e em ambiente Vercel", () => {
  for (const environment of [undefined, "production", "test"]) {
    assert.equal(getClientIp(request({}), "local", undefined, environment), null);
  }
  assert.equal(getClientIp(request({}), "local", "1", "development"), null);
  assert.equal(getClientIp(request({}), undefined, undefined, "development"), null);
});

test("usa x-real-ip somente na estratégia Vercel e normaliza IPv4 e IPv6", () => {
  assert.equal(getClientIp(request({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }), "vercel", "1"), "203.0.113.7");
  assert.equal(getClientIp(request({ "x-real-ip": "2001:0DB8:0:0:0:0:0:1" }), "vercel", "1"), "2001:db8::1");
  assert.equal(getClientIp(request({ "x-real-ip": "::ffff:203.0.113.7" }), "vercel", "1"), "203.0.113.7");
});

test("falha fechado sem estratégia explícita ou sem ambiente Vercel", () => {
  const input = request({ "x-real-ip": "203.0.113.7" });
  assert.equal(getClientIp(input, undefined, "1"), null);
  assert.equal(getClientIp(input, "cloudflare", "1"), null);
  assert.equal(getClientIp(input, "vercel", undefined), null);
  assert.equal(getClientIp(input, "vercel", "0"), null);
});

test("rejeita cabeçalhos ausentes, inválidos ou múltiplos e não usa alternativas", () => {
  for (const headers of [
    { "x-forwarded-for": "203.0.113.7" },
    { "cf-connecting-ip": "203.0.113.7" },
    { "x-real-ip": "invalid" },
    { "x-real-ip": "203.0.113.1, 203.0.113.2" },
    { "x-real-ip": "fe80::1%lo" },
  ]) {
    assert.equal(getClientIp(request(headers), "vercel", "1"), null);
  }
});
