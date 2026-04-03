export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { redis } from "@/lib/redis";
import { requireSession } from "@/lib/session";
import { EventType } from "@prisma/client";

const overrideSchema = z.object({
  effortMin: z.number().int().nonnegative().optional(),
  effortMax: z.number().int().nonnegative().optional(),
  techStack: z.array(z.string()).optional(),
  complexity: z.union([
    z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5),
  ]).optional(),
  overrideReason: z
    .string()
    .min(10, "Override reason must be at least 10 characters"),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireSession("ADMIN");
  const { id: briefId } = await params;

  const brief = await prisma.brief.findUnique({
    where: { id: briefId },
    include: { analysis: true },
  });
  if (!brief) {
    return NextResponse.json({ error: "Brief not found" }, { status: 404 });
  }
  if (!brief.analysis) {
    return NextResponse.json(
      { error: "No analysis exists for this brief yet" },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const result = overrideSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(result.error) },
      { status: 422 }
    );
  }

  const { overrideReason, ...changes } = result.data;

  const [analysis] = await prisma.$transaction([
    prisma.analysis.update({
      where: { briefId },
      data: {
        ...changes,
        overrideReason,
        overriddenAt: new Date(),
        overriddenById: user.id,
      },
    }),
    prisma.event.create({
      data: {
        briefId,
        actorId: user.id,
        type: EventType.OVERRIDE,
        payload: { changes, overrideReason },
      },
    }),
  ]);

  // Complexity changes affect analytics averages — bust the cache
  await redis.del("analytics:v1");

  return NextResponse.json({ data: analysis });
}
