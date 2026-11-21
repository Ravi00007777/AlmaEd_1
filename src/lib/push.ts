import webpush from 'web-push';
import { prisma } from '@/lib/prisma';

// Push notifications on phones and computers, like Wise's: class reminders and doubt replies, beside
// email and WhatsApp. Free (Web Push). The site's VAPID keys are made once and kept in app_settings
// `push.vapid`, so nothing needs setting up. On iPhone, notifications need the site added to the
// Home Screen first (Safari → Share → Add to Home Screen).
const KEY = 'push.vapid';
type Keys = { publicKey: string; privateKey: string };

export async function vapidKeys(): Promise<Keys> {
  const saved = await prisma.appSetting.findUnique({ where: { key: KEY } });
  if (saved) return JSON.parse(saved.value) as Keys;
  const keys = webpush.generateVAPIDKeys();
  // Two first visits at once: the first save wins and both use it.
  await prisma.appSetting.createMany({ data: [{ key: KEY, value: JSON.stringify(keys) }], skipDuplicates: true });
  return JSON.parse((await prisma.appSetting.findUnique({ where: { key: KEY } }))!.value) as Keys;
}

export type Push = { title: string; body: string; url: string };

/** Sends to every device these users turned notifications on in. Best-effort: never throws. */
export async function sendPush(userIds: string[], push: Push) {
  try {
    const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
    if (!subs.length) return;
    const keys = await vapidKeys();
    const site = process.env.NEXTAUTH_URL || 'https://alma-ed-1.vercel.app';
    webpush.setVapidDetails(site, keys.publicKey, keys.privateKey);
    await Promise.all(
      subs.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(push), { TTL: 3600, timeout: 10000 }).catch(async (err: { statusCode?: number }) => {
          // Gone: the user turned them off or uninstalled; forget the device.
          if (err.statusCode === 404 || err.statusCode === 410) await prisma.pushSubscription.deleteMany({ where: { endpoint: s.endpoint } });
          else console.error('[push] send failed', err.statusCode ?? err);
        }),
      ),
    );
  } catch (err) {
    console.error('[push]', err);
  }
}
