import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function proxy(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", request.url);
    return NextResponse.redirect(loginUrl);
  }

  const role = (token.role as string | undefined)?.trim().toUpperCase();
  const platformRole = (token.platformRole as string | undefined)?.trim().toUpperCase();

  // Rute /superadmin khusus Administrator Platform (SUPER_ADMIN)
  if (request.nextUrl.pathname.startsWith("/superadmin")) {
    if (platformRole !== "SUPER_ADMIN") {
      const forbiddenUrl = new URL("/?error=forbidden", request.url);
      return NextResponse.redirect(forbiddenUrl);
    }
  }

  // Rute /dashboard, /unggah, & /langganan khusus staf DKM (OWNER, ADMIN, atau BENDAHARA)
  if (
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/unggah") ||
    request.nextUrl.pathname.startsWith("/langganan")
  ) {
    if (role !== "OWNER" && role !== "ADMIN" && role !== "BENDAHARA") {
      const forbiddenUrl = new URL("/?error=forbidden", request.url);
      return NextResponse.redirect(forbiddenUrl);
    }
  }

  // Rute /pengguna & /pengaturan khusus Administrator sistem (OWNER atau ADMIN)
  if (
    request.nextUrl.pathname.startsWith("/pengguna") ||
    request.nextUrl.pathname.startsWith("/pengaturan")
  ) {
    if (role !== "OWNER" && role !== "ADMIN") {
      const forbiddenUrl = new URL("/?error=forbidden", request.url);
      return NextResponse.redirect(forbiddenUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard",
    "/dashboard/:path*",
    "/unggah",
    "/unggah/:path*",
    "/langganan",
    "/langganan/:path*",
    "/pengguna",
    "/pengguna/:path*",
    "/pengaturan",
    "/pengaturan/:path*",
    "/superadmin",
    "/superadmin/:path*",
  ],
};
