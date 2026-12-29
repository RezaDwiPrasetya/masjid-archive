"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HeartHandshake,
  ImagePlus,
  LayoutDashboard,
  Search,
  Users,
  Receipt,
  Wallet,
  Landmark,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  ChevronDown,
  Bell,
  LogIn,
  ShieldCheck,
  CheckCircle2,
  Crown,
  CreditCard,
  AlertTriangle,
  Settings,
  Building2,
} from "lucide-react";
import { useSession, signIn, signOut } from "next-auth/react";
import { isStaff, isAdmin } from "@/lib/auth-guard";

function MasjidEmblem({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <Image
      src="/favicon.svg"
      alt="Logo Masjid Archive"
      width={36}
      height={36}
      priority
      className={`shrink-0 select-none ${className}`}
    />
  );
}

function subscribeSidebarStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getSidebarSnapshot() {
  return typeof window !== "undefined" && localStorage.getItem("masjid_sidebar_collapsed") === "true";
}

function getSidebarServerSnapshot() {
  return false;
}

export interface AppShellPublicBrand {
  name: string;
  subtitle?: string | null;
  slug?: string | null;
  isDemo?: boolean;
}

export function AppShell({
  children,
  active,
  publicBrand,
  forcePublicMode = false,
}: {
  children: React.ReactNode;
  active: "/" | "/unggah" | "/cari" | "/pengguna" | "/dashboard" | "/donatur" | "/pengeluaran" | "/keuangan" | "/langganan" | "/pengaturan";
  publicBrand?: AppShellPublicBrand;
  forcePublicMode?: boolean;
}) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const publicHomeHref = publicBrand?.slug ? `/m/${publicBrand.slug}` : "/";
  const publicBrandName = publicBrand?.name || "Masjid Archive";
  const publicBrandSubtitle =
    publicBrand?.subtitle ||
    (publicBrand?.isDemo ? "Portal Demo Transparansi" : "Portal Transparansi Kas");
  const storedCollapsed = React.useSyncExternalStore(
    subscribeSidebarStorage,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );
  const [manualCollapsed, setManualCollapsed] = React.useState<boolean | null>(null);
  const isCollapsed = manualCollapsed ?? storedCollapsed;

  const [isProfileMenuOpen, setIsProfileMenuOpen] = React.useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = React.useState(false);
  const [isSidebarProfileOpen, setIsSidebarProfileOpen] = React.useState(false);
  const [isSidebarNotificationOpen, setIsSidebarNotificationOpen] = React.useState(false);
  const [optimisticActive, setOptimisticActive] = React.useState<string | null>(null);
  const [subSummary, setSubSummary] = React.useState<{
    planCode: string;
    effectiveStatus: string;
    hasProAccess: boolean;
    daysRemaining: number | null;
    aiQuota: { used: number; limit: number; limitType: "TOTAL" | "MONTHLY" };
  } | null>(null);
  const [workspaceInfo, setWorkspaceInfo] = React.useState<{
    activeId: string;
    activeName: string;
    activeSlug: string;
    items: Array<{ id: string; slug: string; name: string; role: string }>;
  } | null>(null);
  const [isSwitchingWorkspace, setIsSwitchingWorkspace] = React.useState(false);

  // Adjust optimistic active during render when prop changes (React recommended pattern)
  const [prevActive, setPrevActive] = React.useState(active);
  if (prevActive !== active) {
    setPrevActive(active);
    setOptimisticActive(null);
  }

  // State untuk penanda aktif menu navigasi publik (mendukung klik langsung & scrollspy presisi)
  const [activePublicNav, setActivePublicNav] = React.useState<string>(() => {
    if (typeof window !== "undefined" && window.location.hash) return window.location.hash;
    return "beranda";
  });

  // Ref untuk mengunci scrollspy saat tombol sedang diklik (mencegah flickering/miss kalkulasi)
  const isNavClickingRef = React.useRef(false);
  const navClickTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const handlePublicNavClick = (
    target: "beranda" | "#alokasi-belanja" | "#cek-infaq" | "#rekening-resmi" | "#arsip-laporan",
    e: React.MouseEvent
  ) => {
    // Jika berada di luar halaman beranda portal target, biarkan navigasi normal ke anchor tujuan
    if (pathname !== publicHomeHref) {
      setActivePublicNav(target);
      return;
    }

    e.preventDefault();
    isNavClickingRef.current = true;
    setActivePublicNav(target);

    if (target === "beranda") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    } else {
      const el = document.getElementById(target.replace("#", ""));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", target);
      }
    }

    // Kunci scroll listener selama 850ms agar animasi smooth scroll selesai tanpa interupsi
    if (navClickTimeoutRef.current) clearTimeout(navClickTimeoutRef.current);
    navClickTimeoutRef.current = setTimeout(() => {
      isNavClickingRef.current = false;
    }, 850);
  };

  // Penentuan menu publik aktif:
  // - Di luar beranda portal target, aktif ditentukan dari pathname/active prop
  // - Di beranda portal target, aktif dikontrol oleh scrollspy atau klik pengguna
  const effectivePublicNav = pathname !== publicHomeHref
    ? (pathname.startsWith("/laporan") || pathname.includes("/laporan/") || active === "/cari"
        ? "#arsip-laporan"
        : active === "/pengeluaran"
        ? "#alokasi-belanja"
        : active === "/donatur"
        ? "#cek-infaq"
        : "beranda")
    : activePublicNav;

  // Sinkronisasi ScrollSpy Akurat pada Beranda Publik
  React.useEffect(() => {
    if (pathname !== publicHomeHref || typeof window === "undefined") {
      return;
    }

    const sectionIds = ["alokasi-belanja", "cek-infaq", "rekening-resmi", "arsip-laporan"];

    const handleScroll = () => {
      // Jika pengguna baru saja mengklik menu, abaikan event scroll agar tidak melompat
      if (isNavClickingRef.current) return;

      // Beranda / Hero Card: Jika scroll dekat dengan bagian atas halaman (< 180px)
      if (window.scrollY < 180) {
        setActivePublicNav("beranda");
        return;
      }

      // Deteksi seksi yang posisinya paling relevan di viewport
      for (let i = sectionIds.length - 1; i >= 0; i--) {
        const id = sectionIds[i];
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          // Offset 160px di bawah navbar sticky memberikan ambang batas baca ideal
          if (rect.top <= 160) {
            setActivePublicNav(`#${id}`);
            return;
          }
        }
      }

      setActivePublicNav("beranda");
    };

    const handleHashChange = () => {
      if (window.location.hash) {
        setActivePublicNav(window.location.hash);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("hashchange", handleHashChange);
      if (navClickTimeoutRef.current) clearTimeout(navClickTimeoutRef.current);
    };
  }, [pathname, publicHomeHref]);

  const headerProfileRef = React.useRef<HTMLDivElement>(null);
  const headerNotificationRef = React.useRef<HTMLDivElement>(null);
  const sidebarProfileRef = React.useRef<HTMLDivElement>(null);
  const sidebarNotificationRef = React.useRef<HTMLDivElement>(null);

  // Click outside listener for profile and notification popovers
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (headerProfileRef.current && !headerProfileRef.current.contains(target)) {
        setIsProfileMenuOpen(false);
      }
      if (headerNotificationRef.current && !headerNotificationRef.current.contains(target)) {
        setIsNotificationOpen(false);
      }
      if (sidebarProfileRef.current && !sidebarProfileRef.current.contains(target)) {
        setIsSidebarProfileOpen(false);
      }
      if (sidebarNotificationRef.current && !sidebarNotificationRef.current.contains(target)) {
        setIsSidebarNotificationOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleSidebar = () => {
    const next = !isCollapsed;
    setManualCollapsed(next);
    try {
      localStorage.setItem("masjid_sidebar_collapsed", String(next));
    } catch {}
  };

  const navItems = [];

  // Rute navigasi berdasarkan hak akses:
  // - Staf DKM (BENDAHARA & ADMIN): Mengutamakan instrumen analitik kas & kerja operasional
  //   diawali dengan Dashboard (/dashboard), Unggah (/unggah), dan Keuangan (/keuangan).
  // - Publik / Jamaah (Tanpa Login): Mengutamakan keterbukaan informasi & sambutan
  //   diawali dengan Beranda (/ - portal transparansi kas umat).
  const isPublicPortalView = forcePublicMode || !isStaff(session) || active === "/";
  const publicBasePath = publicBrand?.slug ? `/m/${publicBrand.slug}` : "";

  if (!isPublicPortalView && isStaff(session)) {
    navItems.push(
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/unggah", label: "Unggah", icon: ImagePlus },
      { href: "/keuangan", label: "Keuangan", icon: Wallet }
    );
  } else {
    navItems.push({ href: publicBasePath || "/", label: "Beranda", icon: Landmark });
  }

  // Rute transparansi kas & pencarian dokumen (Tersedia bagi semua pengguna)
  navItems.push(
    { href: `${publicBasePath}/donatur`, label: "Donatur", icon: HeartHandshake },
    { href: `${publicBasePath}/pengeluaran`, label: "Pengeluaran", icon: Receipt },
    { href: `${publicBasePath}/cari`, label: "Cari", icon: Search }
  );

  // Rute Langganan khusus Staf DKM & Manajemen Pengguna/Pengaturan khusus OWNER/ADMIN
  if (!isPublicPortalView && isStaff(session)) {
    navItems.push({ href: "/langganan", label: "Langganan", icon: CreditCard });
  }
  if (!isPublicPortalView && isAdmin(session)) {
    navItems.push({ href: "/pengguna", label: "Pengguna", icon: Users });
    navItems.push({ href: "/pengaturan", label: "Pengaturan", icon: Settings });
  }

  const role = session?.user?.role;
  const userName = session?.user?.name || "Pengurus DKM";
  const userEmail = session?.user?.email;

  const currentActive = optimisticActive ?? active;
  const activeIndex = navItems.findIndex((item) => {
    if (currentActive === "/") return item.href === (publicBasePath || "/");
    return item.href === currentActive || item.href === `${publicBasePath}${currentActive}`;
  });
  const safeActiveIndex = activeIndex >= 0 ? activeIndex : 0;
  const ActiveNavIcon = navItems[safeActiveIndex]?.icon ?? Landmark;

  // Penentuan mode tampilan:
  // 1. Sesi Staf Operasional: Pengguna yang login dengan peran OWNER/ADMIN/BENDAHARA menggunakan Sidebar
  //    Desktop Emerald (kecuali saat berada di beranda publik active === "/" atau forcePublicMode).
  // 2. Portal Publik Jemaah: Pengguna tamu/jemaah tanpa login atau pratinjau portal publik memakai Top Navbar.
  const isStaffUser = isStaff(session);
  const showStaffSidebar = isStaffUser && active !== "/" && !forcePublicMode;
  const publicPortalLink = workspaceInfo?.activeSlug ? `/m/${workspaceInfo.activeSlug}` : "/?view=public";

  React.useEffect(() => {
    if (!isStaffUser) return;
    let activeReq = true;
    fetch("/api/subscription", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (activeReq && json?.effectiveStatus) {
          setSubSummary({
            planCode: json.planCode,
            effectiveStatus: json.effectiveStatus,
            hasProAccess: Boolean(json.hasProAccess),
            daysRemaining: json.daysRemaining ?? null,
            aiQuota: json.aiQuota,
          });
        }
      })
      .catch(() => {});
    fetch("/api/workspaces/current", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (activeReq && json?.workspace?.id) {
          setWorkspaceInfo({
            activeId: json.workspace.id,
            activeName: json.workspace.name,
            activeSlug: json.workspace.slug,
            items: Array.isArray(json.workspaces) ? json.workspaces : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      activeReq = false;
    };
  }, [isStaffUser, pathname]);

  const handleSwitchWorkspace = async (workspaceId: string) => {
    if (!workspaceInfo || workspaceId === workspaceInfo.activeId || isSwitchingWorkspace) return;
    setIsSwitchingWorkspace(true);
    try {
      const res = await fetch("/api/workspaces/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      if (res.ok) {
        // Segarkan cookie JWT via GET /api/auth/session agar role & activeWorkspaceId terbaru langsung terbaca proxy.ts
        try {
          await fetch("/api/auth/session", {
            cache: "no-store",
            credentials: "same-origin",
          });
        } catch {
          // Lanjutkan reload dashboard
        }
        window.location.href = "/dashboard";
      } else {
        setIsSwitchingWorkspace(false);
      }
    } catch {
      setIsSwitchingWorkspace(false);
    }
  };

  const showRenewalBanner =
    isStaffUser &&
    active !== "/langganan" &&
    subSummary &&
    (subSummary.effectiveStatus === "PAST_DUE" ||
      subSummary.effectiveStatus === "SUSPENDED" ||
      (subSummary.effectiveStatus === "ACTIVE" &&
        subSummary.daysRemaining !== null &&
        subSummary.daysRemaining <= 7));

  return (
    <div className="min-h-screen bg-surface text-on-surface antialiased flex flex-col font-sans">
      {/* ========================================================= */}
      {/* DESKTOP MODERN DOCKED COLLAPSIBLE SIDEBAR (KHUSUS STAF)   */}
      {/* ========================================================= */}
      {showStaffSidebar && (
        <aside
          aria-label="Navigasi Utama Desktop"
          className={`hidden lg:flex fixed left-0 top-0 bottom-0 z-30 flex-col justify-between bg-primary text-white border-r border-emerald-950/40 select-none transition-all duration-300 ease-in-out ${
            isCollapsed ? "w-[72px]" : "w-[260px]"
          }`}
        >
        {/* Ilustrasi Masjid Autentik Sesuai Referensi Pengguna (Persis media_1792723264079) */}
        {!isCollapsed && (
          <div className="absolute bottom-[72px] left-0 right-0 h-48 pointer-events-none overflow-hidden select-none z-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/sidebar-mosque-clean.png"
              alt="Ilustrasi Masjid DKM"
              className="w-full h-full object-cover object-bottom opacity-85"
            />
          </div>
        )}

        {/* BAGIAN ATAS: Header Identitas & Menu Navigasi Utama */}
        <div className="flex flex-col z-10">
          {/* Top Bar: Masjid Brand Accent & Collapse Button (Rapi, lega, tidak berdesakan) */}
          <div
            className={`border-b border-white/10 ${
              isCollapsed
                ? "py-3 flex flex-col items-center justify-center gap-2"
                : "h-16 flex items-center justify-between px-4"
            }`}
          >
            {!isCollapsed ? (
              <Link href="/" className="flex items-center gap-3 group">
                <MasjidEmblem className="h-9 w-9 group-hover:scale-105 transition-transform shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="text-base font-bold tracking-tight text-white leading-tight font-sans truncate">
                    Masjid<span className="font-semibold text-primary-fixed">Archive</span>
                  </span>
                  <span className="text-[9.5px] uppercase font-bold tracking-wider text-emerald-200/80 mt-0.5 truncate max-w-[155px]">
                    {workspaceInfo?.activeName || "Sistem Kas & Arsip"}
                  </span>
                </div>
              </Link>
            ) : (
              <Link
                href="/"
                className="flex items-center justify-center p-1 rounded-xl hover:bg-white/10 transition-colors group relative"
                title="Masjid Archive - Sistem Kas & Arsip"
              >
                <MasjidEmblem className="h-8 w-8 group-hover:scale-105 transition-transform shrink-0" />
                <span className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-surface text-on-surface border border-outline-variant text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-xl z-50">
                  Masjid Archive
                </span>
              </Link>
            )}

            {/* Tombol Toggle Buka/Tutup Sidebar (Terpisah rapi dengan ruang yang lega) */}
            <button
              type="button"
              onClick={toggleSidebar}
              className="p-1.5 rounded-lg text-emerald-100/75 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              title={isCollapsed ? "Bentangkan Sidebar" : "Ciutkan Sidebar"}
              aria-label={isCollapsed ? "Bentangkan Sidebar" : "Ciutkan Sidebar"}
            >
              {isCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={18} />}
            </button>
          </div>

          {/* Workspace Switcher (tampil bila pengurus terdaftar di lebih dari 1 masjid) */}
          {workspaceInfo && workspaceInfo.items.length > 1 && (
            <div className={`border-b border-white/10 ${isCollapsed ? "px-2 py-2 flex justify-center" : "px-3 py-2.5"}`}>
              {!isCollapsed ? (
                <label className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-white">
                  <Building2 size={14} className="text-emerald-200 shrink-0" />
                  <select
                    aria-label="Pilih masjid aktif"
                    value={workspaceInfo.activeId}
                    disabled={isSwitchingWorkspace}
                    onChange={(e) => handleSwitchWorkspace(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-xs font-semibold text-white outline-none cursor-pointer disabled:opacity-60"
                  >
                    {workspaceInfo.items.map((item) => (
                      <option key={item.id} value={item.id} className="text-slate-900 bg-white">
                        {item.name} ({item.role})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <button
                  type="button"
                  disabled={isSwitchingWorkspace}
                  onClick={() => {
                    const idx = workspaceInfo.items.findIndex((i) => i.id === workspaceInfo.activeId);
                    const next = workspaceInfo.items[(idx + 1) % workspaceInfo.items.length];
                    if (next) handleSwitchWorkspace(next.id);
                  }}
                  title={`Masjid aktif: ${workspaceInfo.activeName} (klik untuk pindah)`}
                  className="h-9 w-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-emerald-100 border border-white/15 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Building2 size={16} />
                </button>
              )}
            </div>
          )}

          {/* Menu Navigasi Utama (Bersih tanpa chevron dropdown yang membingungkan) */}
          <nav className={`space-y-1 pt-3 ${isCollapsed ? "px-2" : "px-3"}`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.href;

              if (isCollapsed) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`h-11 w-11 mx-auto flex items-center justify-center rounded-xl transition-all duration-200 group relative ${
                      isActive
                        ? "bg-white/20 text-white font-bold border border-white/15 shadow-sm scale-105"
                        : "text-emerald-100/75 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <Icon size={19} className="shrink-0" />
                    <span className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-surface text-on-surface border border-outline-variant text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-xl z-50">
                      {item.label}
                    </span>
                  </Link>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group flex items-center rounded-xl px-3 py-2.5 text-sm transition-all duration-200 ${
                    isActive
                      ? "bg-white/15 text-white font-semibold border border-white/10 shadow-xs backdrop-blur-xs"
                      : "text-emerald-100/80 hover:text-white hover:bg-white/10 font-medium"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      size={18}
                      className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                        isActive ? "text-primary-fixed" : "text-emerald-200/70 group-hover:text-white"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* BAGIAN BAWAH: Integrasi Profil Pengguna & Aksi Sesi Modern di Sidebar Desktop */}
        {session ? (
          !isCollapsed ? (
            /* Mode Sidebar Lebar: Kartu Profil Lengkap + Lonceng Notifikasi */
            <div className="p-3 border-t border-white/10 relative z-20 bg-primary">
              <div className="flex items-center gap-2">
                {/* Kartu Profil DKM Interaktif */}
                <div ref={sidebarProfileRef} className="relative flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSidebarProfileOpen((prev) => !prev);
                      setIsSidebarNotificationOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl border transition-all text-left cursor-pointer group ${
                      isSidebarProfileOpen
                        ? "bg-white/20 border-white/20"
                        : "bg-white/10 hover:bg-white/15 border-white/10"
                    }`}
                    aria-label="Menu Profil & Akun"
                  >
                    <div className="h-8 w-8 rounded-full bg-emerald-500/90 text-white flex items-center justify-center font-bold text-xs shrink-0 ring-2 ring-white/20 group-hover:scale-105 transition-transform">
                      {userName.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-white leading-tight truncate">
                        {userName}
                      </p>
                      <span className="text-[9.5px] uppercase font-bold tracking-wider text-emerald-200/90 bg-white/10 px-1.5 py-0.5 rounded-full inline-block mt-0.5">
                        {role || "ADMIN"}
                      </span>
                    </div>
                    <ChevronDown
                      size={14}
                      className={`text-white/60 group-hover:text-white transition-transform duration-200 shrink-0 ${
                        isSidebarProfileOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {/* Popover Menu Profil (Membuka ke atas dari footer sidebar) */}
                  {isSidebarProfileOpen && (
                    <div className="absolute left-0 bottom-[calc(100%+8px)] w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 text-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-150">
                      <div className="px-3 py-2.5 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900 truncate">{userName}</p>
                        {userEmail && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{userEmail}</p>
                        )}
                        <span className="mt-1.5 inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider">
                          {role || "ADMIN"}
                        </span>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/langganan"
                          onClick={() => setIsSidebarProfileOpen(false)}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Crown size={15} className="text-amber-600" />
                            <span>Paket Langganan</span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            {subSummary?.hasProAccess ? "PRO" : "STARTER"}
                          </span>
                        </Link>
                        {isAdmin(session) && (
                          <Link
                            href="/pengguna"
                            onClick={() => setIsSidebarProfileOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                          >
                            <Users size={15} />
                            <span>Kelola Pengguna</span>
                          </Link>
                        )}
                        <Link
                          href={publicPortalLink}
                          onClick={() => setIsSidebarProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                        >
                          <ExternalLink size={15} />
                          <span>Lihat Portal Publik</span>
                        </Link>
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setIsSidebarProfileOpen(false);
                            signOut({ callbackUrl: "/" });
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                        >
                          <LogOut size={15} />
                          <span>Keluar (Logout)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Lonceng Notifikasi Sidebar */}
                <div ref={sidebarNotificationRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSidebarNotificationOpen((prev) => !prev);
                      setIsSidebarProfileOpen(false);
                    }}
                    className={`p-2.5 rounded-xl border transition-all cursor-pointer relative ${
                      isSidebarNotificationOpen
                        ? "bg-white/20 border-white/20 text-white"
                        : "bg-white/10 hover:bg-white/15 border-white/10 text-emerald-100/90 hover:text-white"
                    }`}
                    title="Pemberitahuan Sistem"
                  >
                    <Bell size={16} />
                    <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-primary" />
                  </button>

                  {/* Popover Notifikasi (Membuka ke atas dari footer sidebar) */}
                  {isSidebarNotificationOpen && (
                    <div className="absolute right-[-80px] bottom-[calc(100%+8px)] w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 z-50 text-slate-800 animate-in fade-in slide-in-from-bottom-2 duration-150">
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                          <ShieldCheck size={16} className="text-emerald-700" />
                          <span className="text-xs font-bold text-slate-800">Status Keuangan Masjid</span>
                        </div>
                        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Aktif
                        </span>
                      </div>
                      <div className="py-2.5 space-y-2.5">
                        <div className="flex items-start gap-2.5 text-xs text-slate-600">
                          <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                          <div>
                            <p className="font-semibold text-slate-800 leading-tight">Kas Fisik &amp; Bank Tersinkron</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Saldo kas {workspaceInfo?.activeName || "DKM"} terverifikasi mutasi internal.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Mode Sidebar Ciut (72px): Avatar & Lonceng Ringkas */
            <div className="py-3 px-2 border-t border-white/10 relative z-20 flex flex-col items-center gap-2 bg-primary">
              {/* Lonceng Notifikasi */}
              <div ref={sidebarNotificationRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsSidebarNotificationOpen((prev) => !prev);
                    setIsSidebarProfileOpen(false);
                  }}
                  className={`h-10 w-10 flex items-center justify-center rounded-xl border transition-all cursor-pointer relative ${
                    isSidebarNotificationOpen
                      ? "bg-white/20 border-white/20 text-white"
                      : "bg-white/5 hover:bg-white/15 border-white/10 text-emerald-100/90 hover:text-white"
                  }`}
                  title="Pemberitahuan Sistem"
                >
                  <Bell size={17} />
                  <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-primary" />
                </button>

                {/* Popover Notifikasi ke kanan di sidebar ciut */}
                {isSidebarNotificationOpen && (
                  <div className="absolute left-[calc(100%+12px)] bottom-0 w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 z-50 text-slate-800 animate-in fade-in slide-in-from-left-2 duration-150">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <ShieldCheck size={16} className="text-emerald-700" />
                        <span className="text-xs font-bold text-slate-800">Status Keuangan Masjid</span>
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Aktif
                      </span>
                    </div>
                    <div className="py-2.5 space-y-2.5">
                      <div className="flex items-start gap-2.5 text-xs text-slate-600">
                        <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800 leading-tight">Kas Fisik &amp; Bank Tersinkron</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">Saldo kas {workspaceInfo?.activeName || "DKM"} terverifikasi mutasi internal.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Avatar Profil */}
              <div ref={sidebarProfileRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsSidebarProfileOpen((prev) => !prev);
                    setIsSidebarNotificationOpen(false);
                  }}
                  className={`h-10 w-10 flex items-center justify-center rounded-xl border transition-all cursor-pointer group ${
                    isSidebarProfileOpen
                      ? "bg-white/25 border-white/25 text-white scale-105"
                      : "bg-white/10 hover:bg-white/20 border-white/15 text-white"
                  }`}
                  title={`${userName} (${role || "ADMIN"})`}
                >
                  <div className="h-7 w-7 rounded-full bg-emerald-500/90 text-white flex items-center justify-center font-bold text-xs ring-1 ring-white/30">
                    {userName.charAt(0)}
                  </div>
                </button>

                {/* Popover Profil ke kanan di sidebar ciut */}
                {isSidebarProfileOpen && (
                  <div className="absolute left-[calc(100%+12px)] bottom-0 w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 text-slate-800 animate-in fade-in slide-in-from-left-2 duration-150">
                    <div className="px-3 py-2.5 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{userName}</p>
                      {userEmail && (
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">{userEmail}</p>
                      )}
                      <span className="mt-1.5 inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider">
                        {role || "ADMIN"}
                      </span>
                    </div>

                    <div className="py-1">
                      {isAdmin(session) && (
                        <Link
                          href="/pengguna"
                          onClick={() => setIsSidebarProfileOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                        >
                          <Users size={15} />
                          <span>Kelola Pengguna</span>
                        </Link>
                      )}
                      <Link
                        href={publicPortalLink}
                        onClick={() => setIsSidebarProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                      >
                        <ExternalLink size={15} />
                        <span>Lihat Portal Publik</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSidebarProfileOpen(false);
                          signOut({ callbackUrl: "/" });
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                      >
                        <LogOut size={15} />
                        <span>Keluar (Logout)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          /* Saat Belum Login: Tombol Masuk / Akses Pengurus */
          !isCollapsed ? (
            <div className="p-3 border-t border-white/10 relative z-20 bg-primary">
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/auth/post-login" })}
                className="w-full flex items-center justify-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-all shadow-xs cursor-pointer group"
              >
                <LogIn size={15} className="text-emerald-200 group-hover:text-white transition-colors" />
                <span>Akses Pengurus</span>
              </button>
            </div>
          ) : (
            <div className="py-3 px-2 border-t border-white/10 relative z-20 flex justify-center bg-primary">
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/auth/post-login" })}
                className="h-10 w-10 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all group relative cursor-pointer"
                title="Akses Pengurus"
              >
                <LogIn size={17} />
                <span className="absolute left-[calc(100%+12px)] top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-surface text-on-surface border border-outline-variant text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-xl z-50">
                  Akses Pengurus
                </span>
              </button>
            </div>
          )
        )}
        </aside>
      )}

      {/* ========================================================= */}
      {/* AREA KONTEN UTAMA DENGAN HEADER MOBILE & TOP NAVBAR PUBLIK */}
      {/* ========================================================= */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ease-in-out ${
          showStaffSidebar ? (isCollapsed ? "lg:pl-[72px]" : "lg:pl-[260px]") : "lg:pl-0"
        }`}
      >
        {/* ========================================================= */}
        {/* DESKTOP PUBLIC CENTERED TOP NAVBAR (KHUSUS MODE PUBLIK)   */}
        {/* ========================================================= */}
        {!showStaffSidebar && (
          /* Full-width sticky solid header for Desktop Public Portal */
          <header className="hidden lg:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
            <div className="w-full flex items-stretch px-6 lg:px-10" style={{ minHeight: "64px" }}>

              {/* LEFT: Brand identity */}
              <div className="flex items-center gap-3 pr-6 shrink-0">
                <MasjidEmblem className="h-10 w-10 shrink-0" />
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-bold text-slate-900 tracking-tight leading-tight whitespace-nowrap">
                      {publicBrandName}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-semibold whitespace-nowrap">
                      {publicBrand?.isDemo ? "Mode Demo" : "Portal Transparansi"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-normal mt-0.5 whitespace-nowrap">
                    {publicBrandSubtitle}
                  </span>
                </div>
              </div>

              {/* CENTER: Navigation */}
              <nav className="flex-1 flex items-stretch" aria-label="Navigasi Portal Publik">
                {(
                  [
                    { key: "beranda",          label: "Beranda",         href: publicHomeHref },
                    { key: "#alokasi-belanja", label: "Alokasi Belanja", href: pathname === publicHomeHref ? "#alokasi-belanja" : `${publicHomeHref}#alokasi-belanja` },
                    { key: "#cek-infaq",       label: "Cek Infaq Anda",  href: pathname === publicHomeHref ? "#cek-infaq"       : `${publicHomeHref}#cek-infaq` },
                    { key: "#rekening-resmi",  label: "Salurkan Infaq",  href: pathname === publicHomeHref ? "#rekening-resmi"  : `${publicHomeHref}#rekening-resmi` },
                    { key: "#arsip-laporan",   label: "Arsip Laporan",   href: pathname === publicHomeHref ? "#arsip-laporan"   : `${publicHomeHref}#arsip-laporan` },
                  ] as { key: "beranda" | "#alokasi-belanja" | "#cek-infaq" | "#rekening-resmi" | "#arsip-laporan"; label: string; href: string }[]
                ).map(({ key, label, href }) => {
                  const isActive = effectivePublicNav === key;
                  return (
                    <a
                      key={key}
                      href={href}
                      onClick={(e) => handlePublicNavClick(key, e)}
                      className={`relative flex flex-1 items-center justify-center cursor-pointer select-none transition-colors duration-200
                        ${isActive
                          ? "text-primary font-semibold"
                          : "text-slate-500 hover:text-slate-800 font-medium"}
                      `}
                    >
                      <span className="text-[13.5px] leading-none">{label}</span>
                      {/* Active indicator: clean green underline anchored to bottom edge */}
                      <span
                        className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] rounded-t-full bg-primary transition-all duration-300 ease-out"
                        style={{ width: isActive ? "56%" : "0%", opacity: isActive ? 1 : 0 }}
                      />
                    </a>
                  );
                })}
              </nav>

              {/* ── RIGHT: CTA action (clean, no vertical divider) ──── */}
              <div className="flex items-center pl-6 shrink-0">
                {session ? (
                  <div className="flex items-center gap-2">
                    <Link
                      href="/dashboard"
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white hover:bg-emerald-900 text-[13px] font-semibold shadow-sm transition-colors"
                    >
                      <LayoutDashboard size={15} />
                      <span>Dashboard</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Keluar"
                    >
                      <LogOut size={15} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => signIn("google", { callbackUrl: "/auth/post-login" })}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white hover:bg-emerald-900 text-[13px] font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogIn size={15} />
                    <span>Akses Pengurus</span>
                  </button>
                )}
              </div>
            </div>
          </header>
        )}
        {/* Header Khusus Mobile & Tablet (< lg). Di Desktop Disembunyikan (lg:hidden) */}
        <header className="lg:hidden sticky top-0 z-20 flex h-16 items-center justify-between border-b border-emerald-950/8 bg-white/95 backdrop-blur-md px-4 shadow-2xs">
          {/* Sisi Kiri: Brand Title Pada Tampilan Mobile */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href={showStaffSidebar ? "/dashboard" : publicHomeHref} className="flex items-center gap-2 min-w-0 shrink-0">
              <MasjidEmblem className="h-7 w-7 shrink-0" />
              <span className="text-sm font-bold tracking-tight text-slate-900 truncate max-w-[175px]">
                {showStaffSidebar ? (
                  <>
                    Masjid<span className="text-emerald-800">Archive</span>
                  </>
                ) : (
                  publicBrandName
                )}
              </span>
            </Link>
          </div>

          {/* Sisi Kanan: Lonceng Notifikasi & Lencana Profil DKM */}
          <div className="flex items-center gap-3">
            {/* Lonceng Notifikasi Sistem Interaktif */}
            <div ref={headerNotificationRef} className="relative">
              <button
                type="button"
                onClick={() => setIsNotificationOpen((prev) => !prev)}
                className="p-2 rounded-full text-slate-600 hover:text-emerald-800 hover:bg-slate-100 transition-colors relative"
                title="Pemberitahuan Sistem"
              >
                <Bell size={18} />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
              </button>

              {isNotificationOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-700" />
                      <span className="text-xs font-bold text-slate-800">Status Keuangan Masjid</span>
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Aktif
                    </span>
                  </div>
                  <div className="py-2.5 space-y-2.5">
                    <div className="flex items-start gap-2.5 text-xs text-slate-600">
                      <CheckCircle2 size={15} className="text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800 leading-tight">Kas Fisik &amp; Bank Tersinkron</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Saldo kas {workspaceInfo?.activeName || "DKM"} terverifikasi mutasi internal.</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profil Pengguna / DKM di Header (Sesuai Referensi Gambar 1 & 2) */}
            <div ref={headerProfileRef} className="relative">
              {session ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsProfileMenuOpen((prev) => !prev)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-full bg-slate-50 border border-slate-200/90 hover:bg-slate-100 hover:border-slate-300 transition-all cursor-pointer group focus:outline-none"
                    aria-label="Menu Profil & Keluar"
                  >
                    <div className="h-7 w-7 rounded-full bg-emerald-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {userName.charAt(0)}
                    </div>
                    <div className="hidden md:flex flex-col text-left">
                      <span className="text-xs font-bold text-slate-800 leading-tight">
                        {userName}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-800">
                        {role || "ADMIN"}
                      </span>
                    </div>
                    <ChevronDown size={14} className="text-slate-400 group-hover:text-slate-700 transition-colors" />
                  </button>

                  {/* Dropdown Menu Profil & Logout Interaktif */}
                  {isProfileMenuOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] w-60 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2.5 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900 truncate">{userName}</p>
                        {userEmail && (
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{userEmail}</p>
                        )}
                        <span className="mt-1.5 inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wider">
                          {role || "ADMIN"}
                        </span>
                      </div>

                      <div className="py-1">
                        <Link
                          href="/langganan"
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                        >
                          <span className="inline-flex items-center gap-2.5">
                            <Crown size={15} className="text-amber-600" />
                            <span>Paket Langganan</span>
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            {subSummary?.hasProAccess ? "PRO" : "STARTER"}
                          </span>
                        </Link>
                        {isAdmin(session) && (
                          <Link
                            href="/pengguna"
                            onClick={() => setIsProfileMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                          >
                            <Users size={15} />
                            <span>Kelola Pengguna</span>
                          </Link>
                        )}
                        <Link
                          href={publicPortalLink}
                          onClick={() => setIsProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-emerald-800 transition-colors"
                        >
                          <ExternalLink size={15} />
                          <span>Lihat Portal Publik</span>
                        </Link>
                      </div>

                      <div className="pt-1 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setIsProfileMenuOpen(false);
                            signOut({ callbackUrl: "/" });
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                        >
                          <LogOut size={15} />
                          <span>Keluar (Logout)</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => signIn("google", { callbackUrl: "/auth/post-login" })}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary text-white hover:bg-primary-container text-xs font-semibold transition-all shadow-xs"
                >
                  <LogIn size={13} />
                  <span>Akses Pengurus</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 pb-24 lg:pb-12 w-full min-w-0">
          {showRenewalBanner && subSummary && (
            <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 shadow-2xs">
              <div className="flex items-start sm:items-center gap-2.5 text-xs">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  {subSummary.effectiveStatus === "PAST_DUE" ? (
                    <>
                      <strong>Masa Aktif Pro Berakhir (Masa Tenggang 7 Hari).</strong>{" "}
                      Segera perpanjang agar fitur AI 50/bln &amp; ekspor tahunan tetap aktif.
                    </>
                  ) : subSummary.effectiveStatus === "SUSPENDED" ? (
                    <>
                      <strong>Langganan Pro Dibekukan.</strong> Hubungi Admin atau aktifkan kembali paket di halaman Langganan.
                    </>
                  ) : (
                    <>
                      <strong>Paket Pro berakhir dalam {subSummary.daysRemaining} hari.</strong>{" "}
                      Perpanjang manual via QRIS / VA Bank sebelum masa aktif habis.
                    </>
                  )}
                </span>
              </div>
              <Link
                href="/langganan?source=renewal"
                className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-xl bg-[#0e3824] text-white text-xs font-semibold hover:bg-emerald-900 shrink-0"
              >
                Perpanjang Paket Pro
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* ========================================================= */}
      {/* MOBILE MODERN CURVED WAVE BOTTOM NAVIGATION BAR           */}
      {/* (Desain Gelombang Mengikuti Tab Aktif Sesuai Referensi)     */}
      {/* ========================================================= */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-primary text-white shadow-2xl border-t border-emerald-950/40 pb-[env(safe-area-inset-bottom)] select-none"
      >
        <div className="relative h-16 flex items-center overflow-visible">
          {/* Gelombang Mengambang Halus (Smooth Fluid Wave & Floating Bubble) */}
          <div
            className="absolute top-0 bottom-0 pointer-events-none transition-transform duration-350 ease-out will-change-transform"
            style={{
              width: `${100 / navItems.length}%`,
              transform: `translateX(${safeActiveIndex * 100}%)`,
            }}
          >
            {/* Bentuk Gelombang Lengkung Atas (SVG Wave Bridge) - Selaras 100% dengan bg-primary (#0e3824) */}
            <div className="absolute -top-[19px] left-1/2 -translate-x-1/2 w-24 h-5 flex justify-center pointer-events-none">
              <svg
                viewBox="0 0 96 20"
                className="w-24 h-5 fill-primary filter drop-shadow-[0_-2px_4px_rgba(0,0,0,0.25)]"
                preserveAspectRatio="none"
              >
                <path d="M 0 20 C 22 20 28 2 48 2 C 68 2 74 20 96 20 Z" />
              </svg>
            </div>

            {/* Balon Lingkaran Melayang: Background Putih (#ffffff) & Ikon Hijau (#0e3824) */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full bg-white ring-4 ring-primary shadow-xl shadow-black/40 flex items-center justify-center text-primary transition-transform duration-200">
              <ActiveNavIcon size={21} className="text-primary" />
            </div>
          </div>

          {/* Tombol Tab Navigasi */}
          <div className="w-full flex items-center justify-around z-10">
            {navItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = index === safeActiveIndex;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOptimisticActive(item.href)}
                  className="flex flex-1 min-w-0 flex-col items-center justify-center min-h-[48px] py-1 text-center group cursor-pointer relative"
                >
                  {/* Ikon di garis datar: disembunyikan saat aktif karena sudah terangkat ke balon gelombang */}
                  <div
                    className={`transition-all duration-200 flex items-center justify-center ${
                      isActive ? "opacity-0 -translate-y-3 pointer-events-none" : "opacity-100 translate-y-0 text-emerald-200/75 group-hover:text-white"
                    }`}
                  >
                    <Icon size={19} className="shrink-0" />
                  </div>

                  {/* Label Teks Navigasi */}
                  <span
                    className={`text-[10px] sm:text-[11px] leading-tight truncate w-full px-1 transition-all duration-200 ${
                      isActive
                        ? "text-primary-fixed font-bold translate-y-1.5"
                        : "text-emerald-200/60 font-medium translate-y-0.5 group-hover:text-emerald-100"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}