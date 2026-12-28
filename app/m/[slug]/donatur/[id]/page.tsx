import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, ExternalLink, FileText, Receipt, User } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { resolvePublicWorkspace } from "@/lib/workspace-context";
import { AppShell } from "@/components/app-shell";
import { PageShell } from "@/components/page-shell";

export const dynamic = "force-dynamic";

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace || !workspace.showDonorNamesPublicly) {
    return { title: "Profil Donatur Tidak Tersedia" };
  }
  const donor = await prisma.donor.findFirst({
    where: { id, workspaceId: workspace.id },
    select: { name: true },
  });
  return {
    title: donor ? `${donor.name} | ${workspace.name}` : "Profil Donatur Tidak Ditemukan",
  };
}

export default async function PublicMosqueDonorDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const workspace = await resolvePublicWorkspace(slug);
  if (!workspace || !workspace.showDonorNamesPublicly) {
    notFound();
  }

  const donor = await prisma.donor.findFirst({
    where: { id, workspaceId: workspace.id },
    include: {
      transactions: {
        where: {
          workspaceId: workspace.id,
          isVerified: true,
          type: "pemasukan",
        },
        include: {
          report: { select: { id: true, reportDate: true } },
        },
        orderBy: [{ transactionDate: "desc" }, { id: "desc" }],
      },
    },
  });

  if (!donor) {
    notFound();
  }

  const totalContribution = donor.transactions.reduce((s, t) => s + Number(t.amount), 0);
  const averagePerDonation =
    donor.transactions.length > 0 ? totalContribution / donor.transactions.length : 0;
  const basePath = `/m/${workspace.slug}`;

  return (
    <AppShell
      active="/donatur"
      forcePublicMode
      publicBrand={{
        name: workspace.name,
        slug: workspace.slug,
        subtitle: workspace.city ? `${workspace.city} · Profil Donatur` : "Profil Donatur",
        isDemo: workspace.isDemo,
      }}
    >
      <PageShell>
        <div className="space-y-6">
          <div className="space-y-4">
            <Link
              href={`${basePath}/donatur`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft size={14} /> Kembali ke Daftar Donatur
            </Link>
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0e3824] text-white">
                <User size={24} className="text-emerald-300" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {donor.name}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Profil donatur tercatat dalam buku kas DKM {workspace.name}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 flex flex-wrap items-baseline gap-6 sm:gap-10">
            <div>
              <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                Total Kontribusi Terverifikasi
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
                {formatRupiah(totalContribution)}
              </div>
            </div>
            <div className="border-l border-emerald-400/20 pl-6">
              <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                Frekuensi
              </span>
              <div className="text-xl font-bold tabular-nums mt-1">
                {donor.transactions.length} kali
              </div>
            </div>
            <div className="border-l border-emerald-400/20 pl-6">
              <span className="text-xs text-emerald-200 font-bold uppercase tracking-wider block">
                Rata-rata per Infaq
              </span>
              <div className="text-xl font-bold tabular-nums mt-1">
                {formatRupiah(averagePerDonation)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100 shadow-2xs">
            {donor.transactions.map((tx) => {
              const txDate = tx.transactionDate ?? tx.report.reportDate;
              const dateStr = new Date(txDate).toLocaleDateString("id-ID", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              });
              return (
                <div
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <Receipt size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {tx.description || "Infaq Kas Masjid"}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                        <Calendar size={12} />
                        <span>{dateStr}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="text-base font-bold text-emerald-800 tabular-nums">
                      +{formatRupiah(Number(tx.amount))}
                    </span>
                    <Link
                      href={`${basePath}/laporan/${tx.reportId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-emerald-800 border border-slate-200 px-3 py-1.5 rounded-xl"
                    >
                      <FileText size={13} />
                      <span>Laporan</span>
                      <ExternalLink size={10} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </PageShell>
    </AppShell>
  );
}
