// One-off, run BEFORE prisma/sql/2026-10-06-personal-calendar.sql. Connections made with the old
// scope (calendar.events) wrote classes into people's primary calendars with plaintext tokens.
// This deletes those events with each person's own token, revokes it, and forgets the connection,
// so nobody is left with class events that never update again. They connect again afterwards.
//
//   npx tsx scripts/cleanup-old-calendar-connections.ts          # dry run: shows what it would do
//   npx tsx scripts/cleanup-old-calendar-connections.ts --apply  # does it
//
// Needs DATABASE_URL and the Google client (GOOGLE_CALENDAR_CLIENT_ID/SECRET or GOOGLE_CLIENT_ID/SECRET).
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const apply = process.argv.includes('--apply');
const CLIENT_ID = process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';

const form = (params: Record<string, string>) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(params),
});

async function main() {
  if (!CLIENT_ID || !CLIENT_SECRET) throw new Error('Google client id/secret not set');
  // Raw SQL: the generated client already expects the columns the migration adds.
  const connections = await prisma.$queryRaw<{ userId: string; email: string; refreshToken: string }[]>`
    SELECT "userId", email, "refreshToken" FROM "GoogleConnection"`;
  console.log(`${connections.length} old connection(s)${apply ? '' : ' (dry run, pass --apply)'}`);

  for (const c of connections) {
    const events = await prisma.$queryRaw<{ id: string; eventId: string }[]>`
      SELECT id, "eventId" FROM "CalendarEvent" WHERE "userId" = ${c.userId}`;
    console.log(`- ${c.email || c.userId}: ${events.length} event(s)`);
    if (!apply) continue;

    const res = await fetch('https://oauth2.googleapis.com/token', form({
      client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: c.refreshToken, grant_type: 'refresh_token',
    }));
    const access: string | undefined = res.ok ? (await res.json()).access_token : undefined;
    // No access: they already revoked it, so there is nothing left to clean up with.
    if (!access) console.log('  access already revoked; events stay');

    let failed = 0;
    for (const e of access ? events : []) {
      const del = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(e.eventId)}?sendUpdates=none`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${access}` } },
      );
      // 404/410: they deleted it themselves already.
      if (del.ok || del.status === 404 || del.status === 410) await prisma.$executeRaw`DELETE FROM "CalendarEvent" WHERE id = ${e.id}`;
      else { failed++; console.log(`  could not delete ${e.eventId}: HTTP ${del.status}`); }
    }
    // Keep the connection if anything failed, so a rerun can try again.
    if (failed) continue;
    await fetch('https://oauth2.googleapis.com/revoke', form({ token: c.refreshToken }));
    await prisma.$executeRaw`DELETE FROM "CalendarEvent" WHERE "userId" = ${c.userId}`;
    await prisma.$executeRaw`DELETE FROM "GoogleConnection" WHERE "userId" = ${c.userId}`;
    console.log('  cleaned up');
  }
}

main().finally(() => prisma.$disconnect());
