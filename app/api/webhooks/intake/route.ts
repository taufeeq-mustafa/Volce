export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifyWebhookSignature } from "@/lib/hmac";
import { intakeFormSchema } from "@/lib/validations/brief";
import { webhookRateLimit } from "@/lib/rate-limit";
import { createBriefFromInput } from "@/lib/create-brief";
import { triggerAnalysis } from "@/lib/ai";
import { redis } from "@/lib/redis";
import { createHmac } from "crypto";

export async function POST(request: NextRequest) {
  // 1. Read raw body as text for HMAC verification
  const rawBody = await request.text();

  // 2. Verify HMAC signature
  const signature = request.headers.get("x-webhook-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  // 3. Parse JSON
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  // 4. Validate with shared schema
  const result = await intakeFormSchema.safeParseAsync(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(result.error) },
      { status: 422 }
    );
  }

  // 5. Rate limit — keyed on a hash of the payload to prevent replay spam
  const payloadHash = createHmac("sha256", "ratelimit")
    .update(rawBody)
    .digest("hex")
    .slice(0, 16);
  const { success } = await webhookRateLimit.limit(payloadHash);
  if (!success) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  // 6. Create Brief + Event (source: WEBHOOK), fire-and-forget analysis
  const brief = await createBriefFromInput(result.data, "WEBHOOK");
  await redis.del("analytics:v1");
  triggerAnalysis(brief.id);

  // 7. Respond
  return NextResponse.json({ received: true, briefId: brief.id }, { status: 200 });
}
