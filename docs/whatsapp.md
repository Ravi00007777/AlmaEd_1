# WhatsApp relay

Teachers and parents each message one of the school's two WhatsApp numbers.
AlmaEd passes messages between them, so neither side ever sees the other's
number, and every message is recorded in the batch's doubt thread.

```
teacher phone ──► [teacher number] ─┐                    ┌─ [student number] ◄── parent phone
                                    └► gowa ──webhook──► AlmaEd ──send API──► gowa ─┘
                                                            │
                                                     Supabase Postgres
```

**gowa** ([go-whatsapp-web-multidevice](https://github.com/aldinokemal/go-whatsapp-web-multidevice)
v9.3.1) holds both WhatsApp accounts logged in. It must run on an always-on
machine: Vercel only runs short-lived functions and cannot keep a WhatsApp
session alive.

## Who a message reaches

A student belongs to one teacher per batch; a teacher has many students, and a
parent can have several children. For every incoming message, in order:

1. **`#tag` at the start** — `#diya homework done?` goes to Diya's thread, and
   `#math8 test on Sunday` goes to every student in that batch. The tag is
   removed before the message is passed on.
2. **Swipe-reply** to a message the relay sent — same conversation. If that
   student is no longer with the teacher, it is refused rather than rerouted.
3. **Only one student** — no tag needed.
4. **Otherwise** nothing is sent and the sender is asked "Which student?".

`#list` replies with the sender's tags. Tags are created automatically from
first names and batch names, are unique per teacher and per parent, and can be
renamed by an admin. `#result`, `#list`, `#test`, `#assignment` and `#note` are
reserved.

| Incoming | What happens |
|---|---|
| Text | Numbers, emails and WhatsApp links removed, then passed on and saved to the doubt thread |
| Text that is only contact details | Not passed on; the sender is told |
| Photo | Passed on and saved to the thread |
| Document from a teacher | Passed on, renamed, and saved as a batch Resource (`#test` / `#assignment` set the type) |
| Teacher message with `#result` | Marks the class's test result as delivered |
| Video, audio, sticker, location, contact card | Dropped; the sender is asked to send text or a PDF |
| Unknown number | Ignored and not answered — the relay numbers also get ordinary chats |

A message typed into the dashboard's doubt chat is sent out on WhatsApp too, so
both channels are one conversation.

## Settings (`.env.local`)

| Variable | Meaning |
|---|---|
| `GOWA_BASE_URL` | Where AlmaEd reaches gowa. **Empty turns the whole relay off.** |
| `GOWA_BASIC_AUTH` | `user:pass` protecting gowa's API |
| `GOWA_TEACHER_DEVICE_ID` / `GOWA_STUDENT_DEVICE_ID` | gowa device slots, default `teacher` / `student` |
| `WHATSAPP_WEBHOOK_SECRET` | Signs gowa's webhooks: `openssl rand -hex 32` |
| `WHATSAPP_WEBHOOK_URL` | Where gowa posts, e.g. `https://almaed.vercel.app/api/whatsapp/webhook` |
| `ADMIN_WHATSAPP_JID` | Admin's WhatsApp for follow-up alerts: `91XXXXXXXXXX@s.whatsapp.net` |
| `WHATSAPP_ALLOWED_PHONES` | **Safety switch.** While set, WhatsApp only reaches these numbers |
| `WHATSAPP_SLA_HOURS`, `WHATSAPP_REMINDER_GAP_HOURS`, `WHATSAPP_TEST_HOUR_IST` | Chasing overdue notes and test results |

## Running gowa locally

```bash
npm run gowa      # downloads the binary on first run, then starts it
```

Pair each number once (the sessions survive restarts, in `gowa/storages`):

```bash
AUTH=$(grep ^GOWA_BASIC_AUTH= .env.local | cut -d= -f2- | tr -d '"')

curl -u "$AUTH" -X POST localhost:3002/devices -H 'Content-Type: application/json' -d '{"device_id":"teacher"}'
curl -u "$AUTH" -X POST localhost:3002/devices -H 'Content-Type: application/json' -d '{"device_id":"student"}'

curl -u "$AUTH" localhost:3002/devices/teacher/login   # open qr_link, scan from the teacher-facing phone
curl -u "$AUTH" localhost:3002/devices/student/login   # scan from the parent-facing phone
curl -u "$AUTH" localhost:3002/devices                 # both should say "logged_in"
```

For a locally running AlmaEd, gowa reaches it directly. For a deployed AlmaEd,
set `WHATSAPP_WEBHOOK_URL` to the public URL — gowa must be able to reach it.

## Running gowa in production

gowa needs a small always-on server with HTTPS — a 1 GB VPS is enough.
`scripts/setup-gowa-server.sh` does the whole setup on a fresh Debian/Ubuntu
machine: it installs gowa as a service, puts Caddy in front for automatic
HTTPS, generates the shared secrets and prints the settings to paste into
AlmaEd.

1. Create the server, and point a domain (e.g. `wa.example.com`) at its IP
   address. **Do the DNS first**, or the certificate cannot be issued.
2. On the server, as root:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/Ravi00007777/AlmaEd_1/main/scripts/setup-gowa-server.sh
   DOMAIN=wa.example.com bash setup-gowa-server.sh
   ```

3. Follow the three steps it prints: copy the settings into `.env.local` and
   Vercel, set `WHATSAPP_WEBHOOK_URL` to the deployed AlmaEd, and pair the two
   phones by scanning their QR codes.

Re-running the script updates and restarts gowa without touching the paired
sessions. Back up `/opt/gowa/storages`: losing it means pairing both phones
again. `docker-compose.yml` runs the same version under Docker if you would
rather use containers, but then TLS is yours to arrange.

Logs: `journalctl -u gowa -f`.

## Testing without WhatsApp

`test/whatsapp-relay.e2e.test.ts` runs a message through the real relay code
against a throwaway database and a stubbed gowa, so routing, redaction and the
doubt thread can be checked without pairing a phone:

```bash
createdb relaytest
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script | psql relaytest
TEST_DATABASE_URL=postgresql://localhost:5432/relaytest npm test
```

It truncates every table it uses, so never point it at the real database.
Without `TEST_DATABASE_URL` it is skipped and only the pure-logic tests run.

## Before going live

- Fill in a WhatsApp number for every teacher and student (admin lists, or each
  person's own dashboard). Without one, that person gets nothing.
- Keep `WHATSAPP_ALLOWED_PHONES` set to your own test numbers at first.
- Use SIMs you can afford to lose: gowa is an unofficial client, and WhatsApp
  can ban a number that uses one.

## Limits

- Redaction reads text only. A number written inside a photo or PDF, or spelled
  out in words, still gets through.
- A teacher can type the wrong tag; the relay cannot know the message was meant
  for someone else.
