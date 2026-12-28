import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function getPeriod(date: Date) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const weekOfMonth = Math.ceil(date.getUTCDate() / 7);
  return { year, month, weekOfMonth };
}

async function main() {
  const workspace = await prisma.workspace.upsert({
    where: { slug: "masjid-al-luqman" },
    update: {},
    create: {
      slug: "masjid-al-luqman",
      name: "Masjid Al-Luqman",
      legalTitle: "DEWAN KEMAKMURAN MASJID (DKM) AL-LUQMAN",
      city: "Subang",
    },
  });

  await prisma.subscription.upsert({
    where: { workspaceId: workspace.id },
    update: {},
    create: {
      workspaceId: workspace.id,
      workspaceKey: "default",
      planCode: "STARTER",
      status: "STARTER",
    },
  });

  const kosasih = await prisma.user.create({
    data: {
      name: "Bapak Kosasih",
      role: "BENDAHARA",
      activeWorkspaceId: workspace.id,
    },
  });
  const cecep = await prisma.user.create({
    data: {
      name: "Bapak Cecep",
      role: "ADMIN",
      activeWorkspaceId: workspace.id,
    },
  });

  await prisma.workspaceMember.createMany({
    data: [
      { workspaceId: workspace.id, userId: kosasih.id, role: "BENDAHARA" },
      { workspaceId: workspace.id, userId: cecep.id, role: "OWNER" },
    ],
  });

  const reportDates = [
    new Date("2024-10-04T00:00:00.000Z"),
    new Date("2024-10-11T00:00:00.000Z"),
    new Date("2024-10-18T00:00:00.000Z"),
    new Date("2024-10-25T00:00:00.000Z"),
  ];

  for (const reportDate of reportDates) {
    const { year, month, weekOfMonth } = getPeriod(reportDate);
    await prisma.report.create({
      data: {
        workspaceId: workspace.id,
        reportDate,
        year,
        month,
        weekOfMonth,
        uploadedById: kosasih.id,
        attachments: {
          create: {
            workspaceId: workspace.id,
            fileUrl: "https://placehold.co/800x600/png",
            fileType: "image",
            originalFileName: "contoh-laporan.png",
            fileSizeBytes: 102400,
          },
        },
      },
    });
  }

  console.log("Seed data berhasil dibuat:", {
    workspaceId: workspace.id,
    kosasih: kosasih.id,
    cecep: cecep.id,
    jumlahLaporan: reportDates.length,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
