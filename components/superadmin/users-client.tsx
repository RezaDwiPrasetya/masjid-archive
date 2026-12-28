"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface PlatformUserRow {
  id: string;
  name: string | null;
  email: string | null;
  emailVerified: boolean;
  hasGoogle: boolean;
  platformRole: string | null;
  isEffectiveSuperAdmin: boolean;
  isEnvLocked: boolean;
  memberships: Array<{
    role: string;
    workspace: { id: string; name: string; slug: string; isDemo: boolean };
  }>;
}

export function SuperAdminUsersClient() {
  const [users, setUsers] = React.useState<PlatformUserRow[]>([]);
  const [currentAdminId, setCurrentAdminId] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const load = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (filter !== "ALL") params.set("filter", filter);
    const res = await fetch(`/api/superadmin/users?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = await res.json();
      setUsers(Array.isArray(json.users) ? json.users : []);
      setCurrentAdminId(json.currentAdminId || "");
    }
    setLoading(false);
  }, [q, filter]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (filter !== "ALL") params.set("filter", filter);
    fetch(`/api/superadmin/users?${params.toString()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setUsers(Array.isArray(json.users) ? json.users : []);
        setCurrentAdminId(json.currentAdminId || "");
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [q, filter]);

  const toggleSuperAdmin = async (user: PlatformUserRow) => {
    const nextRole = user.platformRole === "SUPER_ADMIN" ? null : "SUPER_ADMIN";
    setBusyId(user.id);
    setFeedback(null);
    try {
      const res = await fetch("/api/superadmin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, platformRole: nextRole }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: json.error || "Gagal mengubah akses platform." });
        return;
      }
      await load();
      setFeedback({
        type: "success",
        text:
          nextRole === "SUPER_ADMIN"
            ? `${user.email} kini menjadi SUPER_ADMIN.`
            : `Akses SUPER_ADMIN dicabut dari ${user.email}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#c2eed0]">
            <Users size={14} />
            <span>Direktori Akun &amp; Tim Platform</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Pengguna Global &amp; Root Admin
          </h1>
          <p className="text-xs sm:text-sm text-[#c2eed0]/85">
            Kelola tim pengembang yang memiliki akses SUPER_ADMIN serta pantau akun yang belum tergabung ke masjid mana pun.
          </p>
        </div>
        <div className="text-2xl font-extrabold tabular-nums">{users.length} Akun</div>
      </section>

      {feedback && (
        <div
          className={`rounded-2xl border p-4 text-xs font-medium flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="rounded-2xl border border-[#d0dbd2] bg-white p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#404c44]" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama atau email pengguna..."
            className="pl-10 h-10 rounded-xl border-[#d0dbd2]"
          />
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="sm:col-span-4 h-10 rounded-xl border border-[#d0dbd2] bg-white px-3 text-xs font-semibold"
        >
          <option value="ALL">Semua Pengguna</option>
          <option value="SUPER_ADMIN">Tim SUPER_ADMIN</option>
          <option value="MEMBER">Pengurus Masjid</option>
          <option value="UNASSIGNED">Belum Punya Masjid (/pending)</option>
        </select>
      </div>

      <div className="rounded-2xl border border-[#d0dbd2] bg-white overflow-hidden">
        {loading ? (
          <div className="p-12 flex items-center justify-center gap-2 text-sm text-[#404c44]">
            <Loader2 size={16} className="animate-spin text-[#0e3824]" />
            <span>Memuat daftar pengguna...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8faf6] border-b border-[#d0dbd2] text-[11px] font-bold uppercase tracking-wider text-[#404c44]">
                <tr>
                  <th className="px-5 py-3">Pengguna</th>
                  <th className="px-4 py-3">Autentikasi</th>
                  <th className="px-4 py-3">Keanggotaan Masjid</th>
                  <th className="px-4 py-3">Peran Platform</th>
                  <th className="px-5 py-3 text-right">Aksi Root</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2eb]">
                {users.map((u) => {
                  const locked = u.isEnvLocked || u.id === currentAdminId;
                  return (
                    <tr key={u.id} className="hover:bg-[#f8faf6]/70">
                      <td className="px-5 py-3">
                        <div className="font-bold text-[#111a14]">{u.name || "Tanpa Nama"}</div>
                        <div className="text-[11px] text-[#404c44]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 space-x-1.5">
                        {u.hasGoogle && (
                          <span className="rounded-full bg-[#edf2eb] px-2 py-0.5 text-[10px] font-bold text-[#0e3824]">
                            Google
                          </span>
                        )}
                        {u.emailVerified && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Verified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.memberships.length === 0 ? (
                          <span className="text-[#404c44] italic">Belum bergabung</span>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {u.memberships.map((m) => (
                              <Link
                                key={m.workspace.id}
                                href={`/superadmin/masjid/${m.workspace.id}`}
                                className="rounded-lg border border-[#d0dbd2] bg-[#f8faf6] px-2 py-0.5 text-[10px] font-semibold hover:border-[#0e3824]"
                              >
                                {m.workspace.name} ({m.role})
                              </Link>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {u.isEffectiveSuperAdmin ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#b8860b] text-white px-2.5 py-0.5 text-[10px] font-bold">
                            <ShieldCheck size={11} />
                            {u.isEnvLocked ? "ROOT (ENV)" : "SUPER_ADMIN"}
                          </span>
                        ) : (
                          <span className="text-[#404c44]">User biasa</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {locked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#404c44]">
                            <Lock size={12} />
                            {u.isEnvLocked ? "Terkunci Env" : "Akun Anda"}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyId === u.id}
                            onClick={() => toggleSuperAdmin(u)}
                            className="h-8 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            {u.platformRole === "SUPER_ADMIN"
                              ? "Cabut Root"
                              : "Jadikan Super Admin"}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
