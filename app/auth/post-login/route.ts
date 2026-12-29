import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getServerSession } from "next-auth/next";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { isPlatformSuperAdmin } from "@/lib/workspace-context";

export const dynamic = "force-dynamic";

/**
 * Endpoint post-login pintar:
 * Mengarahkan staf (BENDAHARA / ADMIN) langsung ke halaman kerja utama (/unggah),
 * sedangkan akun publik / Jamaah diarahkan ke halaman arsip (/ atau callbackUrl asli).
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  let isUserStaff = isStaff(session);
  let isSuperAdmin = isPlatformSuperAdmin(session);

  // Fallback membaca langsung dari token JWT jika session adapter sedang sinkronisasi
  if (!isUserStaff || !isSuperAdmin) {
    const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
    const role = (token?.role as string | undefined)?.trim().toUpperCase();
    const platformRole = (token?.platformRole as string | undefined)?.trim().toUpperCase();
    if (role === "OWNER" || role === "ADMIN" || role === "BENDAHARA") {
      isUserStaff = true;
    }
    if (platformRole === "SUPER_ADMIN") {
      isSuperAdmin = true;
    }
  }

  const rawTarget = request.nextUrl.searchParams.get("callbackUrl");
  const target =
    rawTarget &&
    rawTarget.startsWith("/") &&
    !rawTarget.startsWith("//") &&
    !rawTarget.startsWith("/login") &&
    !rawTarget.startsWith("/auth/post-login")
      ? rawTarget
      : null;

  if (target && target.startsWith("/superadmin") && isSuperAdmin) {
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Pengguna baru yang datang dari alur daftar masjid atau undangan pengurus diarahkan langsung ke tujuan tersebut
  if (target && (target === "/daftar" || target.startsWith("/undang/"))) {
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Jika pengguna adalah staf DKM (Bendahara / Admin / Owner), bawa langsung ke dashboard atau tujuan spesifik
  if (isUserStaff) {
    if (target && target !== "/") {
      return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Jika pengguna adalah Super Admin murni tanpa keanggotaan masjid, arahkan ke panel root
  if (isSuperAdmin) {
    return NextResponse.redirect(new URL("/superadmin", request.url));
  }

  // Pengguna tanpa role staf (Jamaah / Calon Staf yang belum diverifikasi) diarahkan ke halaman status pending
  return NextResponse.redirect(new URL("/pending", request.url));
}
