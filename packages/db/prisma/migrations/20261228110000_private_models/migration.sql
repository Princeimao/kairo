CREATE TABLE "user_models" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "provider" TEXT NOT NULL,
  "modelId" TEXT NOT NULL,
  "encryptedKey" TEXT NOT NULL,
  "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "user_models_userId_provider_modelId_key" ON "user_models"("userId","provider","modelId");
ALTER TABLE "agent_runs" ADD COLUMN "modelRef" TEXT;
ALTER TABLE "scheduled_runs" ADD COLUMN "modelRef" TEXT;
