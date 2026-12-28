import "dotenv/config";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma } from "../lib/prisma";

function getSafeDbHost(urlStr: string | undefined): string {
  if (!urlStr) return "UNKNOWN";
  try {
    return new URL(urlStr).hostname;
  } catch {
    return "INVALID_URL";
  }
}

async function main() {
  const outArg = process.argv[2];
  if (!outArg) {
    throw new Error("Usage: tsx scripts/backup-db-snapshot.ts <output-json-path>");
  }

  const outputPath = path.resolve(outArg);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const [
    users,
    accounts,
    sessions,
    verificationTokens,
    reports,
    attachments,
    transactions,
    donors,
    treasuryTransfers,
    subscriptions,
    billingOrders,
    paymentEvents,
    migrations,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.account.findMany(),
    prisma.session.findMany(),
    prisma.verificationToken.findMany(),
    prisma.report.findMany(),
    prisma.attachment.findMany(),
    prisma.transaction.findMany(),
    prisma.donor.findMany(),
    prisma.treasuryTransfer.findMany(),
    prisma.subscription.findMany(),
    prisma.billingOrder.findMany(),
    prisma.paymentEvent.findMany(),
    prisma.$queryRaw<Array<Record<string, unknown>>>`
      SELECT id, checksum, migration_name, finished_at, rolled_back_at, applied_steps_count
      FROM "_prisma_migrations"
      ORDER BY started_at ASC
    `,
  ]);

  const counts = {
    User: users.length,
    Account: accounts.length,
    Session: sessions.length,
    VerificationToken: verificationTokens.length,
    Report: reports.length,
    Attachment: attachments.length,
    Transaction: transactions.length,
    Donor: donors.length,
    TreasuryTransfer: treasuryTransfers.length,
    Subscription: subscriptions.length,
    BillingOrder: billingOrders.length,
    PaymentEvent: paymentEvents.length,
    _prisma_migrations: migrations.length,
  };

  const payload = {
    meta: {
      createdAt: new Date().toISOString(),
      dbHost: getSafeDbHost(process.env.DATABASE_URL),
      counts,
    },
    tables: {
      User: users,
      Account: accounts,
      Session: sessions,
      VerificationToken: verificationTokens,
      Report: reports,
      Attachment: attachments,
      Transaction: transactions,
      Donor: donors,
      TreasuryTransfer: treasuryTransfers,
      Subscription: subscriptions,
      BillingOrder: billingOrders,
      PaymentEvent: paymentEvents,
      _prisma_migrations: migrations,
    },
  };

  const json = JSON.stringify(payload, null, 2);
  fs.writeFileSync(outputPath, json, "utf8");
  const checksum = crypto.createHash("sha256").update(json).digest("hex");

  console.log(
    JSON.stringify(
      {
        status: "BACKUP_OK",
        dbHost: payload.meta.dbHost,
        outputPath,
        bytes: Buffer.byteLength(json, "utf8"),
        sha256: checksum,
        counts,
        existingSubscriptions: subscriptions.map((s) => ({
          id: s.id,
          workspaceKey: s.workspaceKey,
          planCode: s.planCode,
          status: s.status,
        })),
        existingUserRoles: users.reduce<Record<string, number>>((acc, u) => {
          const key = u.role ?? "NULL";
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {}),
        latestMigrations: migrations.map((m) => String(m.migration_name)),
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error("BACKUP_FAILED:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
