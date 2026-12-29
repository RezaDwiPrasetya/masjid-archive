import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { DEFAULT_PUBLIC_WORKSPACE_SLUG } from "@/lib/workspace-context";
import { SaasLandingPage } from "@/components/landing/saas-landing-page";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Masjid Archive | Foto Buku Kas, Laporan Jamaah Beres Tanpa Ketik Ulang",
  description:
    "Platform arsip digital buku kas masjid, verifikasi bendahara, ekspor PDF berkop DKM, dan portal transparansi jemaah. Mulai gratis hari ini.",
};

interface HomePageProps {
  searchParams?: Promise<{ view?: string; error?: string }>;
}

export default async function HomePage({ searchParams }: HomePageProps = {}) {
  const session = await getServerSession(authOptions);
  const resolved = searchParams ? await searchParams : undefined;
  const isPublicPreview = resolved?.view === "public";
  const isForbiddenRedirect = resolved?.error === "forbidden";

  // Hindari redirect loop bila proxy mengarahkan ke /?error=forbidden karena cookie JWT lama belum sinkron
  if (isStaff(session) && !isPublicPreview && !isForbiddenRedirect) {
    redirect("/dashboard");
  }

  const demoSlug = process.env.DEMO_WORKSPACE_SLUG?.trim().toLowerCase() || "masjid-demo";
  const caseStudySlug = DEFAULT_PUBLIC_WORKSPACE_SLUG;

  let caseStudyStats = { reports: 69, transactions: 239, donors: 32 };
  try {
    const ws = await prisma.workspace.findUnique({
      where: { slug: caseStudySlug },
      select: { id: true },
    });
    if (ws) {
      const [reports, transactions, donors] = await Promise.all([
        prisma.report.count({ where: { workspaceId: ws.id } }),
        prisma.transaction.count({
          where: { workspaceId: ws.id, isVerified: true },
        }),
        prisma.donor.count({ where: { workspaceId: ws.id } }),
      ]);
      caseStudyStats = { reports, transactions, donors };
    }
  } catch {
    // Fallback aman bila database sedang tidak terjangkau saat render
  }

  return (
    <SaasLandingPage
      demoSlug={demoSlug}
      caseStudySlug={caseStudySlug}
      caseStudyStats={caseStudyStats}
      isAuthenticated={Boolean(session?.user?.id)}
    />
  );
}
