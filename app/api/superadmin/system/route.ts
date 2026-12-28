import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parsePlatformAdminEmails, requirePlatformSuperAdmin } from "@/lib/super-admin";
import { isMidtransProduction } from "@/lib/midtrans";
import { PLAN_CATALOG } from "@/lib/subscription";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requirePlatformSuperAdmin(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  const pingStart = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  const dbLatencyMs = Date.now() - pingStart;

  const [
    workspaces,
    users,
    reports,
    attachments,
    transactions,
    donors,
    billingOrders,
    paymentEvents,
    auditLogs,
    latestMigrations,
  ] = await Promise.all([
    prisma.workspace.count(),
    prisma.user.count(),
    prisma.report.count(),
    prisma.attachment.count(),
    prisma.transaction.count(),
    prisma.donor.count(),
    prisma.billingOrder.count(),
    prisma.paymentEvent.count(),
    prisma.auditLog.count(),
    prisma.$queryRaw<Array<{ migration_name: string; finished_at: Date | null }>>`
      SELECT migration_name, finished_at
      FROM "_prisma_migrations"
      WHERE rolled_back_at IS NULL
      ORDER BY finished_at DESC NULLS LAST
      LIMIT 5
    `.catch(() => []),
  ]);

  // Boolean-only environment status (TIDAK pernah mengirim nilai rahasia)
  const envChecks = [
    { key: "DATABASE_URL", configured: Boolean(process.env.DATABASE_URL?.trim()), group: "Database" },
    { key: "NEXTAUTH_SECRET", configured: Boolean(process.env.NEXTAUTH_SECRET?.trim()), group: "Auth" },
    { key: "GOOGLE_CLIENT_ID", configured: Boolean(process.env.GOOGLE_CLIENT_ID?.trim()), group: "Auth" },
    { key: "GOOGLE_CLIENT_SECRET", configured: Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()), group: "Auth" },
    { key: "PLATFORM_ADMIN_EMAILS", configured: parsePlatformAdminEmails().size > 0, group: "Root Admin" },
    { key: "RESEND_API_KEY", configured: Boolean(process.env.RESEND_API_KEY?.trim()), group: "Email" },
    { key: "EMAIL_FROM", configured: Boolean(process.env.EMAIL_FROM?.trim()), group: "Email" },
    { key: "OTP_PEPPER", configured: Boolean(process.env.OTP_PEPPER?.trim()), group: "Email" },
    { key: "NEXT_PUBLIC_APP_URL", configured: Boolean(process.env.NEXT_PUBLIC_APP_URL?.trim()), group: "App" },
    { key: "SUPABASE_URL", configured: Boolean(process.env.SUPABASE_URL?.trim()), group: "Storage" },
    { key: "SUPABASE_SERVICE_ROLE_KEY", configured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()), group: "Storage" },
    { key: "GEMINI_API_KEY", configured: Boolean(process.env.GEMINI_API_KEY?.trim()), group: "AI" },
    { key: "MIDTRANS_SERVER_KEY", configured: Boolean(process.env.MIDTRANS_SERVER_KEY?.trim()), group: "Payment" },
    { key: "NEXT_PUBLIC_MIDTRANS_CLIENT_KEY", configured: Boolean(process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim()), group: "Payment" },
  ];

  const isProdMidtrans = isMidtransProduction();

  return NextResponse.json({
    runtime: {
      nodeEnv: process.env.NODE_ENV || "development",
      midtransMode: isProdMidtrans ? "PRODUCTION" : "SANDBOX",
      demoSimulateBlocked: process.env.NODE_ENV === "production" || isProdMidtrans,
      dbLatencyMs,
      serverTime: new Date().toISOString(),
    },
    tableCounts: {
      workspaces,
      users,
      reports,
      attachments,
      transactions,
      donors,
      billingOrders,
      paymentEvents,
      auditLogs,
    },
    latestMigrations,
    envChecks,
    planCatalog: Object.values(PLAN_CATALOG),
  });
}
