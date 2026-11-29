-- Aplicar após 20261129_workout_session_snapshot.sql, com backup e janela de manutenção.
-- Preserva todas as conclusões existentes; a data deixa de ser a identidade da sessão.
ALTER TABLE `WorkoutPlan` ADD COLUMN `sequenceState` JSON NULL;
CREATE TABLE `TrainingSession` (
 `id` VARCHAR(191) NOT NULL PRIMARY KEY, `accountId` VARCHAR(191) NOT NULL,
 `workoutId` VARCHAR(191) NULL, `planId` LONGTEXT NULL, `activeKey` VARCHAR(191) NULL,
 `requestId` VARCHAR(191) NOT NULL, `status` VARCHAR(191) NOT NULL, `name` LONGTEXT NOT NULL,
 `modality` LONGTEXT NOT NULL, `localDate` VARCHAR(191) NOT NULL,
 `startedAt` VARCHAR(24) NOT NULL, `endedAt` VARCHAR(24) NULL, `pausedAt` VARCHAR(24) NULL,
 `pausedMs` INT NOT NULL, `durationSeconds` INT NULL, `revision` INT NOT NULL,
 `prescription` JSON NOT NULL, `progress` JSON NOT NULL, `comment` LONGTEXT NOT NULL,
 UNIQUE KEY `uq_TrainingSession_0` (`activeKey`), UNIQUE KEY `uq_TrainingSession_1` (`accountId`,`requestId`),
 KEY `ix_TrainingSession_0` (`accountId`,`localDate`,`status`),
 CONSTRAINT `fk_TrainingSession_accountId` FOREIGN KEY (`accountId`) REFERENCES `User` (`id`) ON DELETE CASCADE,
 CONSTRAINT `fk_TrainingSession_workoutId` FOREIGN KEY (`workoutId`) REFERENCES `Workout` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
ALTER TABLE `WorkoutCompletion` ADD COLUMN `sessionId` VARCHAR(191) NULL,
 ADD KEY `ix_WorkoutCompletion_workout_date` (`workoutId`,`completedOn`);
ALTER TABLE `WorkoutCompletion` DROP INDEX `uq_WorkoutCompletion_0`,
 ADD UNIQUE KEY `uq_WorkoutCompletion_0` (`sessionId`),
 ADD CONSTRAINT `fk_WorkoutCompletion_sessionId` FOREIGN KEY (`sessionId`) REFERENCES `TrainingSession` (`id`) ON DELETE SET NULL;
CREATE TABLE `TrainingSessionPhoto` (
 `id` VARCHAR(191) NOT NULL PRIMARY KEY, `sessionId` VARCHAR(191) NOT NULL, `requestId` VARCHAR(191) NOT NULL,
 `image` MEDIUMBLOB NOT NULL, `thumbnail` MEDIUMBLOB NOT NULL, `createdAt` VARCHAR(24) NOT NULL,
 UNIQUE KEY `uq_TrainingSessionPhoto_0` (`sessionId`,`requestId`),
 CONSTRAINT `fk_TrainingSessionPhoto_sessionId` FOREIGN KEY (`sessionId`) REFERENCES `TrainingSession` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
