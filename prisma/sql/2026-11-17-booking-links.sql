-- Booking links (like Wise's Consultations): admin makes public booking pages (/book?link=<slug>)
-- with their own title, length and host teachers; each request made through one records the link
-- and the host it was given to (round-robin). New tables only; demo_requests is unchanged.
CREATE TABLE IF NOT EXISTS booking_links (
  id           TEXT PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  description  TEXT,
  minutes      INTEGER NOT NULL DEFAULT 30,
  "teacherIds" TEXT[] NOT NULL DEFAULT '{}',
  active       BOOLEAN NOT NULL DEFAULT true,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS booking_link_requests (
  "requestId" TEXT PRIMARY KEY,
  "linkId"    TEXT NOT NULL,
  "teacherId" TEXT
);
