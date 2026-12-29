import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { OnboardingClient } from "@/components/onboarding-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Daftarkan Masjid Anda",
  description:
    "Buat portal transparansi kas dan ruang kerja digital DKM gratis dalam hitungan menit.",
};

export default async function DaftarPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/daftar");
  }

  return (
    <OnboardingClient
      userName={session.user.name}
      userEmail={session.user.email}
    />
  );
}
