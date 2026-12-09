-- Migração aditiva: preserva a associação alternativeExerciseId e os históricos existentes.
ALTER TABLE `WorkoutExercise` ADD COLUMN `alternativeConfiguration` JSON NULL;
