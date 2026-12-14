-- Aplicar uma vez antes de habilitar o login Google. Não modifica senhas ou sessões.
ALTER TABLE `User` ADD COLUMN `googleSubject` VARCHAR(191) NULL;
CREATE UNIQUE INDEX `User_googleSubject_key` ON `User` (`googleSubject`);
