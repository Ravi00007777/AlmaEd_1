// Admin's details printed on every fee receipt: address, GSTIN and a footer note. Kept in AppSetting.
import { prisma } from '@/lib/prisma';

const KEYS = { address: 'receipt.address', gstin: 'receipt.gstin', footer: 'receipt.footer' } as const;
export type ReceiptDetails = Record<keyof typeof KEYS, string>;

export async function getReceiptDetails(): Promise<ReceiptDetails> {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const v = (k: string) => rows.find((r) => r.key === k)?.value ?? '';
  return { address: v(KEYS.address), gstin: v(KEYS.gstin), footer: v(KEYS.footer) };
}

export async function saveReceiptDetails(d: ReceiptDetails) {
  await prisma.$transaction(
    (Object.keys(KEYS) as (keyof typeof KEYS)[]).map((k) =>
      d[k] ? prisma.appSetting.upsert({ where: { key: KEYS[k] }, create: { key: KEYS[k], value: d[k] }, update: { value: d[k] } }) : prisma.appSetting.deleteMany({ where: { key: KEYS[k] } }),
    ),
  );
}
