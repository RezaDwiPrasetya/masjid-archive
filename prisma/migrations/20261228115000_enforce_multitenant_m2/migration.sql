-- DropIndex
DROP INDEX "Donor_normalizedName_key";

-- DropIndex
DROP INDEX "Donor_workspaceId_normalizedName_idx";

-- DropIndex
DROP INDEX "Report_workspaceId_reportDate_idx";

-- AlterTable
ALTER TABLE "Attachment" ALTER COLUMN "workspaceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Donor" ALTER COLUMN "workspaceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Report" ALTER COLUMN "workspaceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "workspaceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Transaction" ALTER COLUMN "workspaceId" SET NOT NULL;

-- AlterTable
ALTER TABLE "TreasuryTransfer" ALTER COLUMN "workspaceId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Donor_workspaceId_normalizedName_key" ON "Donor"("workspaceId", "normalizedName");

-- CreateIndex
CREATE UNIQUE INDEX "Report_workspaceId_reportDate_key" ON "Report"("workspaceId", "reportDate");

