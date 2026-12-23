import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { RateLimitUnavailableError } from "@/domain/order-handler";
import type { RateLimitDecision } from "@/domain/order-handler";

const WINDOW_SECONDS = 15 * 60;
const MAX_REQUESTS = 5;

const INCREMENT_SCRIPT = [
  "local count = redis.call('INCR', KEYS[1])",
  "if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end",
  "return {count, redis.call('TTL', KEYS[1])}",
].join("\n");

function getClientIp(request: Request): string {
  const address = request.headers.get("x-real-ip")?.trim();
  if (address && isIP(address)) return address.toLowerCase();
  if (process.env.NODE_ENV !== "production") return "local-development";
  throw new RateLimitUnavailableError();
}

export async function checkOrderRateLimit(request: Request): Promise<RateLimitDecision> {
  const endpoint = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!endpoint || !token) throw new RateLimitUnavailableError();

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new RateLimitUnavailableError();
  }
  const localHttp = process.env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((url.protocol !== "https:" && !localHttp) || url.username || url.password || url.hash) {
    throw new RateLimitUnavailableError();
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(nowSeconds / WINDOW_SECONDS);
  const expiresIn = WINDOW_SECONDS - (nowSeconds % WINDOW_SECONDS) + 1;
  const clientIp = getClientIp(request);
  const ipHash = createHmac("sha256", token).update(clientIp).digest("hex");
  const key = `lucke:order:${ipHash}:${bucket}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["EVAL", INCREMENT_SCRIPT, "1", key, String(expiresIn)]),
      signal: AbortSignal.timeout(2_000),
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    throw new RateLimitUnavailableError();
  }
  if (!response.ok) throw new RateLimitUnavailableError();

  let result: unknown;
  try {
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object" || !("result" in payload)) throw new Error();
    result = payload.result;
  } catch {
    throw new RateLimitUnavailableError();
  }
  if (
    !Array.isArray(result) ||
    typeof result[0] !== "number" ||
    !Number.isInteger(result[0]) ||
    typeof result[1] !== "number" ||
    !Number.isInteger(result[1])
  ) {
    throw new RateLimitUnavailableError();
  }

  const [count, ttl] = result;
  return count > MAX_REQUESTS
    ? { allowed: false, retryAfterSeconds: Math.max(1, ttl) }
    : { allowed: true };
}
