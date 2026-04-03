export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { requireSession } from "@/lib/session";
import { broadcast } from "@/lib/sse";
import { EventType } from "@prisma/client";

// ---------------------------------------------------------------------------
// GET /api/briefs/:id
// ---------------------------------------------------------------------------

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireSession();
  const { id } = await params;

  // N+1 safe: all relations (analysis, events+actor, assignedTo) in one query
  const brief = await prisma.brief.findUnique({
    where: { id },
    include: {
      analysis: true,
      events: {
        include: { actor: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "asc" },
      },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  });

  if (!brief) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }

  // REVIEWER may only access their own assigned briefs
  if (user.role === "REVIEWER" && brief.assignedToId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ data: brief });
}

const patchSchema = z.object({
  stage: z.enum(["NEW", "UNDER_REVIEW", "PROPOSAL_SENT", "WON", "ARCHIVED"]).optional(),
  assignedToId: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // 1. Auth — ADMIN only for all mutations
  let user;
  try {
    user = await requireSession("ADMIN");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;

  // 2. Parse + validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const result = patchSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(result.error) },
      { status: 422 }
    );
  }

  const { stage, assignedToId } = result.data;

  if (!stage && assignedToId === undefined) {
    return NextResponse.json(
      { error: "Provide at least one of: stage, assignedToId" },
      { status: 400 }
    );
  }

  // 3. Fetch current brief
  const brief = await prisma.brief.findUnique({ where: { id } });
  if (!brief) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }

  // 4a. Stage change
  if (stage && stage !== brief.stage) {
    const [updated] = await prisma.$transaction([
      prisma.brief.update({ where: { id }, data: { stage } }),
      prisma.event.create({
        data: {
          briefId: id,
          actorId: user.id,
          type: EventType.STAGE_CHANGE,
          payload: { from: brief.stage, to: stage },
        },
      }),
    ]);

    // Invalidate analytics cache
    await redis.del("analytics:v1");

    broadcast({ type: "STAGE_CHANGE", briefId: id, newStage: stage });

    return NextResponse.json({ data: updated });
  }

  // 4b. Assignment
  if (assignedToId !== undefined) {
    const [updated] = await prisma.$transaction([
      prisma.brief.update({ where: { id }, data: { assignedToId } }),
      prisma.event.create({
        data: {
          briefId: id,
          actorId: user.id,
          type: EventType.ASSIGNMENT,
          payload: { assignedToId },
        },
      }),
    ]);

    broadcast({ type: "ASSIGNMENT", briefId: id, assignedToId });

    return NextResponse.json({ data: updated });
  }

  // Stage was provided but was the same value — no-op
  return NextResponse.json({ data: brief });
}
