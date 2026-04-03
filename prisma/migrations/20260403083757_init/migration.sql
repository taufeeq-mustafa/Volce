-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'REVIEWER');

-- CreateEnum
CREATE TYPE "BudgetRange" AS ENUM ('UNDER_5K', 'BETWEEN_5K_15K', 'BETWEEN_15K_50K', 'ABOVE_50K');

-- CreateEnum
CREATE TYPE "Urgency" AS ENUM ('ASAP', 'WITHIN_1_MONTH', 'WITHIN_3_MONTHS', 'FLEXIBLE');

-- CreateEnum
CREATE TYPE "BriefSource" AS ENUM ('FORM', 'WEBHOOK');

-- CreateEnum
CREATE TYPE "Stage" AS ENUM ('NEW', 'UNDER_REVIEW', 'PROPOSAL_SENT', 'WON', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProjectCategory" AS ENUM ('WEB_APP', 'MOBILE', 'AI_ML', 'AUTOMATION', 'INTEGRATION');

-- CreateEnum
CREATE TYPE "AnalysisStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETE', 'FAILED');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('STAGE_CHANGE', 'NOTE', 'ASSIGNMENT', 'ANALYSIS_COMPLETE', 'ANALYSIS_FAILED', 'OVERRIDE');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'REVIEWER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brief" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "budgetRange" "BudgetRange" NOT NULL,
    "urgency" "Urgency" NOT NULL,
    "contactName" TEXT NOT NULL,
    "contactEmail" TEXT NOT NULL,
    "source" "BriefSource" NOT NULL DEFAULT 'FORM',
    "stage" "Stage" NOT NULL DEFAULT 'NEW',
    "assignedToId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Brief_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Analysis" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "features" TEXT[],
    "category" "ProjectCategory" NOT NULL,
    "effortMin" INTEGER NOT NULL,
    "effortMax" INTEGER NOT NULL,
    "techStack" TEXT[],
    "complexity" INTEGER NOT NULL,
    "overrideReason" TEXT,
    "overriddenAt" TIMESTAMP(3),
    "overriddenById" TEXT,
    "status" "AnalysisStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Analysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" "EventType" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Brief_stage_createdAt_idx" ON "Brief"("stage", "createdAt");

-- CreateIndex
CREATE INDEX "Brief_assignedToId_stage_idx" ON "Brief"("assignedToId", "stage");

-- CreateIndex
CREATE INDEX "Brief_createdAt_id_idx" ON "Brief"("createdAt", "id");

-- CreateIndex
CREATE INDEX "Brief_source_idx" ON "Brief"("source");

-- CreateIndex
CREATE UNIQUE INDEX "Analysis_briefId_key" ON "Analysis"("briefId");

-- CreateIndex
CREATE INDEX "Event_briefId_createdAt_idx" ON "Event"("briefId", "createdAt");

-- AddForeignKey
ALTER TABLE "Brief" ADD CONSTRAINT "Brief_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Analysis" ADD CONSTRAINT "Analysis_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "Brief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "Brief"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
