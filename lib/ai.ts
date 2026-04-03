import { prisma } from "@/lib/prisma";
import { AnalysisStatus, EventType, type Brief } from "@prisma/client";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Result schema — exported so API routes can reuse it
// ---------------------------------------------------------------------------

export const analysisResultSchema = z.object({
  features: z.array(z.string()),
  category: z.enum(["WEB_APP", "MOBILE", "AI_ML", "AUTOMATION", "INTEGRATION"]),
  effortMin: z.number().int().nonnegative(),
  effortMax: z.number().int().nonnegative(),
  techStack: z.array(z.string()),
  complexity: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;

// ---------------------------------------------------------------------------
// Core AI call
// ---------------------------------------------------------------------------

export async function analyzeBrief(brief: Brief): Promise<AnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set — cannot run AI analysis.");
  }

  const modelName = process.env.GOOGLE_GENAI_MODEL_NAME ?? "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  const prompt = `You are a software project analyst. Respond ONLY with valid JSON — no markdown, no explanation.

Analyze this project brief and return a JSON object matching this schema exactly:
{
  "features": ["string"],
  "category": "WEB_APP | MOBILE | AI_ML | AUTOMATION | INTEGRATION",
  "effortMin": number,
  "effortMax": number,
  "techStack": ["string"],
  "complexity": 1 | 2 | 3 | 4 | 5
}

Brief:
Title: ${brief.title}
Description: ${brief.description}
Budget: ${brief.budgetRange}
Urgency: ${brief.urgency}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: "You are a software project analyst. Respond ONLY with valid JSON matching the schema. No markdown, no explanation." }],
      },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 8192,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini request failed: ${res.status} ${res.statusText} — ${text}`);
  }

  const json = await res.json() as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  // Strip optional ```json ... ``` fences
  let cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/m, "")
    .trim();

  // Extract first {...} block in case there's surrounding text
  if (!cleaned.startsWith("{")) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) cleaned = match[0];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`AI returned non-JSON content: ${raw}`);
  }

  const result = analysisResultSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error(
      `AI response failed schema validation: ${JSON.stringify(result.error.flatten())}`
    );
  }

  return result.data;
}

// ---------------------------------------------------------------------------
// Fire-and-forget orchestrator
// ---------------------------------------------------------------------------

export async function triggerAnalysis(briefId: string): Promise<void> {
  try {
    // 1. Fetch brief
    const brief = await prisma.brief.findUniqueOrThrow({
      where: { id: briefId },
    });

    // 2. Mark as PROCESSING
    await prisma.analysis.upsert({
      where: { briefId },
      update: { status: AnalysisStatus.PROCESSING },
      create: {
        briefId,
        status: AnalysisStatus.PROCESSING,
        features: [],
        category: "WEB_APP",
        effortMin: 0,
        effortMax: 0,
        techStack: [],
        complexity: 0,
      },
    });

    // 3. Run AI
    const result = await analyzeBrief(brief);

    // 4. Persist result + event
    await prisma.$transaction([
      prisma.analysis.upsert({
        where: { briefId },
        update: {
          status: AnalysisStatus.COMPLETE,
          features: result.features,
          category: result.category,
          effortMin: result.effortMin,
          effortMax: result.effortMax,
          techStack: result.techStack,
          complexity: result.complexity,
          updatedAt: new Date(),
        },
        create: {
          briefId,
          status: AnalysisStatus.COMPLETE,
          features: result.features,
          category: result.category,
          effortMin: result.effortMin,
          effortMax: result.effortMax,
          techStack: result.techStack,
          complexity: result.complexity,
        },
      }),
      prisma.event.create({
        data: {
          briefId,
          type: EventType.ANALYSIS_COMPLETE,
          payload: {
            effortMin: result.effortMin,
            effortMax: result.effortMax,
            complexity: result.complexity,
          },
        },
      }),
    ]);

    // 5. Broadcast SSE (Sprint 5 — guarded so missing module never breaks this)
    try {
      const { broadcast } = await import("@/lib/sse");
      broadcast({ type: "ANALYSIS_COMPLETE", briefId });
    } catch {}
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[triggerAnalysis] failed for", briefId, "—", message);

    // Store failure in DB without throwing
    try {
      await prisma.$transaction([
        prisma.analysis.upsert({
          where: { briefId },
          update: { status: AnalysisStatus.FAILED },
          create: {
            briefId,
            status: AnalysisStatus.FAILED,
            features: [],
            category: "WEB_APP",
            effortMin: 0,
            effortMax: 0,
            techStack: [],
            complexity: 0,
          },
        }),
        prisma.event.create({
          data: {
            briefId,
            type: EventType.ANALYSIS_FAILED,
            payload: { error: message },
          },
        }),
      ]);
    } catch (innerErr) {
      console.error(
        "[triggerAnalysis] also failed to persist error state",
        innerErr
      );
    }
  }
}
