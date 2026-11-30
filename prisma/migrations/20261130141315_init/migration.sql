-- CreateTable
CREATE TABLE `Devotional` (
    `id` VARCHAR(64) NOT NULL,
    `createdTime` DATETIME(3) NOT NULL,
    `permalinkUrl` VARCHAR(500) NOT NULL,
    `scripture` VARCHAR(191) NOT NULL,
    `verses` JSON NOT NULL,
    `reflectionQuestions` JSON NOT NULL,
    `content` TEXT NOT NULL,
    `title` VARCHAR(500) NOT NULL,
    `prayer` TEXT NOT NULL,
    `publishAt` DATETIME(3) NULL,
    `fetchedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `audioStatus` VARCHAR(16) NULL,
    `audioVoiceId` VARCHAR(64) NULL,
    `scriptOverrides` JSON NULL,

    INDEX `Devotional_createdTime_idx`(`createdTime`),
    INDEX `Devotional_publishAt_idx`(`publishAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DevotionalAudio` (
    `id` VARCHAR(36) NOT NULL,
    `devotionalId` VARCHAR(64) NOT NULL,
    `section` VARCHAR(16) NOT NULL,
    `sectionIndex` INTEGER NOT NULL,
    `scriptText` TEXT NOT NULL,
    `audioUrl` VARCHAR(500) NOT NULL,
    `audioDuration` DOUBLE NOT NULL,
    `voiceId` VARCHAR(64) NOT NULL,
    `modelId` VARCHAR(64) NOT NULL,
    `sentences` JSON NOT NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `errorMessage` TEXT NULL,
    `generatedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `DevotionalAudio_devotionalId_idx`(`devotionalId`),
    INDEX `DevotionalAudio_status_idx`(`status`),
    UNIQUE INDEX `DevotionalAudio_devotionalId_section_key`(`devotionalId`, `section`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VoicePool` (
    `id` VARCHAR(36) NOT NULL,
    `voiceId` VARCHAR(64) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `gender` VARCHAR(16) NULL,
    `style` VARCHAR(32) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `outroAudioUrl` VARCHAR(500) NULL,
    `outroDuration` DOUBLE NULL,
    `outroSentences` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `VoicePool_voiceId_key`(`voiceId`),
    INDEX `VoicePool_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AudioGenerationLog` (
    `id` VARCHAR(36) NOT NULL,
    `devotionalId` VARCHAR(64) NOT NULL,
    `voiceId` VARCHAR(64) NOT NULL,
    `voiceName` VARCHAR(191) NOT NULL,
    `section` VARCHAR(16) NULL,
    `status` VARCHAR(16) NOT NULL,
    `charactersUsed` INTEGER NOT NULL DEFAULT 0,
    `durationSeconds` DOUBLE NULL,
    `errorMessage` TEXT NULL,
    `modelId` VARCHAR(64) NULL,
    `apiKeyLabel` VARCHAR(16) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AudioGenerationLog_createdAt_idx`(`createdAt`),
    INDEX `AudioGenerationLog_devotionalId_idx`(`devotionalId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ScriptureVerse` (
    `id` VARCHAR(36) NOT NULL,
    `devotionalId` VARCHAR(64) NOT NULL,
    `translation` VARCHAR(16) NOT NULL,
    `reference` VARCHAR(191) NOT NULL,
    `verseText` TEXT NOT NULL,

    INDEX `ScriptureVerse_devotionalId_idx`(`devotionalId`),
    INDEX `ScriptureVerse_translation_idx`(`translation`),
    UNIQUE INDEX `ScriptureVerse_devotionalId_translation_key`(`devotionalId`, `translation`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SystemMeta` (
    `key` VARCHAR(191) NOT NULL,
    `value` TEXT NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CronLog` (
    `id` VARCHAR(36) NOT NULL,
    `triggeredAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `status` VARCHAR(16) NOT NULL,
    `postsSynced` INTEGER NOT NULL DEFAULT 0,
    `errorMessage` TEXT NULL,

    INDEX `CronLog_triggeredAt_idx`(`triggeredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PushSubscription` (
    `id` VARCHAR(36) NOT NULL,
    `endpoint` VARCHAR(500) NOT NULL,
    `p256dh` VARCHAR(191) NOT NULL,
    `auth` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `PushSubscription_endpoint_key`(`endpoint`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PushCampaign` (
    `id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(500) NOT NULL,
    `body` TEXT NOT NULL,
    `url` VARCHAR(500) NULL,
    `recipients` INTEGER NOT NULL DEFAULT 0,
    `delivered` INTEGER NOT NULL DEFAULT 0,
    `clicked` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `PushCampaign_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AnalyticsEvent` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `day` VARCHAR(10) NOT NULL,
    `type` VARCHAR(24) NOT NULL,
    `path` VARCHAR(255) NOT NULL,
    `devotionalId` VARCHAR(64) NULL,
    `visitor` VARCHAR(32) NOT NULL,
    `returning` BOOLEAN NOT NULL DEFAULT false,
    `device` VARCHAR(16) NULL,
    `browser` VARCHAR(24) NULL,
    `os` VARCHAR(24) NULL,
    `standalone` BOOLEAN NOT NULL DEFAULT false,
    `country` VARCHAR(2) NULL,
    `referrer` VARCHAR(64) NULL,
    `name` VARCHAR(32) NULL,
    `value` DOUBLE NULL,
    `detail` VARCHAR(500) NULL,

    INDEX `AnalyticsEvent_day_type_idx`(`day`, `type`),
    INDEX `AnalyticsEvent_devotionalId_type_idx`(`devotionalId`, `type`),
    INDEX `AnalyticsEvent_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `DevotionalAudio` ADD CONSTRAINT `DevotionalAudio_devotionalId_fkey` FOREIGN KEY (`devotionalId`) REFERENCES `Devotional`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScriptureVerse` ADD CONSTRAINT `ScriptureVerse_devotionalId_fkey` FOREIGN KEY (`devotionalId`) REFERENCES `Devotional`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
