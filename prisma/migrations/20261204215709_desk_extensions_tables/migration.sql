-- CreateEnum
CREATE TYPE "shock_kind" AS ENUM ('ASSET_CLASS', 'CURRENCY');

-- CreateEnum
CREATE TYPE "report_status" AS ENUM ('DRAFT', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "client" ADD COLUMN     "benchmark_id" TEXT;

-- AlterTable
ALTER TABLE "report" ADD COLUMN     "review_note" VARCHAR(500),
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_id" TEXT,
ADD COLUMN     "status" "report_status" NOT NULL DEFAULT 'DRAFT';

-- CreateTable
CREATE TABLE "benchmark" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(16) NOT NULL,
    "name" VARCHAR(200) NOT NULL,

    CONSTRAINT "benchmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "benchmark_level" (
    "benchmark_id" TEXT NOT NULL,
    "as_of" DATE NOT NULL,
    "level" DECIMAL(18,6) NOT NULL,

    CONSTRAINT "benchmark_level_pkey" PRIMARY KEY ("benchmark_id","as_of")
);

-- CreateTable
CREATE TABLE "import_batch" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "as_of" DATE NOT NULL,
    "file_name" VARCHAR(200) NOT NULL,
    "file_sha256" CHAR(64) NOT NULL,
    "row_count" INTEGER NOT NULL,
    "replaced_count" INTEGER NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "import_batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scenario" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(400) NOT NULL,

    CONSTRAINT "scenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scenario_shock" (
    "scenario_id" TEXT NOT NULL,
    "kind" "shock_kind" NOT NULL,
    "key" VARCHAR(20) NOT NULL,
    "shock" DECIMAL(8,4) NOT NULL,

    CONSTRAINT "scenario_shock_pkey" PRIMARY KEY ("scenario_id","kind","key")
);

-- CreateIndex
CREATE UNIQUE INDEX "benchmark_code_key" ON "benchmark"("code");

-- CreateIndex
CREATE INDEX "import_batch_account_id_as_of_idx" ON "import_batch"("account_id", "as_of");

-- CreateIndex
CREATE UNIQUE INDEX "scenario_code_key" ON "scenario"("code");

-- AddForeignKey
ALTER TABLE "client" ADD CONSTRAINT "client_benchmark_id_fkey" FOREIGN KEY ("benchmark_id") REFERENCES "benchmark"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "benchmark_level" ADD CONSTRAINT "benchmark_level_benchmark_id_fkey" FOREIGN KEY ("benchmark_id") REFERENCES "benchmark"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batch" ADD CONSTRAINT "import_batch_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "import_batch" ADD CONSTRAINT "import_batch_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scenario_shock" ADD CONSTRAINT "scenario_shock_scenario_id_fkey" FOREIGN KEY ("scenario_id") REFERENCES "scenario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "report" ADD CONSTRAINT "report_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "app_user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
