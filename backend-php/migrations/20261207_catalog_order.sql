-- Migração aditiva. Não recriar tabelas nem alterar exercícios ou prescrições.
ALTER TABLE `WorkoutTemplate` ADD COLUMN `position` INT NOT NULL DEFAULT 0;
