import type { Brief, Analysis, Event, User, Role } from "@prisma/client";

/** Actor subset included on Event rows */
export type EventActor = Pick<User, "id" | "name" | "role"> | null;

/** Event with actor included */
export type EventWithActor = Event & { actor: EventActor };

/** Brief with all relations included (used on detail page) */
export type BriefDetail = Brief & {
  analysis: Analysis | null;
  events: EventWithActor[];
  assignedTo: Pick<User, "id" | "name" | "email"> | null;
};

export type { Role };
