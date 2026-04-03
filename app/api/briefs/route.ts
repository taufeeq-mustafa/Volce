export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { formRateLimit, getIP } from "@/lib/rate-limit";
import { z } from "zod";
import { intakeFormSchema } from "@/lib/validations/brief";
import { createBriefFromInput } from "@/lib/create-brief";
import { triggerAnalysis } from "@/lib/ai";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { Stage } from "@prisma/client";

// ---------------------------------------------------------------------------
// GET /api/briefs — cursor-based pagination
// ---------------------------------------------------------------------------

const listQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  stage: z.nativeEnum(Stage).optional(),
  search: z.string().optional(),
});

export async function GET(request: NextRequest) {
  await requireSession();

  const { searchParams } = request.nextUrl;
  const parsed = listQuerySchema.safeParse({
    cursor: searchParams.get("cursor") ?? undefined,
    limit: searchParams.get("limit") ?? undefined,
    stage: searchParams.get("stage") ?? undefined,
    search: searchParams.get("search") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query params", details: z.flattenError(parsed.error) },
      { status: 400 }
    );
  }

  const { cursor, limit, stage, search } = parsed.data;

  const where = {
    ...(stage && { stage }),
    ...(search && {
      OR: [
        { title: { contains: search, mode: "insensitive" as const } },
        { contactName: { contains: search, mode: "insensitive" as const } },
        { contactEmail: { contains: search, mode: "insensitive" as const } },
      ],
    }),
  };

  // N+1 safe: uses include — analysis and assignedTo fetched in one query
  const rows = await prisma.brief.findMany({
    where,
    take: limit + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    include: {
      analysis: { select: { complexity: true, category: true, status: true } },
      assignedTo: { select: { id: true, name: true } },
    },
  });

  const hasNextPage = rows.length > limit;
  const items = hasNextPage ? rows.slice(0, -1) : rows;
  const nextCursor = hasNextPage ? items[items.length - 1]!.id : null;

  return NextResponse.json({ items, nextCursor, hasNextPage });
}

export async function POST(request: NextRequest) {
  // 1. Rate limiting
  const ip = getIP(request);
  const { success } = await formRateLimit.limit(ip);
  if (!success) {
    return NextResponse.json(
      { error: "Too many requests. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  // 2. Parse body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // 3. Validate
  const result = await intakeFormSchema.safeParseAsync(body);
  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", details: z.flattenError(result.error) },
      { status: 422 }
    );
  }

  // 4. Create Brief + Event
  const brief = await createBriefFromInput(result.data, "FORM");

  // 5. Invalidate analytics cache — new brief changes stage + total counts
  await redis.del("analytics:v1");

  // 6. Fire-and-forget AI analysis
  triggerAnalysis(brief.id);

  return NextResponse.json(
    { data: { id: brief.id, message: "Brief submitted successfully" } },
    { status: 201 }
  );
}
