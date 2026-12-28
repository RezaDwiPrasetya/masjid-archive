import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import * as XLSX from "xlsx";
import { PDFDocument, PDFRawStream } from "pdf-lib";
import { encode } from "next-auth/jwt";
import { NextRequest } from "next/server";
import { prisma } from "../lib/prisma";
import {
  DEFAULT_EXPORT_PROFILE,
  getPublicPortalPath,
  parseBankAccounts,
  toExportProfile,
} from "../lib/workspace-profile";
import {
  generateMonthlyReportExcel,
  generateWeeklyReportExcel,
  generateYearlyReportExcel,
} from "../lib/export-excel";
import {
  generateMonthlyReportPdf,
  generateWeeklyReportPdf,
  generateYearlyReportPdf,
} from "../lib/export-pdf";
import {
  resolvePublicWorkspace,
  resolveUserActiveWorkspace,
} from "../lib/workspace-context";
import { proxy } from "../proxy";

interface CheckResult {
  name: string;
  pass: boolean;
  detail: string;
}

const results: CheckResult[] = [];

async function check(name: string, fn: () => Promise<string> | string) {
  try {
    const detail = await fn();
    results.push({ name, pass: true, detail });
    console.log(`  PASS: ${name} -> ${detail}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, pass: false, detail: msg });
    console.error(`  FAIL: ${name} -> ${msg}`);
  }
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes);
  const chunks: string[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const raw = Buffer.from(obj.contents);
      let decoded = "";
      try {
        decoded = zlib.inflateSync(raw).toString("latin1");
      } catch {
        decoded = raw.toString("latin1");
      }
      chunks.push(decoded);
      // Decode pdf-lib hex text tokens (<HEX>) used by drawText with StandardFonts
      const hexMatches = decoded.matchAll(/<([0-9A-Fa-f]{4,})>/g);
      for (const m of hexMatches) {
        const hex = m[1];
        if (hex.length % 2 === 0) {
          chunks.push(Buffer.from(hex, "hex").toString("latin1"));
        }
      }
    }
  }
  return chunks.join("\n");
}

function sheetToAllText(buf: Buffer): string {
  const wb = XLSX.read(buf, { type: "buffer" });
  return wb.SheetNames.map((sheetName) =>
    XLSX.utils.sheet_to_csv(wb.Sheets[sheetName])
  ).join("\n");
}

async function main() {
  console.log("=== M3 SaaS Verification Suite (SAAS-15 to SAAS-19) ===");

  const customProfile = toExportProfile(
    {
      slug: "masjid-nurul-huda",
      name: "Masjid Nurul Huda",
      legalTitle: "DEWAN KEMAKMURAN MASJID (DKM) NURUL HUDA",
      address: "Jl. Raya Bandung No. 88, Cimahi",
      city: "Cimahi",
      chairpersonName: "H. Yusuf Mansyur Demo",
    },
    { showWatermark: true }
  );

  await check("workspace-profile helpers (toExportProfile, parseBankAccounts, path)", () => {
    assert.equal(customProfile.name, "Masjid Nurul Huda");
    assert.equal(customProfile.city, "Cimahi");
    assert.equal(customProfile.showWatermark, true);
    assert.equal(DEFAULT_EXPORT_PROFILE.showWatermark, false);
    assert.equal(getPublicPortalPath("masjid demo"), "/m/masjid%20demo");

    const parsed = parseBankAccounts([
      { bankName: "BSI", accountNumber: "123456", accountHolder: "DKM Test" },
      { bankName: "", accountNumber: "999", accountHolder: "Invalid" },
      null,
      "invalid",
    ]);
    assert.equal(parsed.length, 1);
    assert.equal(parsed[0].bankName, "BSI");
    return "Profil ekspor, parser rekening, dan path portal valid.";
  });

  const sampleDate = new Date("2026-10-02T00:00:00.000Z");
  const sampleTx = [
    {
      transactionDate: sampleDate,
      reportDate: sampleDate,
      type: "pemasukan",
      amount: 1250000,
      description: "Infaq Jumat Simulasi",
      donorNameRaw: "Hamba Allah",
      donorNameCanonical: "Hamba Allah",
      category: null,
    },
    {
      transactionDate: sampleDate,
      reportDate: sampleDate,
      type: "pengeluaran",
      amount: 350000,
      description: "Bayar Listrik",
      donorNameRaw: null,
      donorNameCanonical: null,
      category: "operasional",
    },
  ];
  const monthSummaries = [
    {
      month: 10,
      monthName: "Oktober",
      reportCount: 1,
      income: 1250000,
      expense: 350000,
      net: 900000,
      closingBalance: 900000,
    },
  ];

  await check("Excel mingguan/bulanan/tahunan memakai profil tenant & watermark", () => {
    const weekly = sheetToAllText(
      generateWeeklyReportExcel({
        reportDate: sampleDate,
        uploadedByName: "Bendahara Demo",
        initialBalance: 0,
        totalIncome: 1250000,
        totalExpense: 350000,
        finalBalance: 900000,
        workspaceProfile: customProfile,
        transactions: sampleTx,
      })
    );
    const monthly = sheetToAllText(
      generateMonthlyReportExcel({
        year: 2026,
        month: 10,
        initialBalance: 0,
        totalIncome: 1250000,
        totalExpense: 350000,
        finalBalance: 900000,
        workspaceProfile: customProfile,
        transactions: sampleTx,
      })
    );
    const yearly = sheetToAllText(
      generateYearlyReportExcel({
        year: 2026,
        initialBalance: 0,
        totalIncome: 1250000,
        totalExpense: 350000,
        finalBalance: 900000,
        workspaceProfile: customProfile,
        monthSummaries,
        transactions: sampleTx,
      })
    );

    for (const [label, text] of [
      ["weekly", weekly],
      ["monthly", monthly],
      ["yearly", yearly],
    ] as const) {
      assert.ok(text.includes("NURUL HUDA"), `${label} Excel missing custom mosque title`);
      assert.ok(
        text.includes("Dikelola dengan Masjid Archive"),
        `${label} Excel missing Starter watermark`
      );
      assert.ok(!text.includes("Al-Luqman"), `${label} Excel leaked Al-Luqman`);
      assert.ok(!text.includes("Subang"), `${label} Excel leaked Subang`);
    }
    return "3 generator Excel bebas hardcode Al-Luqman/Subang dan memuat watermark.";
  });

  await check("PDF mingguan/bulanan/tahunan memakai profil tenant & watermark", async () => {
    const weeklyBytes = await generateWeeklyReportPdf({
      reportDate: sampleDate,
      uploadedByName: "Bendahara Demo",
      initialBalance: 0,
      totalIncome: 1250000,
      totalExpense: 350000,
      finalBalance: 900000,
      workspaceProfile: customProfile,
      transactions: sampleTx,
    });
    const monthlyBytes = await generateMonthlyReportPdf({
      year: 2026,
      month: 10,
      initialBalance: 0,
      totalIncome: 1250000,
      totalExpense: 350000,
      finalBalance: 900000,
      workspaceProfile: customProfile,
      transactions: sampleTx,
    });
    const yearlyBytes = await generateYearlyReportPdf({
      year: 2026,
      initialBalance: 0,
      totalIncome: 1250000,
      totalExpense: 350000,
      finalBalance: 900000,
      workspaceProfile: customProfile,
      monthSummaries,
      transactions: sampleTx,
    });

    for (const [label, bytes] of [
      ["weekly", weeklyBytes],
      ["monthly", monthlyBytes],
      ["yearly", yearlyBytes],
    ] as const) {
      assert.ok(bytes.length > 1000, `${label} PDF bytes too small`);
      const text = await extractPdfText(bytes);
      assert.ok(text.includes("NURUL HUDA"), `${label} PDF missing custom legalTitle`);
      assert.ok(text.includes("Cimahi"), `${label} PDF missing custom city`);
      assert.ok(
        text.includes("Dikelola dengan Masjid Archive"),
        `${label} PDF missing Starter watermark`
      );
      assert.ok(!text.includes("Al-Luqman"), `${label} PDF leaked Al-Luqman`);
      assert.ok(!text.includes("Subang"), `${label} PDF leaked Subang`);
    }
    return "3 generator PDF memuat kop kustom, kota, watermark, dan bebas Al-Luqman/Subang.";
  });

  await check("proxy.ts RBAC untuk OWNER, ADMIN, BENDAHARA, dan non-staf", async () => {
    const secret = process.env.NEXTAUTH_SECRET || "test-secret-m3";
    process.env.NEXTAUTH_SECRET = secret;

    async function callProxy(pathname: string, role: string | null) {
      const headers = new Headers();
      if (role !== null) {
        const token = await encode({
          secret,
          token: { sub: "u1", role },
        });
        headers.set("cookie", `next-auth.session-token=${token}`);
      }
      const req = new NextRequest(`http://localhost:3000${pathname}`, { headers });
      return proxy(req);
    }

    const ownerSettings = await callProxy("/pengaturan", "OWNER");
    assert.equal(ownerSettings.status, 200);
    assert.equal(ownerSettings.headers.get("location"), null);

    const adminSettings = await callProxy("/pengaturan", "ADMIN");
    assert.equal(adminSettings.status, 200);
    assert.equal(adminSettings.headers.get("location"), null);

    const bendaharaSettings = await callProxy("/pengaturan", "BENDAHARA");
    assert.ok(
      bendaharaSettings.headers.get("location")?.includes("error=forbidden"),
      "BENDAHARA must be blocked from /pengaturan"
    );

    const bendaharaDashboard = await callProxy("/dashboard", "BENDAHARA");
    assert.equal(bendaharaDashboard.headers.get("location"), null);

    const ownerDashboard = await callProxy("/dashboard", "OWNER");
    assert.equal(ownerDashboard.headers.get("location"), null);

    const ownerUnggah = await callProxy("/unggah", "OWNER");
    assert.equal(ownerUnggah.headers.get("location"), null);

    const ownerLangganan = await callProxy("/langganan", "OWNER");
    assert.equal(ownerLangganan.headers.get("location"), null);

    const guestDashboard = await callProxy("/dashboard", "");
    assert.ok(
      guestDashboard.headers.get("location")?.includes("error=forbidden"),
      "Non-staff must be blocked from /dashboard"
    );

    const anonSettings = await callProxy("/pengaturan", null);
    assert.ok(
      anonSettings.headers.get("location")?.includes("/login"),
      "Unauthenticated user must redirect to /login"
    );

    return "RBAC proxy.ts memvalidasi OWNER/ADMIN/BENDAHARA/non-staf/anonim dengan tepat.";
  });

  await check("Isolasi database masjid-al-luqman vs masjid-demo", async () => {
    const alLuqman = await resolvePublicWorkspace("masjid-al-luqman");
    const demo = await resolvePublicWorkspace("masjid-demo");
    const missing = await resolvePublicWorkspace("masjid-tidak-ada-xyz");

    assert.ok(alLuqman, "masjid-al-luqman must exist");
    assert.ok(demo, "masjid-demo must exist");
    assert.equal(demo.isDemo, true);
    assert.equal(missing, null);

    const [alReports, alTx, alDonors, alTransfers] = await Promise.all([
      prisma.report.count({ where: { workspaceId: alLuqman.id } }),
      prisma.transaction.count({ where: { workspaceId: alLuqman.id } }),
      prisma.donor.count({ where: { workspaceId: alLuqman.id } }),
      prisma.treasuryTransfer.count({ where: { workspaceId: alLuqman.id } }),
    ]);

    const [demoReports, demoTx, demoDonors, demoTransfers] = await Promise.all([
      prisma.report.count({ where: { workspaceId: demo.id } }),
      prisma.transaction.count({ where: { workspaceId: demo.id } }),
      prisma.donor.count({ where: { workspaceId: demo.id } }),
      prisma.treasuryTransfer.count({ where: { workspaceId: demo.id } }),
    ]);

    assert.equal(alReports, 69, `Expected 69 Al-Luqman reports, got ${alReports}`);
    assert.equal(alTx, 239, `Expected 239 Al-Luqman tx, got ${alTx}`);
    assert.equal(alDonors, 32, `Expected 32 Al-Luqman donors, got ${alDonors}`);
    assert.equal(alTransfers, 4, `Expected 4 Al-Luqman transfers, got ${alTransfers}`);

    assert.equal(demoReports, 2, `Expected 2 Demo reports, got ${demoReports}`);
    assert.equal(demoTx, 6, `Expected 6 Demo tx, got ${demoTx}`);
    assert.equal(demoDonors, 2, `Expected 2 Demo donors, got ${demoDonors}`);
    assert.equal(demoTransfers, 1, `Expected 1 Demo transfers, got ${demoTransfers}`);

    const demoOwner = await prisma.user.findUnique({
      where: { email: "demo-owner@masjid-archive.local" },
      select: { id: true },
    });
    assert.ok(demoOwner, "demo owner must exist");
    const crossAccess = await resolveUserActiveWorkspace(demoOwner.id, alLuqman.id);
    assert.equal(crossAccess, null, "Demo owner must NOT access Masjid Al-Luqman");

    return `Al-Luqman (${alReports}/${alTx}/${alDonors}/${alTransfers}) terpisah total dari Demo (${demoReports}/${demoTx}/${demoDonors}/${demoTransfers}).`;
  });

  await check("Bebas strip ganda (em-dash) pada file baru dan diubah M3", () => {
    const m3Files = [
      "lib/workspace-profile.ts",
      "lib/server-workspace.ts",
      "app/pengaturan/page.tsx",
      "components/workspace-settings-client.tsx",
      "components/public-portal/public-mosque-portal.tsx",
      "components/public-portal/official-bank-accounts.tsx",
      "components/public-portal/archive-reports-list.tsx",
      "components/public-portal/quick-infaq-search.tsx",
      "app/m/[slug]/page.tsx",
      "app/m/[slug]/cari/page.tsx",
      "app/m/[slug]/donatur/page.tsx",
      "app/m/[slug]/donatur/[id]/page.tsx",
      "app/m/[slug]/pengeluaran/page.tsx",
      "app/m/[slug]/laporan/[id]/page.tsx",
      "app/api/workspaces/current/route.ts",
      "app/api/workspaces/current/media/route.ts",
      "app/api/workspaces/switch/route.ts",
      "app/page.tsx",
      "app/donatur/[id]/page.tsx",
      "app/laporan/[id]/page.tsx",
      "proxy.ts",
      "scripts/audit-full-system.ts",
    ];
    const offending: string[] = [];
    for (const rel of m3Files) {
      const fullPath = path.resolve(process.cwd(), rel);
      const content = fs.readFileSync(fullPath, "utf8");
      if (content.includes("—") || content.includes("–")) {
        offending.push(rel);
      }
    }
    assert.equal(offending.length, 0, `Found em/en-dash in: ${offending.join(", ")}`);
    return `${m3Files.length} file M3 bebas karakter strip ganda.`;
  });

  const passed = results.filter((r) => r.pass).length;
  const failed = results.filter((r) => !r.pass).length;
  console.log(`\nSUMMARY: ${passed}/${results.length} PASS, ${failed} FAIL`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((err) => {
    console.error("FATAL:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
