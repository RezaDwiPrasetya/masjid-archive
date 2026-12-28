import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getWorkspaceEntitlement } from "@/lib/subscription";
import { requireWorkspaceStaff } from "@/lib/workspace-context";

export async function GET() {
  const session = await getServerSession(authOptions);
  const authRes = await requireWorkspaceStaff(session);
  if (!authRes.ok) {
    return NextResponse.json({ error: authRes.error }, { status: authRes.status });
  }

  try {
    const entitlement = await getWorkspaceEntitlement(authRes.context.workspaceId);
    return NextResponse.json(entitlement);
  } catch (err) {
    console.error("GET /api/subscription error:", err);
    return NextResponse.json(
      { error: "Gagal memuat status langganan." },
      { status: 500 }
    );
  }
}
