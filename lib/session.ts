import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Role } from "@prisma/client";
import type { SessionUser } from "@/lib/auth";

/**
 * Server-side guard. Call at the top of any Server Component or Route Handler
 * that requires authentication.
 *
 * @param role - If provided, the user must have exactly this role.
 * @returns The authenticated SessionUser.
 * @throws Redirects to /login when unauthenticated.
 * @throws 403 Response when role requirement is not met.
 */
export async function requireSession(role?: Role): Promise<SessionUser> {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const user = session.user as SessionUser;

  if (role && user.role !== role) {
    throw new Response("Forbidden", { status: 403 });
  }

  return user;
}
