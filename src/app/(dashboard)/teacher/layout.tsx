import { roleGate } from '@/lib/require-role';

// Teacher pages: role and active account checked here as well as in the middleware.
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (await roleGate('TEACHER')) ?? children;
}
