"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface WorkspaceDetailPayload {
  workspace: {
    id: string;
    slug: string;
    name: string;
    legalTitle: string | null;
    address: string | null;
    city: string | null;
    chairpersonName: string | null;
    isDemo: boolean;
    isPublicPortalEnabled: boolean;
    showDonorNamesPublicly: boolean;
    status: string;
    createdAt: string;
    members: Array<{
      id: string;
      role: string;
      joinedAt: string;
      user: { id: string; name: string | null; email: string | null; emailVerified: string | null };
    }>;
    subscription: {
      planCode: string;
      status: string;
      currentPeriodEnd: string | null;
      billingOrders: Array<{
        orderId: string;
        planCode: string;
        grossAmount: number;
        status: string;
        paymentType: string | null;
        paidAt: string | null;
        createdAt: string;
      }>;
    } | null;
    _count: {
      reports: number;
      attachments: number;
      transactions: number;
      donors: number;
      treasuryTransfers: number;
    };
  };
  entitlement: {
    planCode: string;
    effectiveStatus: string;
    hasProAccess: boolean;
    aiQuota: { used: number; limit: number; limitType: string };
    storageQuota: { usedBytes: number; limitBytes: number };
    planLimits: {
      memberCount: number;
      maxMembers: number;
      reportsThisMonth: number;
      maxReportsPerMonth: number | null;
    };
  };
  effectiveStatus: string;
  auditLogs: Array<{
    id: string;
    actorId: string | null;
    action: string;
    entityType: string;
    metadata: unknown;
    createdAt: string;
  }>;
}

function fmtRupiah(n: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(n);
}

function fmtBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function SuperAdminWorkspaceDetailClient({ workspaceId }: { workspaceId: string }) {
  const [data, setData] = React.useState<WorkspaceDetailPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const load = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/superadmin/workspaces/${encodeURIComponent(workspaceId)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setData(null);
        return;
      }
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const applyAction = async (payload: Record<string, unknown>, successText: string) => {
    if (reason.trim().length < 3) {
      setFeedback({
        type: "error",
        text: "Isi alasan tindakan (minimal 3 karakter) sebelum menjalankan aksi root.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/superadmin/workspaces/${encodeURIComponent(workspaceId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Aksi gagal dijalankan." });
        return;
      }
      setReason("");
      await load();
      setFeedback({ type: "success", text: successText });
    } catch {
      setFeedback({ type: "error", text: "Gangguan koneksi ke server." });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex items-center justify-center gap-2 text-sm text-[#404c44]">
        <Loader2 size={16} className="animate-spin text-[#0e3824]" />
        <span>Memuat detail masjid...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900 space-y-3">
        <p>Masjid tidak ditemukan.</p>
        <Link href="/superadmin/masjid" className="font-bold underline">
          Kembali ke direktori masjid
        </Link>
      </div>
    );
  }

  const { workspace, entitlement, auditLogs } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          href="/superadmin/masjid"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#404c44] hover:text-[#0e3824]"
        >
          <ArrowLeft size={14} /> Kembali ke Direktori Masjid
        </Link>
        <Link
          href={`/m/${workspace.slug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0e3824] hover:underline"
        >
          <span>Buka Portal /m/{workspace.slug}</span>
          <ExternalLink size={12} />
        </Link>
      </div>

      {/* Header */}
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-bold">
              {workspace.status}
            </span>
            <span className="rounded-full bg-emerald-400/20 text-[#c2eed0] px-3 py-0.5 text-[10px] font-bold">
              {entitlement.planCode} ({entitlement.effectiveStatus})
            </span>
            {workspace.isDemo && (
              <span className="rounded-full bg-[#b8860b] px-3 py-0.5 text-[10px] font-bold">
                DEMO
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{workspace.name}</h1>
          <p className="text-xs text-[#c2eed0]/85">
            {workspace.legalTitle || workspace.name}
            {workspace.city ? ` (${workspace.city})` : ""}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
          <div className="rounded-2xl bg-[#1b4d36] p-3 border border-white/10">
            <div className="text-[#c2eed0]">AI</div>
            <div className="font-bold text-base tabular-nums mt-0.5">
              {entitlement.aiQuota.used}/{entitlement.aiQuota.limit}
            </div>
          </div>
          <div className="rounded-2xl bg-[#1b4d36] p-3 border border-white/10">
            <div className="text-[#c2eed0]">Storage</div>
            <div className="font-bold text-sm tabular-nums mt-1">
              {fmtBytes(entitlement.storageQuota.usedBytes)}
            </div>
          </div>
          <div className="rounded-2xl bg-[#1b4d36] p-3 border border-white/10">
            <div className="text-[#c2eed0]">Laporan</div>
            <div className="font-bold text-base tabular-nums mt-0.5">
              {workspace._count.reports}
            </div>
          </div>
          <div className="rounded-2xl bg-[#1b4d36] p-3 border border-white/10">
            <div className="text-[#c2eed0]">Transaksi</div>
            <div className="font-bold text-base tabular-nums mt-0.5">
              {workspace._count.transactions}
            </div>
          </div>
        </div>
      </section>

      <div className="rounded-2xl border border-[#d0dbd2] bg-[#edf2eb] px-4 py-3 text-xs text-[#404c44] flex items-center gap-2">
        <ShieldCheck size={15} className="text-[#0e3824] shrink-0" />
        <span>
          Privasi UU PDP aktif: panel ini hanya menampilkan metadata, kuota, dan tagihan. Daftar nama donatur serta rincian kas jemaah tetap privat milik masjid.
        </span>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-xs font-medium flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Root Actions */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#111a14]">Aksi Root Administrator</h2>
        <div className="space-y-1.5">
          <label htmlFor="root-reason" className="text-xs font-semibold text-[#404c44]">
            Alasan tindakan (wajib tercatat di AuditLog)
          </label>
          <Input
            id="root-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Grant Founding Partner 1 tahun untuk pilot Subang"
            className="h-10 rounded-xl border-[#d0dbd2]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#404c44]">Status &amp; Visibilitas Workspace</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { status: workspace.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" },
                    `Status workspace diperbarui.`
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-bold cursor-pointer"
              >
                {workspace.status === "ACTIVE" ? "Tangguhkan (Suspend)" : "Aktifkan Kembali"}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { isPublicPortalEnabled: !workspace.isPublicPortalEnabled },
                    "Visibilitas portal publik diperbarui."
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                {workspace.isPublicPortalEnabled ? "Tutup Portal Publik" : "Buka Portal Publik"}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { isDemo: !workspace.isDemo },
                    "Flag demo workspace diperbarui."
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                {workspace.isDemo ? "Ubah jadi REAL" : "Tandai DEMO"}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#404c44]">Override Paket &amp; Langganan</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { subscriptionAction: "GRANT_PRO_YEARLY" },
                    "Paket PRO_YEARLY (+365 hari) berhasil diberikan."
                  )
                }
                className="rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white text-xs font-bold cursor-pointer"
              >
                Grant Pro Tahunan (+365 hr)
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { subscriptionAction: "GRANT_PRO_MONTHLY" },
                    "Paket PRO_MONTHLY (+30 hari) berhasil diberikan."
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                +30 Hari Pro
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { subscriptionAction: "SET_STARTER" },
                    "Langganan dikembalikan ke STARTER."
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-semibold cursor-pointer"
              >
                Set Starter
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  applyAction(
                    { subscriptionAction: "SET_SUSPENDED" },
                    "Langganan ditangguhkan (SUSPENDED)."
                  )
                }
                variant="outline"
                className="rounded-xl text-xs font-semibold border-rose-300 text-rose-700 cursor-pointer"
              >
                Suspend Langganan
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Members & Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#111a14]">
            Pengurus Terdaftar ({workspace.members.length}/{entitlement.planLimits.maxMembers})
          </h2>
          <div className="divide-y divide-[#edf2eb] text-xs">
            {workspace.members.map((m) => (
              <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold truncate">{m.user.name || "Tanpa Nama"}</div>
                  <div className="text-[#404c44] truncate">{m.user.email}</div>
                </div>
                <span className="rounded-full bg-[#edf2eb] px-2.5 py-0.5 text-[10px] font-bold text-[#0e3824] shrink-0">
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#111a14]">Riwayat Tagihan</h2>
          {!workspace.subscription?.billingOrders.length ? (
            <p className="text-xs text-[#404c44] py-4">Belum ada order pembayaran.</p>
          ) : (
            <div className="divide-y divide-[#edf2eb] text-xs">
              {workspace.subscription.billingOrders.map((o) => (
                <div key={o.orderId} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-[11px]">{o.orderId}</div>
                    <div className="text-[#404c44]">
                      {o.planCode} ({o.paymentType || "belum dipilih"})
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold tabular-nums">{fmtRupiah(o.grossAmount)}</div>
                    <span className="text-[10px] font-bold text-[#0e3824]">{o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Audit Logs */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-3">
        <h2 className="text-base font-bold text-[#111a14]">Jejak Audit Terbaru (30 Entri)</h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#404c44]">Belum ada catatan audit.</p>
        ) : (
          <div className="divide-y divide-[#edf2eb] text-xs">
            {auditLogs.map((log) => (
              <div key={log.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-[#0e3824]">{log.action}</span>
                  <span className="text-[#404c44]">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
                {log.metadata !== null && log.metadata !== undefined && (
                  <pre className="text-[11px] bg-[#f8faf6] border border-[#edf2eb] rounded-lg p-2 overflow-x-auto text-[#404c44]">
                    {JSON.stringify(log.metadata, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
