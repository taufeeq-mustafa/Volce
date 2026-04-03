import { createHmac, timingSafeEqual } from "crypto";

export function verifyWebhookSignature(
  body: string,
  signature: string | null
): boolean {
  if (!signature) return false;

  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return false;

  try {
    const expected = createHmac("sha256", secret)
      .update(body, "utf8")
      .digest("hex");

    const expectedBuf = Buffer.from(expected, "hex");
    // Strip optional "sha256=" prefix senders may add
    const incoming = signature.startsWith("sha256=")
      ? signature.slice(7)
      : signature;
    const incomingBuf = Buffer.from(incoming, "hex");

    if (expectedBuf.length !== incomingBuf.length) return false;

    return timingSafeEqual(expectedBuf, incomingBuf);
  } catch {
    return false;
  }
}
