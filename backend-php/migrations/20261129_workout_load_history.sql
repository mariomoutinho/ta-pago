-- Preserva conclusões anteriores sem inventar histórico de cargas.
ALTER TABLE `WorkoutCompletion` ADD COLUMN `loads` JSON NULL;
UPDATE `WorkoutCompletion` SET `loads`=JSON_ARRAY() WHERE `loads` IS NULL;
ALTER TABLE `WorkoutCompletion` MODIFY COLUMN `loads` JSON NOT NULL;
