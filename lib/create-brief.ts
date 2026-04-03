import { prisma } from "@/lib/prisma";
import { BriefSource, EventType, type Brief } from "@prisma/client";
import type { IntakeFormInput } from "@/lib/validations/brief";

export async function createBriefFromInput(
  input: IntakeFormInput,
  source: BriefSource
): Promise<Brief> {
  const brief = await prisma.brief.create({
    data: {
      title: input.title,
      description: input.description,
      budgetRange: input.budgetRange,
      urgency: input.urgency,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      source,
      stage: "NEW",
      events: {
        create: {
          type: EventType.STAGE_CHANGE,
          payload: { from: null, to: "NEW" },
        },
      },
    },
  });

  return brief;
}
