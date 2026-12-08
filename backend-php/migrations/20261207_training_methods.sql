-- Expansão aditiva: grupos legados continuam sem classificação.
ALTER TABLE `WorkoutExercise` ADD COLUMN `combination` JSON NULL;
ALTER TABLE `WorkoutExercise` ADD COLUMN `dropSet` JSON NULL;
ALTER TABLE `User` ADD COLUMN `editorPreferences` JSON NULL;
