import { NextRequest, NextResponse } from "next/server";
import { requireSession } from "@/lib/session";
import { addClient, removeClient } from "@/lib/sse";
import { randomUUID } from "crypto";

// Must run on Node.js — Edge runtime does not support the in-memory SSE map
export const runtime = "nodejs";

export async function GET(_req: NextRequest) {
  // 1. Auth guard
  try {
    await requireSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = randomUUID();
  const encoder = new TextEncoder();

  let intervalId: ReturnType<typeof setInterval>;

  const stream = new ReadableStream({
    start(controller) {
      addClient(clientId, controller);

      // Initial connection confirmation
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "CONNECTED" })}\n\n`)
      );

      // Keepalive ping every 25 s to prevent proxy timeouts
      intervalId = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          clearInterval(intervalId);
          removeClient(clientId);
        }
      }, 25_000);
    },

    cancel() {
      clearInterval(intervalId);
      removeClient(clientId);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      // Disable buffering on Nginx / proxies
      "X-Accel-Buffering": "no",
    },
  });
}
