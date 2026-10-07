import Link from 'next/link';
import { AuthCard } from '@/components/auth-card';
import { buttonVariants } from '@/components/ui/button';

export default function RegisterPage() {
  return (
    <AuthCard
      title="Accounts are added by admin"
      description={
        <>
      AlmaEd doesn&rsquo;t have public sign-up. Ask your school admin to add you as a student, then log in below
      with the email and password (or Google account) they set up for you.
        </>
      }
    >
      <Link href="/login" className={buttonVariants({ className: 'w-full' })}>
        Go to log in
      </Link>
    </AuthCard>
  );
}
