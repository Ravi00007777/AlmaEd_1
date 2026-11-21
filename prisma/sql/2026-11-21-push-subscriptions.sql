-- Push notifications: one row per browser or phone a user turned them on in (src/lib/push.ts). New table only.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint    TEXT PRIMARY KEY,
  "userId"    TEXT NOT NULL,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON push_subscriptions ("userId");
-- Off the public Supabase API (AlmaED reads it through Prisma, which RLS does not stop).
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
