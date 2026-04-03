export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { triggerAnalysis } from "@/lib/ai";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSession("ADMIN");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  const brief = await prisma.brief.findUnique({ where: { id } });
  if (!brief) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }

  // Fire-and-forget — same pattern as initial analysis
  triggerAnalysis(id).catch(() => {});

  return NextResponse.json({ ok: true });
}
