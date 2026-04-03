import { createHmac } from "crypto";
import * as fs from "fs";
import * as path from "path";

// ---------------------------------------------------------------------------
// Load env from .env.local without requiring dotenv as a runtime dep
// ---------------------------------------------------------------------------
function loadEnv() {
  const envPath = path.resolve(__dirname, "../.env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv();

// ---------------------------------------------------------------------------
// Test payload
// ---------------------------------------------------------------------------
const payload = {
  title: "E-commerce dashboard for retail chain",
  description:
    "We need a web-based dashboard for our retail chain with real-time inventory tracking, " +
    "sales analytics, staff management, and integration with our existing POS system. " +
    "Must support 50+ concurrent users and work on mobile devices.",
  budgetRange: "BETWEEN_15K_50K",
  urgency: "WITHIN_3_MONTHS",
  contactName: "Alex Johnson",
  contactEmail: "alex@retailchain.example.com",
};

async function main() {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) {
    console.error("❌  WEBHOOK_SECRET not set in .env.local");
    process.exit(1);
  }

  const baseUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const url = `${baseUrl}/api/webhooks/intake`;

  const body = JSON.stringify(payload);
  const signature = createHmac("sha256", secret).update(body, "utf8").digest("hex");

  console.log(`→  POST ${url}`);
  console.log(`→  Signature: ${signature.slice(0, 16)}…`);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-webhook-signature": signature,
    },
    body,
  });

  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  console.log(`\n← Status: ${res.status}`);
  console.log("← Body:  ", JSON.stringify(data, null, 2));

  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error("Unexpected error:", err);
  process.exit(1);
});
