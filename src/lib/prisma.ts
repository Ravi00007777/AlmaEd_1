import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// On Vercel the Supabase integration injects the main (us-east-1) database's
// pooled URL, which the WhatsApp relay also uses; locally DATABASE_URL applies.
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ datasourceUrl: process.env.SUPABASE_AlmaEd_POSTGRES_PRISMA_URL || process.env.DATABASE_URL });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
