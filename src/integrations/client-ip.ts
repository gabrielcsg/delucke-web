import { isIP } from "node:net";

export function getClientIp(
  request: Request,
  strategy: string | undefined,
  vercel: string | undefined,
  nodeEnv?: string,
): string | null {
  if (strategy === "local") {
    return nodeEnv === "development" && !vercel ? "local-development" : null;
  }
  if (strategy !== "vercel" || vercel !== "1") return null;

  const address = request.headers.get("x-real-ip")?.trim();
  if (!address || address.includes("%")) return null;
  const version = isIP(address);
  if (version === 4) return address;
  if (version !== 6) return null;

  const normalized = new URL(`http://[${address}]/`).hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(normalized);
  if (mapped) {
    const high = parseInt(mapped[1]!, 16);
    const low = parseInt(mapped[2]!, 16);
    return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }
  return normalized;
}
