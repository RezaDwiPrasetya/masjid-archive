"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";

type SectionKey =
  | "#perbandingan"
  | "#cara-kerja"
  | "#harga"
  | "#studi-kasus"
  | "#faq";

const NAV_ITEMS: { key: SectionKey; label: string }[] = [
  { key: "#perbandingan", label: "Perbandingan" },
  { key: "#cara-kerja", label: "Cara Kerja" },
  { key: "#harga", label: "Harga" },
  { key: "#studi-kasus", label: "Studi Kasus" },
  { key: "#faq", label: "FAQ" },
];

const SECTION_IDS = NAV_ITEMS.map((item) => item.key.slice(1));

export function LandingNavbar({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [activeNav, setActiveNav] = React.useState<SectionKey | null>(null);
  const isNavClickingRef = React.useRef(false);
  const navClickTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    isNavClickingRef.current = true;
    setActiveNav(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    if (navClickTimeoutRef.current) clearTimeout(navClickTimeoutRef.current);
    navClickTimeoutRef.current = setTimeout(() => {
      isNavClickingRef.current = false;
    }, 850);
  };

  const handleNavClick = (key: SectionKey, e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    isNavClickingRef.current = true;
    setActiveNav(key);

    const el = document.getElementById(key.slice(1));
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", key);
    }

    if (navClickTimeoutRef.current) clearTimeout(navClickTimeoutRef.current);
    navClickTimeoutRef.current = setTimeout(() => {
      isNavClickingRef.current = false;
    }, 850);
  };

  React.useEffect(() => {
    const syncActiveFromScroll = () => {
      if (isNavClickingRef.current) return;

      // Bila berada di bagian paling atas (Hero), tidak ada section navigasi yang aktif
      if (window.scrollY < 200) {
        setActiveNav(null);
        return;
      }

      // Bila pengguna sudah sampai paling bawah halaman, aktifkan FAQ
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 32
      ) {
        setActiveNav("#faq");
        return;
      }

      // Deteksi section yang sedang dibaca tepat di bawah navbar sticky
      for (let i = SECTION_IDS.length - 1; i >= 0; i--) {
        const id = SECTION_IDS[i];
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            setActiveNav(`#${id}` as SectionKey);
            return;
          }
        }
      }

      setActiveNav(null);
    };

    const handleHashChange = () => {
      const hash = window.location.hash as SectionKey;
      if (NAV_ITEMS.some((item) => item.key === hash)) {
        setActiveNav(hash);
      } else {
        setActiveNav(null);
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      const initialHash = window.location.hash as SectionKey;
      if (NAV_ITEMS.some((item) => item.key === initialHash)) {
        setActiveNav(initialHash);
      } else {
        syncActiveFromScroll();
      }
    });

    window.addEventListener("scroll", syncActiveFromScroll, { passive: true });
    window.addEventListener("hashchange", handleHashChange);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", syncActiveFromScroll);
      window.removeEventListener("hashchange", handleHashChange);
      if (navClickTimeoutRef.current) clearTimeout(navClickTimeoutRef.current);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-[#f8faf6]/95 backdrop-blur-md border-b border-[#d0dbd2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-stretch justify-between gap-4">
        <Link
          href="/"
          onClick={handleBrandClick}
          className="flex items-center gap-2.5 shrink-0"
        >
          <Image
            src="/favicon.svg"
            alt="Logo Masjid Archive"
            width={36}
            height={36}
            priority
            className="h-9 w-9"
          />
          <span className="text-base font-extrabold tracking-tight text-[#111a14]">
            Masjid<span className="text-[#0e3824]">Archive</span>
          </span>
        </Link>

        <nav
          className="hidden md:flex items-stretch gap-7"
          aria-label="Navigasi Halaman Utama"
        >
          {NAV_ITEMS.map(({ key, label }) => {
            const isActive = activeNav === key;
            return (
              <a
                key={key}
                href={key}
                onClick={(e) => handleNavClick(key, e)}
                aria-current={isActive ? "location" : undefined}
                className={`relative flex items-center justify-center px-1 text-sm select-none whitespace-nowrap transition-colors duration-200 ${
                  isActive
                    ? "text-[#0e3824] font-semibold"
                    : "text-[#404c44] hover:text-[#0e3824] font-medium"
                }`}
              >
                <span className="leading-none">{label}</span>
                {/* Penanda garis bawah aktif selaras dengan navbar portal publik */}
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[3px] rounded-t-full bg-[#0e3824] transition-all duration-300 ease-out"
                  style={{ width: isActive ? "100%" : "0%", opacity: isActive ? 1 : 0 }}
                />
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href={isAuthenticated ? "/dashboard" : "/login"}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#0e3824] hover:bg-[#edf2eb] transition-colors"
          >
            {isAuthenticated ? "Dashboard" : "Masuk"}
          </Link>
          <Link
            href="/daftar"
            className="px-4 py-2 rounded-xl bg-[#0e3824] hover:bg-[#1b4d36] text-white text-xs sm:text-sm font-bold transition-colors"
          >
            Coba Gratis
          </Link>
        </div>
      </div>
    </header>
  );
}
