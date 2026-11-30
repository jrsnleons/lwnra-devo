-- CreateTable
CREATE TABLE "Devotional" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "createdTime" DATETIME NOT NULL,
    "permalinkUrl" TEXT NOT NULL,
    "scripture" TEXT NOT NULL,
    "verses" JSONB NOT NULL,
    "reflectionQuestions" JSONB NOT NULL,
    "content" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "prayer" TEXT NOT NULL,
    "publishAt" DATETIME,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "audioStatus" TEXT,
    "audioVoiceId" TEXT,
    "scriptOverrides" JSONB
);

-- CreateTable
CREATE TABLE "DevotionalAudio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "devotionalId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "sectionIndex" INTEGER NOT NULL,
    "scriptText" TEXT NOT NULL,
    "audioUrl" TEXT NOT NULL,
    "audioDuration" REAL NOT NULL,
    "voiceId" TEXT NOT NULL,
    "modelId" TEXT NOT NULL,
    "sentences" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "errorMessage" TEXT,
    "generatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DevotionalAudio_devotionalId_fkey" FOREIGN KEY ("devotionalId") REFERENCES "Devotional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VoicePool" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "voiceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gender" TEXT,
    "style" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "outroAudioUrl" TEXT,
    "outroDuration" REAL,
    "outroSentences" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AudioGenerationLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "devotionalId" TEXT NOT NULL,
    "voiceId" TEXT NOT NULL,
    "voiceName" TEXT NOT NULL,
    "section" TEXT,
    "status" TEXT NOT NULL,
    "charactersUsed" INTEGER NOT NULL DEFAULT 0,
    "durationSeconds" REAL,
    "errorMessage" TEXT,
    "modelId" TEXT,
    "apiKeyLabel" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ScriptureVerse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "devotionalId" TEXT NOT NULL,
    "translation" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "verseText" TEXT NOT NULL,
    CONSTRAINT "ScriptureVerse_devotionalId_fkey" FOREIGN KEY ("devotionalId") REFERENCES "Devotional" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SystemMeta" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "CronLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "triggeredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL,
    "postsSynced" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PushCampaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "url" TEXT,
    "recipients" INTEGER NOT NULL DEFAULT 0,
    "delivered" INTEGER NOT NULL DEFAULT 0,
    "clicked" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "Devotional_createdTime_idx" ON "Devotional"("createdTime");

-- CreateIndex
CREATE INDEX "Devotional_publishAt_idx" ON "Devotional"("publishAt");

-- CreateIndex
CREATE INDEX "DevotionalAudio_devotionalId_idx" ON "DevotionalAudio"("devotionalId");

-- CreateIndex
CREATE INDEX "DevotionalAudio_status_idx" ON "DevotionalAudio"("status");

-- CreateIndex
CREATE UNIQUE INDEX "DevotionalAudio_devotionalId_section_key" ON "DevotionalAudio"("devotionalId", "section");

-- CreateIndex
CREATE UNIQUE INDEX "VoicePool_voiceId_key" ON "VoicePool"("voiceId");

-- CreateIndex
CREATE INDEX "VoicePool_isActive_idx" ON "VoicePool"("isActive");

-- CreateIndex
CREATE INDEX "AudioGenerationLog_createdAt_idx" ON "AudioGenerationLog"("createdAt");

-- CreateIndex
CREATE INDEX "AudioGenerationLog_devotionalId_idx" ON "AudioGenerationLog"("devotionalId");

-- CreateIndex
CREATE INDEX "ScriptureVerse_devotionalId_idx" ON "ScriptureVerse"("devotionalId");

-- CreateIndex
CREATE INDEX "ScriptureVerse_translation_idx" ON "ScriptureVerse"("translation");

-- CreateIndex
CREATE UNIQUE INDEX "ScriptureVerse_devotionalId_translation_key" ON "ScriptureVerse"("devotionalId", "translation");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushCampaign_createdAt_idx" ON "PushCampaign"("createdAt");
