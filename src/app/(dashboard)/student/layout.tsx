import { roleGate } from '@/lib/require-role';

// Student pages: role and active account checked here as well as in the middleware.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  return (await roleGate('STUDENT')) ?? children;
}
