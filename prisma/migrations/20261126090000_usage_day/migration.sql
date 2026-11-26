-- Usage (26 Nov): how often each person opens the app, per member per day (KMCC's day) - for the owner's usage screen
-- in the AI service's Command Center. IF NOT EXISTS: safe to run again.
CREATE TABLE IF NOT EXISTS "UsageDay" (
  "memberId" TEXT NOT NULL,
  "day" TEXT NOT NULL,
  "opens" INTEGER NOT NULL DEFAULT 0,
  "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UsageDay_pkey" PRIMARY KEY ("memberId", "day")
);
CREATE INDEX IF NOT EXISTS "UsageDay_day_idx" ON "UsageDay"("day");
