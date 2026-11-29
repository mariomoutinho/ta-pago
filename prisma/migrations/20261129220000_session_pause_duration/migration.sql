-- Duração acumulada em segundos para permitir pausas de semanas/meses sem exceder Int32.
ALTER TABLE "TrainingSession" ADD COLUMN "pausedSeconds" INTEGER NOT NULL DEFAULT 0;
UPDATE "TrainingSession" SET "pausedSeconds" = CAST("pausedMs" / 1000 AS INTEGER);
