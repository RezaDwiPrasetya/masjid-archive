import Link from "next/link";
import { notFound } from "next/navigation";
import { EyeOff } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolvePublicWorkspace } from "@/lib/workspace-context";
import { getAvailableYears } from "@/lib/period-filter";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";
import { DonorsClient } from "@/components/donors-client";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  return {
    title: workspace
      ? `Daftar Donatur | ${workspace.name}`
      : "Daftar Donatur Tidak Ditemukan",
  };
}

export default async function PublicMosqueDonorsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace) notFound();

  const entitlement = await getWorkspaceEntitlement(workspace.id);
  const publicBrand = {
    name: workspace.name,
    slug: workspace.slug,
    subtitle: workspace.city ? `${workspace.city} · Rekap Infaq` : "Rekap Donatur",
    isDemo: workspace.isDemo,
  };

  if (!workspace.showDonorNamesPublicly) {
    const anonAgg = await prisma.transaction.aggregate({
      where: {
        workspaceId: workspace.id,
        isVerified: true,
        type: "pemasukan",
      },
      _sum: { amount: true },
      _count: { id: true },
    });
    const total = Number(anonAgg._sum.amount ?? 0);

    return (
      <AppShell active="/donatur" forcePublicMode publicBrand={publicBrand}>
        <PageShell>
          <div className="space-y-6">
            <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                {workspace.name}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                Rekap Infaq Masuk
              </h1>
              <p className="text-sm text-emerald-100/80 mt-2 max-w-2xl">
                Sesuai kebijakan privasi pengurus {workspace.name}, identitas donatur disamarkan menjadi Hamba Allah pada portal publik.
              </p>
              <div className="mt-5 text-3xl font-extrabold tabular-nums">
                {new Intl.NumberFormat("id-ID", {
                  style: "currency",
                  currency: "IDR",
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(total)}
              </div>
              <p className="text-xs text-emerald-200 mt-1">
                Total dari {anonAgg._count.id} transaksi infaq terverifikasi
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 flex items-start gap-3 text-sm text-slate-600 shadow-2xs">
              <EyeOff className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-slate-900">Daftar Nama Donatur Disembunyikan</p>
                <p className="text-xs text-slate-500">
                  Laporan nominal keseluruhan dan arsip buku kas mingguan tetap dapat ditinjau di{" "}
                  <Link
                    href={`/m/${workspace.slug}`}
                    className="font-semibold text-emerald-800 hover:underline"
                  >
                    beranda portal {workspace.name}
                  </Link>
                  .
                </p>
              </div>
            </div>

            {entitlement.entitlements.showWatermark && (
              <footer className="pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
                Dikelola dengan{" "}
                <Link href="/" className="font-bold text-emerald-800 hover:underline">
                  Masjid Archive
                </Link>
              </footer>
            )}
          </div>
        </PageShell>
      </AppShell>
    );
  }

  const availableYears = await getAvailableYears(workspace.id);
  const donorsWithVerifiedTransactions = await prisma.donor.findMany({
    where: { workspaceId: workspace.id },
    select: {
      id: true,
      name: true,
      transactions: {
        where: {
          workspaceId: workspace.id,
          isVerified: true,
          type: "pemasukan",
        },
        select: { amount: true },
      },
    },
  });

  const donors = donorsWithVerifiedTransactions
    .map((d) => ({
      id: d.id,
      name: d.name,
      totalContribution: d.transactions.reduce((sum, t) => sum + Number(t.amount), 0),
      donationCount: d.transactions.length,
    }))
    .filter((d) => d.donationCount > 0)
    .sort(
      (a, b) =>
        b.totalContribution - a.totalContribution || a.name.localeCompare(b.name)
    );

  const anonymousAgg = await prisma.transaction.aggregate({
    where: {
      workspaceId: workspace.id,
      isVerified: true,
      type: "pemasukan",
      donorId: null,
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  return (
    <AppShell active="/donatur" forcePublicMode publicBrand={publicBrand}>
      <DonorsClient
        donors={donors}
        anonymous={{
          totalContribution: Number(anonymousAgg._sum.amount ?? 0),
          donationCount: anonymousAgg._count.id,
        }}
        availableYears={availableYears}
        workspaceSlug={workspace.slug}
        basePath={`/m/${workspace.slug}`}
      />
    </AppShell>
  );
}
