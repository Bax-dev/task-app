-- Overdue reminder sweep filters on dueDate every minute.
CREATE INDEX IF NOT EXISTS "Task_dueDate_idx" ON "Task"("dueDate");
