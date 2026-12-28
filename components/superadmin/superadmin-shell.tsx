"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Activity,
  Building2,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

interface SuperAdminShellProps {
  children: React.ReactNode;
  adminEmail?: string | null;
  adminName?: string | null;
  isEnvBootstrap?: boolean;
  midtransProduction?: boolean;
}

const NAV_ITEMS = [
  { href: "/superadmin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/superadmin/masjid", label: "Masjid", icon: Building2, exact: false },
  { href: "/superadmin/transaksi", label: "Transaksi", icon: CreditCard, exact: false },
  { href: "/superadmin/pengguna", label: "Pengguna", icon: Users, exact: false },
  { href: "/superadmin/audit", label: "Audit & Hapus", icon: ShieldCheck, exact: false },
  { href: "/superadmin/sistem", label: "Sistem", icon: Activity, exact: false },
];

export function SuperAdminShell({
  children,
  adminEmail,
  adminName,
  isEnvBootstrap,
  midtransProduction,
}: SuperAdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const isNavActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0e3824] text-white">
      <div className="flex flex-col">
        <div className="h-16 flex items-center justify-between px-4 border-b border-white/10">
          <Link href="/superadmin" className="flex items-center gap-2.5 min-w-0">
            <Image
              src="/favicon.svg"
              alt="Logo Masjid Archive"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight leading-tight truncate">
                Masjid<span className="text-[#c2eed0]">Root</span>
              </div>
              <div className="text-[10px] font-semibold text-[#c2eed0]/80 truncate">
                Control Plane
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-white/10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
              midtransProduction
                ? "bg-emerald-400/20 text-[#c2eed0] border border-emerald-300/30"
                : "bg-amber-400/20 text-amber-100 border border-amber-300/30"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                midtransProduction ? "bg-emerald-300" : "bg-amber-300"
              }`}
            />
            {midtransProduction ? "Production" : "Sandbox Mode"}
          </span>
        </div>

        <nav className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-white/15 text-white font-bold border border-white/15"
                    : "text-emerald-100/80 hover:text-white hover:bg-white/10 font-medium"
                }`}
              >
                <Icon size={17} className={active ? "text-[#c2eed0]" : "text-emerald-200/70"} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="rounded-xl bg-white/10 border border-white/10 p-3 space-y-1">
          <div className="text-xs font-bold truncate">
            {adminName || "Root Admin"}
          </div>
          <div className="text-[11px] text-[#c2eed0]/80 truncate">
            {adminEmail || "SUPER_ADMIN"}
          </div>
          <div className="pt-1">
            <span className="inline-block rounded-full bg-[#b8860b] px-2 py-0.5 text-[10px] font-bold text-white">
              {isEnvBootstrap ? "Root (Env)" : "Super Admin"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Link
            href="/?view=public"
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-2.5 py-2 text-[11px] font-semibold text-white transition-colors"
          >
            <ExternalLink size={13} />
            <span>Landing</span>
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 px-2.5 py-2 text-[11px] font-semibold text-rose-100 transition-colors cursor-pointer"
          >
            <LogOut size={13} />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8faf6] text-[#111a14] font-sans flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block fixed left-0 top-0 bottom-0 w-[250px] z-30 border-r border-emerald-950/30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] max-w-[82vw] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-black/40"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup navigasi"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 lg:pl-[250px] flex flex-col min-h-screen">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-md border-b border-[#d0dbd2] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-lg text-[#0e3824] hover:bg-[#edf2eb]"
              aria-label="Buka menu"
            >
              <Menu size={20} />
            </button>
            <span className="text-sm font-extrabold text-[#111a14]">
              Masjid<span className="text-[#0e3824]">Root</span>
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#0e3824] bg-[#edf2eb] border border-[#d0dbd2] px-2.5 py-0.5 rounded-full">
            SUPER ADMIN
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
