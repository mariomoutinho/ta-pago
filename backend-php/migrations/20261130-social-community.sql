-- Aplicar uma vez após backup. Sem exclusão/recriação de tabelas existentes.
ALTER TABLE `FitnessChallenge` ADD COLUMN `metric` LONGTEXT NOT NULL DEFAULT 'WORKOUTS';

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
