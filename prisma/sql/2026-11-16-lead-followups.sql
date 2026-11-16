-- Admin → Leads: what admin did about each demo request or free-trial sign-up. New table only.
-- id is "demo:<DemoRequest id>" or "trial:<User id>".
CREATE TABLE IF NOT EXISTS lead_followups (
  id           TEXT PRIMARY KEY,
  status       TEXT NOT NULL DEFAULT 'NEW',
  "followUpOn" TEXT,
  note         TEXT,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
