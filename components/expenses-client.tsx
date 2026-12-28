"use client";

import * as React from "react";
import Link from "next/link";
import {
  Search,
  Receipt,
  Tag,
  PieChart,
  FileText,
  ExternalLink,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PageShell } from "@/components/page-shell";
import { PeriodFilterBar } from "@/components/period-filter-bar";
import { MONTH_NAMES } from "@/lib/period-filter";
import {
  getCategoryLabel,
  getCategoryColor,
} from "@/lib/expense-categories";
import { PaginationControls } from "@/components/ui/pagination-controls";

export interface ExpenseCategoryBreakdown {
  category: string | null;
  label: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

export interface ExpenseTransactionItem {
  id: string;
  amount: number;
  description: string | null;
  transactionDate: string | null;
  category: string | null;
  reportId: string;
  reportDate: string;
  reportPeriod: string;
}

interface ExpensesClientProps {
  totalAmount: number;
  transactionCount: number;
  breakdown: ExpenseCategoryBreakdown[];
  transactions: ExpenseTransactionItem[];
  availableYears: number[];
  workspaceSlug?: string;
  basePath?: string;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDateIndo(dateStr: string | null): string {
  if (!dateStr) return "-";
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function ExpensesClient({
  totalAmount,
  transactionCount,
  breakdown,
  transactions,
  availableYears,
  workspaceSlug,
  basePath = "",
}: ExpensesClientProps) {
  const [search, setSearch] = React.useState("");
  const [selectedCategory, setSelectedCategory] = React.useState<string | "all">("all");
  const [sortBy, setSortBy] = React.useState<"date-desc" | "date-asc" | "amount-desc" | "amount-asc">("date-desc");

  // State Periode Waktu (Issue #66 / Fase V8)
  const [selectedYear, setSelectedYear] = React.useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = React.useState<number | null>(null);
  const [isPeriodLoading, setIsPeriodLoading] = React.useState(false);

  // Live Data State yang terpengaruh oleh Periode Filter
  const [currentTotalAmount, setCurrentTotalAmount] = React.useState(totalAmount);
  const [currentTransactionCount, setCurrentTransactionCount] = React.useState(transactionCount);
  const [currentBreakdown, setCurrentBreakdown] = React.useState<ExpenseCategoryBreakdown[]>(breakdown);
  const [currentTransactions, setCurrentTransactions] = React.useState<ExpenseTransactionItem[]>(transactions);

  // Sinkronisasi data saat filter periode diubah
  const handlePeriodChange = React.useCallback(
    async (year: number | null, month: number | null) => {
      setSelectedYear(year);
      setSelectedMonth(month);

      // Jika kembali ke Semua Waktu, reset instan ke initial props
      if (year === null && month === null) {
        setCurrentTotalAmount(totalAmount);
        setCurrentTransactionCount(transactionCount);
        setCurrentBreakdown(breakdown);
        setCurrentTransactions(transactions);
        return;
      }

      setIsPeriodLoading(true);
      try {
        const params = new URLSearchParams();
        if (workspaceSlug) params.set("slug", workspaceSlug);
        if (year !== null) params.set("year", String(year));
        if (month !== null) params.set("month", String(month));

        const [summaryRes, txRes] = await Promise.all([
          fetch(`/api/expenses?${params.toString()}`),
          fetch(`/api/expenses/transactions?${params.toString()}`),
        ]);

        if (summaryRes.ok && txRes.ok) {
          const summaryJson = await summaryRes.json();
          const txJson = await txRes.json();

          if (summaryJson.data) {
            setCurrentTotalAmount(summaryJson.data.totalAmount ?? 0);
            setCurrentTransactionCount(summaryJson.data.transactionCount ?? 0);
            setCurrentBreakdown(summaryJson.data.breakdown ?? []);
          }

          if (txJson.data) {
            setCurrentTransactions(txJson.data.transactions ?? []);
          }
        }
      } catch (err) {
        console.error("[ExpensesClient] Gagal memfilter periode pengeluaran:", err);
      } finally {
        setIsPeriodLoading(false);
      }
    },
    [totalAmount, transactionCount, breakdown, transactions, workspaceSlug]
  );

  // Kategori terbesar
  const topCategory = React.useMemo(() => {
    if (!currentBreakdown || currentBreakdown.length === 0) return null;
    return currentBreakdown.reduce((max, curr) =>
      curr.totalAmount > max.totalAmount ? curr : max
    );
  }, [currentBreakdown]);

  // Filter & Urutkan transaksi
  const filteredTransactions = React.useMemo(() => {
    let list = [...currentTransactions];

    // Filter kategori
    if (selectedCategory !== "all") {
      if (selectedCategory === "__null__") {
        list = list.filter((t) => !t.category);
      } else {
        list = list.filter((t) => t.category === selectedCategory);
      }
    }

    // Filter pencarian
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((t) => {
        const descMatch = (t.description ?? "").toLowerCase().includes(q);
        const dateMatch = (t.transactionDate ?? "").toLowerCase().includes(q);
        const periodMatch = t.reportPeriod.toLowerCase().includes(q);
        const catLabel = getCategoryLabel(t.category).toLowerCase();
        return descMatch || dateMatch || periodMatch || catLabel.includes(q);
      });
    }

    // Urutkan
    list.sort((a, b) => {
      if (sortBy === "date-desc") {
        const dateA = a.transactionDate ?? a.reportDate;
        const dateB = b.transactionDate ?? b.reportDate;
        return dateB.localeCompare(dateA);
      }
      if (sortBy === "date-asc") {
        const dateA = a.transactionDate ?? a.reportDate;
        const dateB = b.transactionDate ?? b.reportDate;
        return dateA.localeCompare(dateB);
      }
      if (sortBy === "amount-desc") {
        return b.amount - a.amount;
      }
      if (sortBy === "amount-asc") {
        return a.amount - b.amount;
      }
      return 0;
    });

    return list;
  }, [currentTransactions, selectedCategory, search, sortBy]);

  // Nominal subtotal dari transaksi yang sedang difilter
  const filteredTotal = React.useMemo(() => {
    return filteredTransactions.reduce((acc, t) => acc + t.amount, 0);
  }, [filteredTransactions]);

  // Paginasi Transaksi Pengeluaran
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(25);

  // Reset ke halaman 1 saat filter pencarian, kategori, periode, atau sorting berubah
  const [prevFilterKey, setPrevFilterKey] = React.useState(
    () => `${search}-${selectedCategory}-${selectedYear}-${selectedMonth}-${sortBy}`
  );
  const currentFilterKey = `${search}-${selectedCategory}-${selectedYear}-${selectedMonth}-${sortBy}`;
  if (prevFilterKey !== currentFilterKey) {
    setPrevFilterKey(currentFilterKey);
    setCurrentPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedTransactions = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, safePage, pageSize]);

  const activePeriodLabel = React.useMemo(() => {
    if (selectedYear !== null && selectedMonth !== null) {
      return `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`;
    }
    if (selectedYear !== null) {
      return `Tahun ${selectedYear}`;
    }
    return "Semua Waktu";
  }, [selectedYear, selectedMonth]);

  return (
    <PageShell>
      <div className="space-y-6 sm:space-y-8">
        {/* UNIFIED HERO HEADER CARD (F-039) */}
        <div className="rounded-3xl bg-[#0e3824] text-white p-6 sm:p-8 lg:p-9 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-5 sm:space-y-6">
            {/* Baris Atas: Judul Halaman & Ringkasan Catatan */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Pengeluaran Kas Masjid
                </h1>
                <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 leading-relaxed">
                  Akumulasi dana pengeluaran kas terverifikasi ({activePeriodLabel})
                </p>
              </div>
            </div>

            {/* Garis Pemisah Halus */}
            <div className="border-t border-white/10" />

            {/* Baris Bawah: Grid Metrik Finansial Pengeluaran */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
              <div className="xl:col-span-5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-200/90">
                  <div className="h-7 w-7 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center text-white shrink-0">
                    <Receipt size={14} />
                  </div>
                  <span>Total Akumulasi Pengeluaran</span>
                </div>
                <div className="text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-tight text-white tabular-nums leading-tight font-sans">
                  {formatRupiah(currentTotalAmount)}
                </div>
                <div className="text-xs text-emerald-100/80">
                  Akumulasi dana pengeluaran kas ({activePeriodLabel})
                </div>
              </div>

              <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-[#144731]/80 border border-emerald-400/20 backdrop-blur-sm flex flex-col justify-between">
                  <div className="text-[11px] font-bold text-emerald-200 uppercase tracking-wider leading-tight">
                    Jumlah Transaksi
                  </div>
                  <div className="text-base sm:text-lg lg:text-xl font-bold text-white tabular-nums mt-1">
                    {currentTransactionCount} Transaksi
                  </div>
                  <div className="text-xs text-emerald-300/80 mt-0.5 leading-tight">
                    Rata-rata {currentTransactionCount > 0 ? formatRupiah(Math.round(currentTotalAmount / currentTransactionCount)) : "Rp 0"} / tx
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#144731]/80 border border-emerald-400/20 backdrop-blur-sm flex flex-col justify-between">
                  <div className="text-[11px] font-bold text-emerald-200 uppercase tracking-wider leading-tight">
                    Alokasi Terbesar
                  </div>
                  <div className="text-base sm:text-lg lg:text-xl font-bold text-white mt-1">
                    {topCategory ? topCategory.label : "-"}
                  </div>
                  <div className="text-xs text-emerald-300/80 mt-0.5 leading-tight">
                    {topCategory
                      ? `${formatRupiah(topCategory.totalAmount)} • ${((topCategory.totalAmount / (currentTotalAmount || 1)) * 100).toFixed(1)}%`
                      : "Belum ada pengeluaran"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TIME-RANGE PERIOD FILTER BAR (Issue #66 / Fase V8) */}
        <PeriodFilterBar
          selectedYear={selectedYear}
          selectedMonth={selectedMonth}
          availableYears={availableYears}
          onChange={handlePeriodChange}
          isLoading={isPeriodLoading}
        />

        {/* CONTAINER KONTEN DENGAN LOADING STATE TRANSITION */}
        <div className={`space-y-6 transition-opacity duration-200 ${isPeriodLoading ? "opacity-50 pointer-events-none" : "opacity-100"}`}>

          {/* 2. BREAKDOWN PER KATEGORI (DISTRIBUSI ALOKASI DANA) */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <PieChart className="size-4 text-emerald-800" />
                  Distribusi Alokasi Pengeluaran
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Klik kartu kategori di bawah untuk langsung menyaring daftar rincian transaksi.
                </p>
              </div>
              {selectedCategory !== "all" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedCategory("all")}
                  className="text-xs h-7 self-start sm:self-auto text-emerald-800 hover:text-emerald-900 hover:bg-emerald-50 font-medium"
                >
                  Reset Filter Kategori
                </Button>
              )}
            </div>

            {/* Visual Progress Bar Strip */}
            {currentTotalAmount > 0 && (
              <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex shadow-inner border border-slate-200/50">
                {currentBreakdown.map((item) => {
                  const pct =
                    item.percentage ??
                    (currentTotalAmount > 0
                      ? (item.totalAmount / currentTotalAmount) * 100
                      : 0);
                  if (pct <= 0) return null;
                  return (
                    <div
                      key={item.category ?? "null"}
                      title={`${item.label}: ${pct.toFixed(1)}% (${formatRupiah(item.totalAmount)})`}
                      style={{ width: `${pct}%` }}
                      className={`h-full transition-all duration-300 hover:opacity-85 ${
                        item.category === "operasional"
                          ? "bg-blue-500"
                          : item.category === "honor"
                          ? "bg-violet-500"
                          : item.category === "sosial"
                          ? "bg-rose-500"
                          : item.category === "pembangunan"
                          ? "bg-amber-500"
                          : item.category === "konsumsi"
                          ? "bg-orange-500"
                          : item.category === "administrasi"
                          ? "bg-slate-500"
                          : item.category === "lainnya"
                          ? "bg-stone-500"
                          : "bg-stone-400"
                      }`}
                    />
                  );
                })}
              </div>
            )}

            {/* Kartu Grid Interaktif Kategori */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {currentBreakdown.map((item) => {
                const isSelected =
                  (selectedCategory === "__null__" && item.category === null) ||
                  selectedCategory === item.category;
                const color = getCategoryColor(item.category);
                const pct =
                  item.percentage ??
                  (currentTotalAmount > 0
                    ? (item.totalAmount / currentTotalAmount) * 100
                    : 0);

                return (
                  <button
                    key={item.category ?? "null"}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSelectedCategory("all");
                      } else {
                        setSelectedCategory(item.category === null ? "__null__" : item.category);
                      }
                    }}
                    className={`text-left rounded-xl p-3 sm:p-3.5 border transition-all duration-150 flex flex-col justify-between gap-2 ${
                      isSelected
                        ? "ring-2 ring-emerald-600 border-emerald-600 bg-emerald-50/50 shadow-xs"
                        : "border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 shadow-2xs"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold rounded-md px-1.5 sm:px-2 py-0.5 border ${color.bg} ${color.border} ${color.text} max-w-[95px] sm:max-w-none`}
                      >
                        <Tag size={10} className="shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
                        {pct.toFixed(1)}%
                      </span>
                    </div>

                    <div>
                      <div className="text-sm font-bold text-slate-900 tabular-nums truncate">
                        {formatRupiah(item.totalAmount)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {item.transactionCount} transaksi
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. DAFTAR RINCIAN TRANSAKSI PENGELUARAN */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="size-4.5 text-emerald-800" />
                  Rincian Transaksi Pengeluaran
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Menampilkan {filteredTransactions.length} dari {currentTransactions.length} transaksi
                  {selectedCategory !== "all" && (
                    <span className="font-semibold text-emerald-800 ml-1">
                      (Subtotal: {formatRupiah(filteredTotal)})
                    </span>
                  )}
                </p>
              </div>

              {/* Filter & Pengurutan */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Search Bar */}
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    id="expense-search-input"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari uraian, tanggal..."
                    className="h-10 pl-9 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 shadow-2xs"
                  />
                </div>

                {/* Sort Dropdown */}
                <select
                  id="expense-sort-select"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | "date-desc"
                        | "date-asc"
                        | "amount-desc"
                        | "amount-asc"
                    )
                  }
                  className="h-10 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white px-3 text-slate-900 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 shadow-2xs"
                >
                  <option value="date-desc">Tanggal Terbaru</option>
                  <option value="date-asc">Tanggal Terlama</option>
                  <option value="amount-desc">Nominal Terbesar</option>
                  <option value="amount-asc">Nominal Terkecil</option>
                </select>
              </div>
            </div>

            {/* Quick Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className={`px-3 py-1.5 rounded-full font-medium transition-colors shrink-0 ${
                  selectedCategory === "all"
                    ? "bg-[#0e3824] text-white font-semibold shadow-xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-2xs"
                }`}
              >
                Semua ({currentTransactions.length})
              </button>
              {currentBreakdown.map((item) => {
                const catKey = item.category === null ? "__null__" : item.category;
                const isSelected = selectedCategory === catKey;
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => setSelectedCategory(isSelected ? "all" : catKey)}
                    className={`px-3 py-1.5 rounded-full font-medium transition-colors shrink-0 flex items-center gap-1 ${
                      isSelected
                        ? "bg-[#0e3824] text-white font-semibold shadow-xs"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-2xs"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="text-[10px] opacity-75">({item.transactionCount})</span>
                  </button>
                );
              })}
            </div>

            {/* Tabel Transaksi (Desktop) & Cards (Mobile) */}
            {filteredTransactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2 bg-white shadow-2xs">
                <Receipt className="mx-auto size-10 text-slate-400 mb-2" />
                <p className="text-base font-bold text-slate-900">Tidak ada transaksi ditemukan</p>
                <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
                  {search || selectedCategory !== "all"
                    ? "Coba ubah kata kunci pencarian atau reset filter kategori."
                    : "Belum ada data transaksi pengeluaran terverifikasi yang tercatat."}
                </p>
                {(search || selectedCategory !== "all") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearch("");
                      setSelectedCategory("all");
                    }}
                    className="mt-3 text-xs h-9 rounded-xl border-slate-200 bg-white hover:bg-slate-50 shadow-2xs"
                  >
                    Reset Semua Filter
                  </Button>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                      <tr>
                        <th className="py-3 px-4 w-32">Tanggal</th>
                        <th className="py-3 px-4">Uraian / Keterangan</th>
                        <th className="py-3 px-4 w-36">Kategori</th>
                        <th className="py-3 px-4 w-44 text-right">Nominal</th>
                        <th className="py-3 px-4 w-48 text-right">Laporan Asal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedTransactions.map((tx) => {
                        const color = getCategoryColor(tx.category);
                        return (
                          <tr
                            key={tx.id}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="py-3.5 px-4 font-medium text-slate-600 tabular-nums">
                              {formatDateIndo(tx.transactionDate ?? tx.reportDate)}
                            </td>
                            <td className="py-3.5 px-4 text-slate-900">
                              <span className="font-medium">
                                {tx.description || "(Tanpa uraian)"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium border ${color.bg} ${color.border} ${color.text}`}
                              >
                                <Tag size={9} />
                                {getCategoryLabel(tx.category)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-bold text-rose-700 tabular-nums">
                              - {formatRupiah(tx.amount)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <Link
                                href={`${basePath}/laporan/${tx.reportId}`}
                                className="inline-flex items-center gap-1 text-[11px] text-emerald-800 hover:text-emerald-950 font-medium hover:underline transition-colors"
                                title="Buka laporan pembukuan kas terkait"
                              >
                                <FileText size={11} className="shrink-0" />
                                <span className="truncate max-w-[140px]">{tx.reportPeriod}</span>
                                <ExternalLink size={10} className="shrink-0 opacity-70" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List View */}
                <div className="md:hidden divide-y divide-slate-100">
                  {paginatedTransactions.map((tx) => {
                    const color = getCategoryColor(tx.category);
                    return (
                      <div key={tx.id} className="p-4 space-y-2 hover:bg-slate-50/50 transition-colors">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                            {formatDateIndo(tx.transactionDate ?? tx.reportDate)}
                          </span>
                          <span className="text-sm font-bold text-rose-700 tabular-nums">
                            - {formatRupiah(tx.amount)}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-slate-900">
                          {tx.description || "(Tanpa uraian)"}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium border ${color.bg} ${color.border} ${color.text}`}
                          >
                            <Tag size={9} />
                            {getCategoryLabel(tx.category)}
                          </span>

                          <Link
                            href={`${basePath}/laporan/${tx.reportId}`}
                            className="inline-flex items-center gap-1 text-[10px] text-emerald-800 font-medium hover:underline"
                          >
                            <FileText size={10} />
                            <span>{tx.reportPeriod}</span>
                            <ExternalLink size={9} className="opacity-70" />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination Controls Footer */}
                <div className="px-4 py-3 bg-slate-50/50 border-t border-slate-200">
                  <PaginationControls
                    currentPage={safePage}
                    totalItems={filteredTransactions.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    pageSizeOptions={[10, 25, 50, 100]}
                    itemLabel="transaksi"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
