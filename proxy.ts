import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  // No session → redirect to login
  if (!session) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // REVIEWER trying to access admin-only area → 403
  if (
    pathname.startsWith("/dashboard/admin") &&
    session.user?.role !== "ADMIN"
  ) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  return NextResponse.next();
});

export const config = {
  // Only run on dashboard routes — public routes and API are unaffected
  matcher: ["/dashboard/:path*"],
};
