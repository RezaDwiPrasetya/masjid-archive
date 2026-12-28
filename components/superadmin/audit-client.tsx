"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DeletionRow {
  id: string;
  workspaceId: string | null;
  workspace: { name: string; slug: string; status: string } | null;
  metadata: { reason?: string | null; requestedByEmail?: string | null } | null;
  createdAt: string;
  status: "OPEN" | "PROCESSED" | "REJECTED";
  resolutionNote: string | null;
  resolvedAt: string | null;
}

interface AuditRow {
  id: string;
  action: string;
  actorId: string | null;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  workspace: { name: string; slug: string } | null;
}

export function SuperAdminAuditClient() {
  const [deletionQueue, setDeletionQueue] = React.useState<DeletionRow[]>([]);
  const [logs, setLogs] = React.useState<AuditRow[]>([]);
  const [actionTypes, setActionTypes] = React.useState<string[]>([]);
  const [actionFilter, setActionFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [noteMap, setNoteMap] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (actionFilter) params.set("action", actionFilter);
    const res = await fetch(`/api/superadmin/audit?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setDeletionQueue(Array.isArray(json.deletionQueue) ? json.deletionQueue : []);
      setLogs(Array.isArray(json.logs) ? json.logs : []);
      setActionTypes(Array.isArray(json.actionTypes) ? json.actionTypes : []);
    }
    setLoading(false);
  }, [actionFilter]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (actionFilter) params.set("action", actionFilter);
    fetch(`/api/superadmin/audit?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setDeletionQueue(Array.isArray(json.deletionQueue) ? json.deletionQueue : []);
        setLogs(Array.isArray(json.logs) ? json.logs : []);
        setActionTypes(Array.isArray(json.actionTypes) ? json.actionTypes : []);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actionFilter]);

  const resolveTicket = async (requestId: string, status: "PROCESSED" | "REJECTED") => {
    setBusyId(requestId);
    setBanner(null);
    try {
      const res = await fetch("/api/superadmin/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId,
          status,
          note: noteMap[requestId] || "",
        }),
      });
      if (res.ok) {
        setBanner(`Permintaan hapus ditandai ${status}.`);
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  const csvUrl = actionFilter
    ? `/api/superadmin/audit?format=csv&action=${encodeURIComponent(actionFilter)}`
    : "/api/superadmin/audit?format=csv";

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
            <ShieldCheck size={14} />
            <span>Kepatuhan &amp; Jejak Audit</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Audit Log Global &amp; Antrean Hapus
          </h1>
          <p className="text-xs sm:text-sm text-[#c2eed0]/85">
            Tindak lanjuti permintaan penghapusan masjid (UU PDP) dan tinjau seluruh aktivitas sensitif lintas sistem.
          </p>
        </div>
        <a
          href={csvUrl}
          download
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-white text-[#0e3824] text-xs font-bold hover:bg-[#edf2eb] shrink-0"
        >
          <Download size={14} />
          Ekspor CSV
        </a>
      </section>

      {banner && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{banner}</span>
        </div>
      )}

      {/* Deletion Queue */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Trash2 size={17} className="text-rose-700" />
          <h2 className="text-base font-bold text-[#111a14]">
            Antrean Permintaan Hapus Masjid ({deletionQueue.length})
          </h2>
        </div>

        {deletionQueue.length === 0 ? (
          <p className="text-xs text-[#404c44]">Tidak ada permintaan penghapusan workspace.</p>
        ) : (
          <div className="space-y-3">
            {deletionQueue.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-[#d0dbd2] bg-[#f8faf6] p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-x-2">
                    {req.workspaceId ? (
                      <Link
                        href={`/superadmin/masjid/${req.workspaceId}`}
                        className="font-bold text-sm text-[#0e3824] hover:underline"
                      >
                        {req.workspace?.name || req.workspaceId}
                      </Link>
                    ) : (
                      <span className="font-bold text-sm">Workspace telah dihapus</span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        req.status === "OPEN"
                          ? "bg-amber-100 text-amber-800"
                          : req.status === "PROCESSED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <span className="text-[#404c44]">
                    {new Date(req.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
                <p className="text-[#404c44]">
                  Pemohon: <strong>{req.metadata?.requestedByEmail || "-"}</strong> | Alasan:{" "}
                  {req.metadata?.reason || "(tidak diisi)"}
                </p>
                {req.status === "OPEN" ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      value={noteMap[req.id] || ""}
                      onChange={(e) =>
                        setNoteMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Catatan tindak lanjut admin..."
                      className="h-9 rounded-lg bg-white text-xs border-[#d0dbd2]"
                    />
                    <Button
                      size="sm"
                      disabled={busyId === req.id}
                      onClick={() => resolveTicket(req.id, "PROCESSED")}
                      className="h-9 rounded-lg bg-[#0e3824] hover:bg-[#1b4d36] text-white text-xs font-bold cursor-pointer"
                    >
                      Tandai Diproses
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === req.id}
                      onClick={() => resolveTicket(req.id, "REJECTED")}
                      className="h-9 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Tolak
                    </Button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#404c44]">
                    Catatan resolusi: {req.resolutionNote || "-"}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Global Audit Logs */}
      <section className="rounded-2xl border border-[#d0dbd2] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#111a14]">
            Log Aktivitas Global ({logs.length})
          </h2>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-9 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
          >
            <option value="">Semua Aksi</option>
            {actionTypes.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#404c44]">
            <Loader2 size={16} className="animate-spin text-[#0e3824]" />
            <span>Memuat log audit...</span>
          </div>
        ) : (
          <div className="divide-y divide-[#edf2eb] text-xs">
            {logs.map((log) => (
              <div key={log.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="space-x-2">
                    <span className="font-bold text-[#0e3824]">{log.action}</span>
                    {log.workspace && (
                      <span className="text-[#404c44]">({log.workspace.name})</span>
                    )}
                    <span className="text-[#404c44]">{log.entityType}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[#404c44]">
                      {new Date(log.createdAt).toLocaleString("id-ID")}
                    </span>
                    {log.metadata !== null && log.metadata !== undefined && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === log.id ? null : log.id)
                        }
                        className="font-bold text-[#0e3824] hover:underline cursor-pointer"
                      >
                        {expandedId === log.id ? "Tutup" : "JSON"}
                      </button>
                    )}
                  </div>
                </div>
                {expandedId === log.id && (
                  <pre className="text-[11px] bg-[#f8faf6] border border-[#edf2eb] rounded-lg p-2.5 overflow-x-auto text-[#404c44]">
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
