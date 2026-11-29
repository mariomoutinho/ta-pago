DROP INDEX "WorkoutCompletion_workoutId_completedOn_key";
ALTER TABLE "WorkoutPlan" ADD COLUMN "sequenceState" JSONB;
CREATE INDEX "WorkoutCompletion_workoutId_completedOn_idx" ON "WorkoutCompletion"("workoutId", "completedOn");
CREATE TABLE "TrainingSession" (
 "id" TEXT NOT NULL PRIMARY KEY, "accountId" TEXT NOT NULL, "workoutId" TEXT, "planId" TEXT,
 "activeKey" TEXT, "requestId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
 "name" TEXT NOT NULL, "modality" TEXT NOT NULL DEFAULT 'Musculação', "localDate" TEXT NOT NULL,
 "startedAt" DATETIME NOT NULL, "endedAt" DATETIME, "pausedAt" DATETIME,
 "pausedMs" INTEGER NOT NULL DEFAULT 0, "durationSeconds" INTEGER, "revision" INTEGER NOT NULL DEFAULT 1,
 "prescription" JSONB NOT NULL, "progress" JSONB NOT NULL DEFAULT '{}', "comment" TEXT NOT NULL DEFAULT '',
 FOREIGN KEY ("accountId") REFERENCES "User"("id") ON DELETE CASCADE,
 FOREIGN KEY ("workoutId") REFERENCES "Workout"("id") ON DELETE SET NULL
);
CREATE UNIQUE INDEX "TrainingSession_activeKey_key" ON "TrainingSession"("activeKey");
CREATE UNIQUE INDEX "TrainingSession_accountId_requestId_key" ON "TrainingSession"("accountId","requestId");
CREATE INDEX "TrainingSession_accountId_localDate_status_idx" ON "TrainingSession"("accountId","localDate","status");
ALTER TABLE "WorkoutCompletion" ADD COLUMN "sessionId" TEXT REFERENCES "TrainingSession"("id") ON DELETE SET NULL;
CREATE UNIQUE INDEX "WorkoutCompletion_sessionId_key" ON "WorkoutCompletion"("sessionId");
CREATE TABLE "TrainingSessionPhoto" (
 "id" TEXT NOT NULL PRIMARY KEY, "sessionId" TEXT NOT NULL, "requestId" TEXT NOT NULL,
 "image" BLOB NOT NULL, "thumbnail" BLOB NOT NULL, "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "TrainingSessionPhoto_sessionId_requestId_key" ON "TrainingSessionPhoto"("sessionId","requestId");
