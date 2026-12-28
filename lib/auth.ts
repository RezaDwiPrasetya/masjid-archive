import { NextAuthOptions, getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { verifyEmailOtp } from "@/lib/email-otp";
import { computeIsPlatformSuperAdmin } from "@/lib/super-admin";
import type { Adapter } from "next-auth/adapters";
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role?: string | null;
      platformRole?: string | null;
      activeWorkspaceId?: string | null;
      activeWorkspaceSlug?: string | null;
    } & DefaultSession["user"];
  }
}

export const authOptions: NextAuthOptions = {
  // Menggunakan adapter dari @auth/prisma-adapter
  adapter: PrismaAdapter(prisma) as Adapter,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    }),
    CredentialsProvider({
      id: "email-otp",
      name: "Email OTP",
      credentials: {
        email: { label: "Email", type: "email" },
        code: { label: "Kode OTP", type: "text" },
      },
      async authorize(credentials) {
        const email = credentials?.email ?? "";
        const code = credentials?.code ?? "";
        const res = await verifyEmailOtp(email, code);
        if (!res.ok) {
          throw new Error(res.error);
        }
        return res.user;
      },
    }),
  ],
  session: {
    // JWT 30 hari agar pengurus senior tidak perlu login ulang tiap pekan (ADR-004)
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  callbacks: {
    async jwt({ token, user }) {
      const userId = user?.id || (token.id as string) || token.sub;
      if (userId) {
        token.id = userId;
        const dbUser = await prisma.user.findUnique({
          where: { id: userId },
          select: {
            email: true,
            name: true,
            emailVerified: true,
            platformRole: true,
            activeWorkspaceId: true,
            accounts: {
              where: { provider: "google" },
              select: { id: true },
              take: 1,
            },
            memberships: {
              where: { workspace: { status: "ACTIVE" } },
              orderBy: { joinedAt: "asc" },
              select: {
                role: true,
                workspaceId: true,
                workspace: { select: { slug: true } },
              },
            },
          },
        });

        const selected =
          dbUser?.memberships.find(
            (m) => m.workspaceId === dbUser.activeWorkspaceId
          ) ?? dbUser?.memberships[0];

        const adminCheck = dbUser
          ? computeIsPlatformSuperAdmin({
              id: userId,
              email: dbUser.email,
              name: dbUser.name,
              platformRole: dbUser.platformRole,
              emailVerified: dbUser.emailVerified,
              hasGoogleAccount: dbUser.accounts.length > 0,
            })
          : { isSuperAdmin: false, isEnvBootstrap: false };

        token.role = selected?.role ?? null;
        token.platformRole = adminCheck.isSuperAdmin ? "SUPER_ADMIN" : null;
        token.activeWorkspaceId = selected?.workspaceId ?? null;
        token.activeWorkspaceSlug = selected?.workspace.slug ?? null;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) || (token.sub as string);
        session.user.role = (token.role as string | null) || null;
        session.user.platformRole = (token.platformRole as string | null) || null;
        session.user.activeWorkspaceId = (token.activeWorkspaceId as string | null) || null;
        session.user.activeWorkspaceSlug = (token.activeWorkspaceSlug as string | null) || null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
};

/**
 * Wrapper getServerSession khusus endpoint baca publik/campuran agar pengujian
 * integrasi langsung via CLI (di luar HTTP request scope Next.js) tetap diperlakukan
 * sebagai pembaca publik tanpa menelan error runtime sungguhan.
 */
export async function safeGetServerSession() {
  try {
    return await getServerSession(authOptions);
  } catch (err) {
    if (
      err instanceof Error &&
      err.message.includes("outside a request scope")
    ) {
      return null;
    }
    throw err;
  }
}
