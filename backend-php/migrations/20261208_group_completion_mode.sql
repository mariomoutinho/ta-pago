-- Aplicar somente após backup e quando a coluna ainda não existir.
ALTER TABLE `WorkoutExercise` ADD COLUMN `groupCompletionMode` LONGTEXT NULL;
