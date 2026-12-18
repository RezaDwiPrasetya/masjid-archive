import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isStaff } from "@/lib/auth-guard";
import { getWorkspaceEntitlement } from "@/lib/subscription";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStaff(session)) {
    return NextResponse.json(
      { error: "Forbidden: Hanya pengurus DKM (Admin atau Bendahara) yang dapat mengakses informasi langganan." },
      { status: 403 }
    );
  }

  try {
    const entitlement = await getWorkspaceEntitlement();
    return NextResponse.json(entitlement);
  } catch (err) {
    console.error("GET /api/subscription error:", err);
    return NextResponse.json(
      { error: "Gagal memuat status langganan." },
      { status: 500 }
    );
  }
}
