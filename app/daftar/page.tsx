import { Metadata } from "next";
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

  return (
    <OnboardingClient
      authenticated={Boolean(session?.user?.id)}
      userName={session?.user?.name}
      userEmail={session?.user?.email}
    />
  );
}
