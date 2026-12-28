export interface WorkspaceBankAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  category?: string;
  description?: string;
}

export interface WorkspaceExportProfile {
  slug?: string;
  name: string;
  legalTitle: string;
  address: string;
  city: string;
  chairpersonLabel: string;
  chairpersonName?: string | null;
  showWatermark?: boolean;
}

export const DEFAULT_EXPORT_PROFILE: WorkspaceExportProfile = {
  slug: "masjid-archive",
  name: "Masjid Archive",
  legalTitle: "DEWAN KEMAKMURAN MASJID (DKM)",
  address: "Portal Transparansi Keuangan Masjid",
  city: "Indonesia",
  chairpersonLabel: "Ketua DKM",
  chairpersonName: null,
  showWatermark: false,
};

export function toExportProfile(
  workspace: {
    slug?: string | null;
    name?: string | null;
    legalTitle?: string | null;
    address?: string | null;
    city?: string | null;
    chairpersonName?: string | null;
  } | null | undefined,
  options?: { showWatermark?: boolean }
): WorkspaceExportProfile {
  if (!workspace) {
    return {
      ...DEFAULT_EXPORT_PROFILE,
      showWatermark: options?.showWatermark ?? false,
    };
  }

  const name = workspace.name?.trim() || "Masjid";
  return {
    slug: workspace.slug?.trim() || "masjid",
    name,
    legalTitle:
      workspace.legalTitle?.trim() || `DEWAN KEMAKMURAN MASJID (DKM) ${name.toUpperCase()}`,
    address: workspace.address?.trim() || "Arsip Transparansi Keuangan Masjid",
    city: workspace.city?.trim() || "Indonesia",
    chairpersonLabel: `Ketua DKM ${name}`,
    chairpersonName: workspace.chairpersonName?.trim() || null,
    showWatermark: options?.showWatermark ?? false,
  };
}

export function parseBankAccounts(raw: unknown): WorkspaceBankAccount[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkspaceBankAccount[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const bankName = typeof obj.bankName === "string" ? obj.bankName.trim() : "";
    const accountNumber =
      typeof obj.accountNumber === "string" ? obj.accountNumber.trim() : "";
    const accountHolder =
      typeof obj.accountHolder === "string" ? obj.accountHolder.trim() : "";
    if (!bankName || !accountNumber || !accountHolder) continue;
    out.push({
      bankName: bankName.slice(0, 100),
      accountNumber: accountNumber.slice(0, 50),
      accountHolder: accountHolder.slice(0, 120),
      category:
        typeof obj.category === "string" && obj.category.trim()
          ? obj.category.trim().slice(0, 80)
          : undefined,
      description:
        typeof obj.description === "string" && obj.description.trim()
          ? obj.description.trim().slice(0, 240)
          : undefined,
    });
  }
  return out;
}

export function getPublicPortalPath(slug: string): string {
  return `/m/${encodeURIComponent(slug)}`;
}
