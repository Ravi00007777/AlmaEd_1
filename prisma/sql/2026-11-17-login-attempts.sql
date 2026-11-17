-- Wrong passwords per email, so password guessing is locked out for 15 minutes after 10 (src/lib/login-limit.ts). New table only.
CREATE TABLE IF NOT EXISTS login_attempts (
  id      TEXT PRIMARY KEY,
  email   TEXT NOT NULL,
  "at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS login_attempts_email_at_idx ON login_attempts (email, "at");
