-- Gerado por scripts/php/generate.ts; MySQL 8 / MariaDB 10.4+.
CREATE TABLE `User` (
  `editorPreferences` JSON NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` LONGTEXT NOT NULL,
  `email` VARCHAR(254) NOT NULL,
  `role` LONGTEXT NOT NULL,
  `professionalAuthorized` TINYINT(1) NOT NULL,
  `passwordHash` LONGTEXT NOT NULL,
  `googleSubject` VARCHAR(191) NULL,
  UNIQUE KEY `uq_User_0` (`email`),
  UNIQUE KEY `uq_User_1` (`googleSubject`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Session` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `expiresAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Student` (
  `personalId` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NULL,
  `linkStatus` LONGTEXT NOT NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` LONGTEXT NOT NULL,
  `birthDate` LONGTEXT NULL,
  `phone` LONGTEXT NOT NULL,
  `email` LONGTEXT NOT NULL,
  `sex` LONGTEXT NOT NULL,
  `trainingGroup` LONGTEXT NOT NULL,
  `startDate` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  `mainGoal` LONGTEXT NOT NULL,
  `secondaryGoals` LONGTEXT NOT NULL,
  `experience` LONGTEXT NOT NULL,
  `weeklyFrequency` INT NOT NULL,
  `availability` LONGTEXT NOT NULL,
  `notes` LONGTEXT NOT NULL,
  `injuries` LONGTEXT NOT NULL,
  `limitations` LONGTEXT NOT NULL,
  `surgeries` LONGTEXT NOT NULL,
  `conditions` LONGTEXT NOT NULL,
  `medications` LONGTEXT NOT NULL,
  `restrictions` LONGTEXT NOT NULL,
  `emergencyContact` LONGTEXT NOT NULL,
  `nextEvaluationDate` LONGTEXT NULL,
  `programId` VARCHAR(191) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Program` (
  `ownerId` VARCHAR(191) NOT NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` LONGTEXT NOT NULL,
  `description` LONGTEXT NOT NULL,
  `weeklyFrequency` INT NOT NULL,
  `cycleDays` INT NOT NULL,
  `sessions` LONGTEXT NOT NULL,
  `workouts` JSON NOT NULL,
  `revision` INT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EvaluationTemplate` (
  `ownerId` VARCHAR(191) NOT NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NOT NULL,
  `version` INT NOT NULL,
  `cycleDays` INT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_EvaluationTemplate_0` (`name`,`version`,`ownerId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EvaluationQuestion` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `templateId` VARCHAR(191) NOT NULL,
  `position` INT NOT NULL,
  `dimension` LONGTEXT NOT NULL,
  `text` LONGTEXT NOT NULL,
  `type` LONGTEXT NOT NULL,
  `required` TINYINT(1) NOT NULL,
  `min` DOUBLE NULL,
  `max` DOUBLE NULL,
  UNIQUE KEY `uq_EvaluationQuestion_0` (`templateId`,`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EvaluationOption` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `questionId` VARCHAR(191) NOT NULL,
  `position` INT NOT NULL,
  `label` LONGTEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Evaluation` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `studentId` VARCHAR(191) NOT NULL,
  `templateId` VARCHAR(191) NOT NULL,
  `programId` VARCHAR(191) NULL,
  `programSnapshot` LONGTEXT NOT NULL,
  `date` VARCHAR(191) NOT NULL,
  `cycle` INT NOT NULL,
  `evaluator` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  `notes` LONGTEXT NOT NULL,
  `conclusion` LONGTEXT NOT NULL,
  `actionPlan` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_Evaluation_0` (`studentId`,`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EvaluationAnswer` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `evaluationId` VARCHAR(191) NOT NULL,
  `questionId` VARCHAR(191) NOT NULL,
  `value` LONGTEXT NOT NULL,
  UNIQUE KEY `uq_EvaluationAnswer_0` (`evaluationId`,`questionId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `TrackingRecord` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `studentId` VARCHAR(191) NOT NULL,
  `kind` VARCHAR(191) NOT NULL,
  `date` VARCHAR(191) NOT NULL,
  `data` JSON NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_TrackingRecord_0` (`studentId`,`kind`,`date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `HistoryEntry` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `studentId` VARCHAR(191) NOT NULL,
  `action` LONGTEXT NOT NULL,
  `detail` JSON NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  KEY `ix_HistoryEntry_0` (`studentId`,`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Invitation` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `tokenHash` VARCHAR(191) NOT NULL,
  `studentId` VARCHAR(191) NOT NULL,
  `expiresAt` VARCHAR(24) NOT NULL,
  `consumedAt` VARCHAR(24) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_Invitation_0` (`tokenHash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EnrollmentLink` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `personalId` VARCHAR(191) NOT NULL,
  `token` VARCHAR(191) NOT NULL,
  `active` TINYINT(1) NOT NULL,
  `publicName` LONGTEXT NOT NULL,
  `contact` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_EnrollmentLink_0` (`personalId`),
  UNIQUE KEY `uq_EnrollmentLink_1` (`token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EnrollmentChallenge` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `linkId` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `expiresAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EnrollmentRequest` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `personalId` VARCHAR(191) NOT NULL,
  `emailHash` VARCHAR(191) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `healthPayload` LONGTEXT NULL,
  `status` VARCHAR(191) NOT NULL,
  `studentId` VARCHAR(191) NULL,
  `policyVersion` LONGTEXT NOT NULL,
  `consentAt` VARCHAR(24) NOT NULL,
  `healthConsentAt` VARCHAR(24) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_EnrollmentRequest_0` (`studentId`),
  UNIQUE KEY `uq_EnrollmentRequest_1` (`personalId`,`emailHash`),
  KEY `ix_EnrollmentRequest_0` (`personalId`,`status`,`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `EnrollmentEvent` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `requestId` VARCHAR(191) NOT NULL,
  `status` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutPlan` (
  `sequenceState` JSON NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `studentId` VARCHAR(191) NOT NULL,
  `title` LONGTEXT NOT NULL,
  `objective` LONGTEXT NOT NULL,
  `difficulty` LONGTEXT NOT NULL,
  `startsAt` LONGTEXT NOT NULL,
  `endsAt` LONGTEXT NULL,
  `instructions` LONGTEXT NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `publishedAt` VARCHAR(24) NULL,
  `revision` INT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_WorkoutPlan_0` (`studentId`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Workout` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `planId` VARCHAR(191) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `subtitle` LONGTEXT NOT NULL,
  `instructions` LONGTEXT NOT NULL,
  `orderIndex` INT NOT NULL,
  `deletedAt` VARCHAR(24) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_Workout_0` (`planId`,`orderIndex`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Exercise` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `muscleGroup` LONGTEXT NOT NULL,
  `category` LONGTEXT NOT NULL,
  `equipment` LONGTEXT NOT NULL,
  `description` LONGTEXT NOT NULL,
  `imageUrl` LONGTEXT NOT NULL,
  `videoUrl` LONGTEXT NOT NULL,
  `notes` LONGTEXT NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `favorite` TINYINT(1) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_Exercise_0` (`ownerId`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutExercise` (
  `alternativeConfiguration` JSON NULL,
  `stage` LONGTEXT NULL,
  `groupCompletionMode` LONGTEXT NULL,
  `combination` JSON NULL,
  `dropSet` JSON NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `workoutId` VARCHAR(191) NOT NULL,
  `exerciseId` VARCHAR(191) NOT NULL,
  `alternativeExerciseId` VARCHAR(191) NULL,
  `orderIndex` INT NOT NULL,
  `groupId` LONGTEXT NULL,
  `series` JSON NOT NULL,
  `studentLoads` JSON NULL,
  `studentProgress` JSON NULL,
  `sets` INT NULL,
  `repetitions` LONGTEXT NOT NULL,
  `load` DOUBLE NULL,
  `durationSeconds` INT NULL,
  `restSeconds` INT NULL,
  `rir` DOUBLE NULL,
  `rpe` DOUBLE NULL,
  `cadence` LONGTEXT NOT NULL,
  `notes` LONGTEXT NOT NULL,
  `deletedAt` VARCHAR(24) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_WorkoutExercise_0` (`workoutId`,`orderIndex`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutFeedback` (
  `completionId` VARCHAR(191) NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `workoutId` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `comment` LONGTEXT NOT NULL,
  `photo` LONGTEXT NOT NULL,
  `groupId` VARCHAR(191) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_WorkoutFeedback_0` (`workoutId`,`requestId`),
  KEY `ix_WorkoutFeedback_0` (`workoutId`,`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `FitnessGroup` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `description` LONGTEXT NOT NULL,
  `inviteCode` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_FitnessGroup_0` (`inviteCode`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `FitnessGroupMember` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `groupId` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NOT NULL,
  `joinedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_FitnessGroupMember_0` (`groupId`,`accountId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `FitnessChallenge` (
  `metric` LONGTEXT NOT NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `groupId` VARCHAR(191) NOT NULL,
  `title` LONGTEXT NOT NULL,
  `startsAt` LONGTEXT NOT NULL,
  `endsAt` LONGTEXT NOT NULL,
  `goal` INT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutCompletion` (
  `sessionId` VARCHAR(191) NULL,
  `sessionSnapshot` JSON NULL,
  `loads` JSON NOT NULL,
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `workoutId` VARCHAR(191) NOT NULL,
  `completedOn` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_WorkoutCompletion_0` (`sessionId`),
  KEY `ix_WorkoutCompletion_0` (`workoutId`,`completedOn`),
  KEY `ix_WorkoutCompletion_1` (`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `TrainingSession` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `accountId` VARCHAR(191) NOT NULL,
  `workoutId` VARCHAR(191) NULL,
  `planId` LONGTEXT NULL,
  `activeKey` VARCHAR(191) NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `modality` LONGTEXT NOT NULL,
  `localDate` VARCHAR(191) NOT NULL,
  `startedAt` VARCHAR(24) NOT NULL,
  `endedAt` VARCHAR(24) NULL,
  `pausedAt` VARCHAR(24) NULL,
  `pausedMs` INT NOT NULL,
  `pausedSeconds` INT NOT NULL,
  `durationSeconds` INT NULL,
  `revision` INT NOT NULL,
  `prescription` JSON NOT NULL,
  `progress` JSON NOT NULL,
  `comment` LONGTEXT NOT NULL,
  UNIQUE KEY `uq_TrainingSession_0` (`activeKey`),
  UNIQUE KEY `uq_TrainingSession_1` (`accountId`,`requestId`),
  KEY `ix_TrainingSession_0` (`accountId`,`localDate`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `TrainingSessionPhoto` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `sessionId` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `image` MEDIUMBLOB NOT NULL,
  `thumbnail` MEDIUMBLOB NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_TrainingSessionPhoto_0` (`sessionId`,`requestId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `PrescriptionPreset` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `name` LONGTEXT NOT NULL,
  `series` JSON NOT NULL,
  `configuration` JSON NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  KEY `ix_PrescriptionPreset_0` (`ownerId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutTemplate` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `folderId` VARCHAR(191) NULL,
  `name` LONGTEXT NOT NULL,
  `subtitle` LONGTEXT NOT NULL,
  `instructions` LONGTEXT NOT NULL,
  `exercises` JSON NOT NULL,
  `revision` INT NOT NULL,
  `position` INT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  KEY `ix_WorkoutTemplate_0` (`ownerId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `WorkoutFolder` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_WorkoutFolder_0` (`ownerId`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialProfile` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `bio` LONGTEXT NOT NULL,
  `discoverable` TINYINT(1) NOT NULL,
  `notificationsEnabled` TINYINT(1) NOT NULL,
  `avatarAssetId` VARCHAR(191) NULL,
  `demo` TINYINT(1) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialProfile_0` (`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialAsset` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `ownerId` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `image` MEDIUMBLOB NOT NULL,
  `thumbnail` MEDIUMBLOB NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialAsset_0` (`ownerId`,`requestId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Friendship` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `pairKey` VARCHAR(191) NOT NULL,
  `requesterId` VARCHAR(191) NOT NULL,
  `recipientId` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_Friendship_0` (`pairKey`),
  KEY `ix_Friendship_0` (`recipientId`,`status`),
  KEY `ix_Friendship_1` (`requesterId`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialBlock` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `blockerId` VARCHAR(191) NOT NULL,
  `blockedId` VARCHAR(191) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialBlock_0` (`blockerId`,`blockedId`),
  KEY `ix_SocialBlock_0` (`blockedId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialPost` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `authorId` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `sessionId` VARCHAR(191) NULL,
  `groupId` VARCHAR(191) NULL,
  `challengeId` VARCHAR(191) NULL,
  `caption` LONGTEXT NOT NULL,
  `modality` LONGTEXT NOT NULL,
  `activityName` LONGTEXT NOT NULL,
  `activityDate` LONGTEXT NULL,
  `visibility` VARCHAR(191) NOT NULL,
  `published` TINYINT(1) NOT NULL,
  `demo` TINYINT(1) NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  `deletedAt` VARCHAR(24) NULL,
  UNIQUE KEY `uq_SocialPost_0` (`authorId`,`requestId`),
  KEY `ix_SocialPost_0` (`visibility`,`createdAt`,`id`),
  KEY `ix_SocialPost_1` (`authorId`,`createdAt`,`id`),
  KEY `ix_SocialPost_2` (`groupId`,`createdAt`,`id`),
  KEY `ix_SocialPost_3` (`challengeId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialPostMedia` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `postId` VARCHAR(191) NOT NULL,
  `assetId` VARCHAR(191) NULL,
  `sessionPhotoId` VARCHAR(191) NULL,
  `position` INT NOT NULL,
  UNIQUE KEY `uq_SocialPostMedia_0` (`postId`,`position`),
  KEY `ix_SocialPostMedia_0` (`assetId`),
  KEY `ix_SocialPostMedia_1` (`sessionPhotoId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialPostReaction` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `postId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `type` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialPostReaction_0` (`postId`,`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialComment` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `postId` VARCHAR(191) NOT NULL,
  `authorId` VARCHAR(191) NOT NULL,
  `requestId` VARCHAR(191) NOT NULL,
  `content` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  `deletedAt` VARCHAR(24) NULL,
  UNIQUE KEY `uq_SocialComment_0` (`authorId`,`requestId`),
  KEY `ix_SocialComment_0` (`postId`,`createdAt`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialCommentReaction` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `commentId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `type` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  `updatedAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialCommentReaction_0` (`commentId`,`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialHiddenPost` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `postId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  UNIQUE KEY `uq_SocialHiddenPost_0` (`postId`,`userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialReport` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `postId` VARCHAR(191) NOT NULL,
  `commentId` VARCHAR(191) NULL,
  `targetKey` VARCHAR(191) NOT NULL,
  `reason` LONGTEXT NOT NULL,
  `status` LONGTEXT NOT NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialReport_0` (`userId`,`targetKey`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `SocialNotification` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `recipientId` VARCHAR(191) NOT NULL,
  `actorId` VARCHAR(191) NOT NULL,
  `eventKey` VARCHAR(191) NOT NULL,
  `kind` LONGTEXT NOT NULL,
  `postId` VARCHAR(191) NULL,
  `content` LONGTEXT NOT NULL,
  `readAt` VARCHAR(24) NULL,
  `createdAt` VARCHAR(24) NOT NULL,
  UNIQUE KEY `uq_SocialNotification_0` (`eventKey`),
  KEY `ix_SocialNotification_0` (`recipientId`,`readAt`,`createdAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `RateLimit` (`id` VARCHAR(64) PRIMARY KEY, `hits` INT NOT NULL, `expires` BIGINT NOT NULL) ENGINE=InnoDB;

CREATE TABLE `MigrationReceipt` (`id` VARCHAR(64) PRIMARY KEY, `createdAt` VARCHAR(24) NOT NULL) ENGINE=InnoDB;

ALTER TABLE `Session` ADD CONSTRAINT `fk_Session_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `Student` ADD CONSTRAINT `fk_Student_personalId` FOREIGN KEY (`personalId`) REFERENCES `User` (`id`) ON DELETE RESTRICT;

ALTER TABLE `Student` ADD CONSTRAINT `fk_Student_accountId` FOREIGN KEY (`accountId`) REFERENCES `User` (`id`) ON DELETE SET NULL;

ALTER TABLE `Student` ADD CONSTRAINT `fk_Student_programId` FOREIGN KEY (`programId`) REFERENCES `Program` (`id`) ON DELETE SET NULL;

ALTER TABLE `Program` ADD CONSTRAINT `fk_Program_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT;

ALTER TABLE `EvaluationQuestion` ADD CONSTRAINT `fk_EvaluationQuestion_templateId` FOREIGN KEY (`templateId`) REFERENCES `EvaluationTemplate` (`id`) ON DELETE CASCADE;

ALTER TABLE `EvaluationOption` ADD CONSTRAINT `fk_EvaluationOption_questionId` FOREIGN KEY (`questionId`) REFERENCES `EvaluationQuestion` (`id`) ON DELETE CASCADE;

ALTER TABLE `Evaluation` ADD CONSTRAINT `fk_Evaluation_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `Evaluation` ADD CONSTRAINT `fk_Evaluation_templateId` FOREIGN KEY (`templateId`) REFERENCES `EvaluationTemplate` (`id`) ON DELETE RESTRICT;

ALTER TABLE `Evaluation` ADD CONSTRAINT `fk_Evaluation_programId` FOREIGN KEY (`programId`) REFERENCES `Program` (`id`) ON DELETE SET NULL;

ALTER TABLE `EvaluationAnswer` ADD CONSTRAINT `fk_EvaluationAnswer_evaluationId` FOREIGN KEY (`evaluationId`) REFERENCES `Evaluation` (`id`) ON DELETE CASCADE;

ALTER TABLE `EvaluationAnswer` ADD CONSTRAINT `fk_EvaluationAnswer_questionId` FOREIGN KEY (`questionId`) REFERENCES `EvaluationQuestion` (`id`) ON DELETE RESTRICT;

ALTER TABLE `TrackingRecord` ADD CONSTRAINT `fk_TrackingRecord_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `HistoryEntry` ADD CONSTRAINT `fk_HistoryEntry_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `Invitation` ADD CONSTRAINT `fk_Invitation_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `EnrollmentLink` ADD CONSTRAINT `fk_EnrollmentLink_personalId` FOREIGN KEY (`personalId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `EnrollmentChallenge` ADD CONSTRAINT `fk_EnrollmentChallenge_linkId` FOREIGN KEY (`linkId`) REFERENCES `EnrollmentLink` (`id`) ON DELETE CASCADE;

ALTER TABLE `EnrollmentRequest` ADD CONSTRAINT `fk_EnrollmentRequest_personalId` FOREIGN KEY (`personalId`) REFERENCES `User` (`id`) ON DELETE RESTRICT;

ALTER TABLE `EnrollmentRequest` ADD CONSTRAINT `fk_EnrollmentRequest_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `EnrollmentEvent` ADD CONSTRAINT `fk_EnrollmentEvent_requestId` FOREIGN KEY (`requestId`) REFERENCES `EnrollmentRequest` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutPlan` ADD CONSTRAINT `fk_WorkoutPlan_studentId` FOREIGN KEY (`studentId`) REFERENCES `Student` (`id`) ON DELETE CASCADE;

ALTER TABLE `Workout` ADD CONSTRAINT `fk_Workout_planId` FOREIGN KEY (`planId`) REFERENCES `WorkoutPlan` (`id`) ON DELETE CASCADE;

ALTER TABLE `Exercise` ADD CONSTRAINT `fk_Exercise_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT;

ALTER TABLE `WorkoutExercise` ADD CONSTRAINT `fk_WorkoutExercise_workoutId` FOREIGN KEY (`workoutId`) REFERENCES `Workout` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutExercise` ADD CONSTRAINT `fk_WorkoutExercise_exerciseId` FOREIGN KEY (`exerciseId`) REFERENCES `Exercise` (`id`) ON DELETE RESTRICT;

ALTER TABLE `WorkoutExercise` ADD CONSTRAINT `fk_WorkoutExercise_alternativeExerciseId` FOREIGN KEY (`alternativeExerciseId`) REFERENCES `Exercise` (`id`) ON DELETE RESTRICT;

ALTER TABLE `WorkoutFeedback` ADD CONSTRAINT `fk_WorkoutFeedback_completionId` FOREIGN KEY (`completionId`) REFERENCES `WorkoutCompletion` (`id`) ON DELETE SET NULL;

ALTER TABLE `WorkoutFeedback` ADD CONSTRAINT `fk_WorkoutFeedback_workoutId` FOREIGN KEY (`workoutId`) REFERENCES `Workout` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutFeedback` ADD CONSTRAINT `fk_WorkoutFeedback_groupId` FOREIGN KEY (`groupId`) REFERENCES `FitnessGroup` (`id`) ON DELETE SET NULL;

ALTER TABLE `FitnessGroup` ADD CONSTRAINT `fk_FitnessGroup_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT;

ALTER TABLE `FitnessGroupMember` ADD CONSTRAINT `fk_FitnessGroupMember_groupId` FOREIGN KEY (`groupId`) REFERENCES `FitnessGroup` (`id`) ON DELETE CASCADE;

ALTER TABLE `FitnessGroupMember` ADD CONSTRAINT `fk_FitnessGroupMember_accountId` FOREIGN KEY (`accountId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `FitnessChallenge` ADD CONSTRAINT `fk_FitnessChallenge_groupId` FOREIGN KEY (`groupId`) REFERENCES `FitnessGroup` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutCompletion` ADD CONSTRAINT `fk_WorkoutCompletion_sessionId` FOREIGN KEY (`sessionId`) REFERENCES `TrainingSession` (`id`) ON DELETE SET NULL;

ALTER TABLE `WorkoutCompletion` ADD CONSTRAINT `fk_WorkoutCompletion_workoutId` FOREIGN KEY (`workoutId`) REFERENCES `Workout` (`id`) ON DELETE CASCADE;

ALTER TABLE `TrainingSession` ADD CONSTRAINT `fk_TrainingSession_accountId` FOREIGN KEY (`accountId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `TrainingSession` ADD CONSTRAINT `fk_TrainingSession_workoutId` FOREIGN KEY (`workoutId`) REFERENCES `Workout` (`id`) ON DELETE SET NULL;

ALTER TABLE `TrainingSessionPhoto` ADD CONSTRAINT `fk_TrainingSessionPhoto_sessionId` FOREIGN KEY (`sessionId`) REFERENCES `TrainingSession` (`id`) ON DELETE CASCADE;

ALTER TABLE `PrescriptionPreset` ADD CONSTRAINT `fk_PrescriptionPreset_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutTemplate` ADD CONSTRAINT `fk_WorkoutTemplate_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `WorkoutTemplate` ADD CONSTRAINT `fk_WorkoutTemplate_folderId` FOREIGN KEY (`folderId`) REFERENCES `WorkoutFolder` (`id`) ON DELETE SET NULL;

ALTER TABLE `WorkoutFolder` ADD CONSTRAINT `fk_WorkoutFolder_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialProfile` ADD CONSTRAINT `fk_SocialProfile_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialProfile` ADD CONSTRAINT `fk_SocialProfile_avatarAssetId` FOREIGN KEY (`avatarAssetId`) REFERENCES `SocialAsset` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialAsset` ADD CONSTRAINT `fk_SocialAsset_ownerId` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `Friendship` ADD CONSTRAINT `fk_Friendship_requesterId` FOREIGN KEY (`requesterId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `Friendship` ADD CONSTRAINT `fk_Friendship_recipientId` FOREIGN KEY (`recipientId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialBlock` ADD CONSTRAINT `fk_SocialBlock_blockerId` FOREIGN KEY (`blockerId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialBlock` ADD CONSTRAINT `fk_SocialBlock_blockedId` FOREIGN KEY (`blockedId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialPost` ADD CONSTRAINT `fk_SocialPost_authorId` FOREIGN KEY (`authorId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialPost` ADD CONSTRAINT `fk_SocialPost_sessionId` FOREIGN KEY (`sessionId`) REFERENCES `TrainingSession` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialPost` ADD CONSTRAINT `fk_SocialPost_groupId` FOREIGN KEY (`groupId`) REFERENCES `FitnessGroup` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialPost` ADD CONSTRAINT `fk_SocialPost_challengeId` FOREIGN KEY (`challengeId`) REFERENCES `FitnessChallenge` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialPostMedia` ADD CONSTRAINT `fk_SocialPostMedia_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialPostMedia` ADD CONSTRAINT `fk_SocialPostMedia_assetId` FOREIGN KEY (`assetId`) REFERENCES `SocialAsset` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialPostMedia` ADD CONSTRAINT `fk_SocialPostMedia_sessionPhotoId` FOREIGN KEY (`sessionPhotoId`) REFERENCES `TrainingSessionPhoto` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialPostReaction` ADD CONSTRAINT `fk_SocialPostReaction_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialPostReaction` ADD CONSTRAINT `fk_SocialPostReaction_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialComment` ADD CONSTRAINT `fk_SocialComment_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialComment` ADD CONSTRAINT `fk_SocialComment_authorId` FOREIGN KEY (`authorId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialCommentReaction` ADD CONSTRAINT `fk_SocialCommentReaction_commentId` FOREIGN KEY (`commentId`) REFERENCES `SocialComment` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialCommentReaction` ADD CONSTRAINT `fk_SocialCommentReaction_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialHiddenPost` ADD CONSTRAINT `fk_SocialHiddenPost_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialHiddenPost` ADD CONSTRAINT `fk_SocialHiddenPost_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialReport` ADD CONSTRAINT `fk_SocialReport_userId` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialReport` ADD CONSTRAINT `fk_SocialReport_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialReport` ADD CONSTRAINT `fk_SocialReport_commentId` FOREIGN KEY (`commentId`) REFERENCES `SocialComment` (`id`) ON DELETE SET NULL;

ALTER TABLE `SocialNotification` ADD CONSTRAINT `fk_SocialNotification_recipientId` FOREIGN KEY (`recipientId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialNotification` ADD CONSTRAINT `fk_SocialNotification_actorId` FOREIGN KEY (`actorId`) REFERENCES `User` (`id`) ON DELETE CASCADE;

ALTER TABLE `SocialNotification` ADD CONSTRAINT `fk_SocialNotification_postId` FOREIGN KEY (`postId`) REFERENCES `SocialPost` (`id`) ON DELETE SET NULL;
