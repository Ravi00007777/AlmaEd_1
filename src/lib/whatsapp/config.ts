// WhatsApp relay settings. Every value is optional: with GOWA_BASE_URL unset
// the relay is simply off and the rest of the app behaves exactly as before.
export const wa = {
  baseUrl: (process.env.GOWA_BASE_URL || '').replace(/\/$/, ''),
  basicAuth: process.env.GOWA_BASIC_AUTH || '',
  teacherDevice: process.env.GOWA_TEACHER_DEVICE_ID || 'teacher',
  studentDevice: process.env.GOWA_STUDENT_DEVICE_ID || 'student',
  webhookSecret: process.env.WHATSAPP_WEBHOOK_SECRET || '',
  adminJid: process.env.ADMIN_WHATSAPP_JID || '',
  countryCode: process.env.DEFAULT_COUNTRY_CODE || '91',
  // Comma-separated phone numbers. While non-empty, the relay only talks to
  // these numbers — the safety switch for the first days in production.
  allowedPhones: (process.env.WHATSAPP_ALLOWED_PHONES || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean),
};

export const waEnabled = () => Boolean(wa.baseUrl && wa.webhookSecret);
