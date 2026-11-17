import { roleGate } from '@/lib/require-role';

// Admin pages: role and active account checked here as well as in the middleware.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  return (await roleGate('ADMIN')) ?? children;
}
