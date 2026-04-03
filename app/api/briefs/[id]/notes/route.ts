export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { broadcast } from "@/lib/sse";
import { EventType } from "@prisma/client";

const noteSchema = z.object({
  content: z.string().min(1, "Note cannot be empty").max(2000, "Note too long"),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireSession();
  const { id: briefId } = await params;

  // N+1 safe: select only needed fields — no relation loops
  const brief = await prisma.brief.findUnique({
    where: { id: briefId },
    select: { id: true, assignedToId: true },
  });
  if (!brief) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }
  if (user.role === "REVIEWER" && brief.assignedToId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const result = noteSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(result.error) },
      { status: 422 }
    );
  }

  const event = await prisma.event.create({
    data: {
      briefId,
      actorId: user.id,
      type: EventType.NOTE,
      payload: { content: result.data.content },
    },
    include: { actor: { select: { id: true, name: true } } },
  });

  broadcast({
    type: "NEW_NOTE",
    briefId,
    note: {
      id: event.id,
      content: result.data.content,
      actorId: user.id,
      actorName: user.name,
      createdAt: event.createdAt.toISOString(),
    },
  });

  return NextResponse.json({ data: event }, { status: 201 });
}
