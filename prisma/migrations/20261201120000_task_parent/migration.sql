-- Idempotent: safe to re-run after a partial failure.
-- Nullable column, no default: metadata-only ALTER. Existing tasks have no parent.
ALTER TABLE "Task" ADD COLUMN IF NOT EXISTS "parentId" UUID;

CREATE INDEX IF NOT EXISTS "Task_parentId_idx" ON "Task"("parentId");

DO $$ BEGIN
  ALTER TABLE "Task" ADD CONSTRAINT "Task_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
