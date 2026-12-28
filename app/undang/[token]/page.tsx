import { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashInviteToken, isInviteUsable } from "@/lib/workspace-invites";
import { InviteAcceptClient } from "@/components/invite-accept-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Undangan Pengurus DKM",
  description: "Terima undangan untuk bergabung sebagai pengurus masjid di Masjid Archive.",
};

export default async function UndangTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await getServerSession(authOptions);

  if (!token || token.length < 16) {
    return (
      <InviteAcceptClient
        token={token}
        authenticated={Boolean(session?.user?.id)}
        userEmail={session?.user?.email}
        invite={null}
      />
    );
  }

  const tokenHash = hashInviteToken(token);
  const record = await prisma.workspaceInvite.findUnique({
    where: { tokenHash },
    select: {
      role: true,
      email: true,
      expiresAt: true,
      acceptedAt: true,
      workspace: {
        select: { name: true, city: true, status: true },
      },
    },
  });

  if (!record) {
    return (
      <InviteAcceptClient
        token={token}
        authenticated={Boolean(session?.user?.id)}
        userEmail={session?.user?.email}
        invite={null}
      />
    );
  }

  const usable = isInviteUsable({
    expiresAt: record.expiresAt,
    acceptedAt: record.acceptedAt,
    workspaceStatus: record.workspace.status,
  });

  return (
    <InviteAcceptClient
      token={token}
      authenticated={Boolean(session?.user?.id)}
      userEmail={session?.user?.email}
      invite={{
        mosqueName: record.workspace.name,
        city: record.workspace.city,
        role: record.role,
        email: record.email,
        usable: usable.ok,
        unavailableReason: usable.ok ? null : usable.reason,
      }}
    />
  );
}
