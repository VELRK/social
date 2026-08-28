import { createHmac, timingSafeEqual } from "node:crypto";

export const GRAPH_API_VERSION = "v21.0";

export function verifyMetaSignature(signature: string, rawBody: string, appSecret: string): boolean {
  if (!signature || !appSecret) return false;
  const expected = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function verifyMetaHubChallenge(
  verifyToken: string | undefined,
  mode: string | undefined,
  token: string | undefined,
  challenge: string | undefined
): string | null {
  if (mode === "subscribe" && token && verifyToken && token === verifyToken && challenge) {
    return challenge;
  }
  return null;
}
