-- CreateIndex: speeds up the "My Roasts" list (a user's roasts, newest first)
CREATE INDEX "Roast_userId_createdAt_idx" ON "Roast"("userId", "createdAt");
