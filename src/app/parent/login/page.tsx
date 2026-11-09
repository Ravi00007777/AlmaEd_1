import { SignInForm } from './form';

export default function ParentLogin({ searchParams }: { searchParams: { expired?: string } }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Parent sign in</h1>
      <p className="text-sm text-ink-muted">Enter the email AlmaED has for you. We&rsquo;ll email you a sign-in link: no password needed.</p>
      {searchParams.expired && <p className="rounded-lg border border-warning-line bg-warning-soft p-3 text-sm">That link has expired or was already used. Ask for a new one below.</p>}
      <SignInForm />
    </div>
  );
}
