import Link from 'next/link';
import { AuthCard } from '@/components/auth-card';
import { TrialForm } from './form';

// The free 7-day trial of the AI classes: anyone can sign up here; the account sees only the AI
// classes (games, the live doubt class, the story video) until the trial ends. Other accounts are
// created by admin.
export default function RegisterPage() {
  return (
    <AuthCard
      title="Try AI classes free for 7 days"
      description="Learn fractions with Almo: games, a story video and an AI teacher who answers every doubt. No payment needed."
    >
      <TrialForm />
      <p className="text-center text-sm text-ink-subtle">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-primary-600 hover:text-primary-700">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
