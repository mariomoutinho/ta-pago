-- Aplicar após 20261129_training_sessions.sql.
ALTER TABLE `TrainingSession` ADD COLUMN `pausedSeconds` INT NOT NULL DEFAULT 0;
UPDATE `TrainingSession` SET `pausedSeconds` = FLOOR(`pausedMs` / 1000);
