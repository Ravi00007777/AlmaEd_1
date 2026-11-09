import { buttonVariants } from '@/components/ui/button';
import { signInWithLink } from '../actions';

// The emailed link lands here; signing in takes a button press, so link scanners can't use it up.
export default function ParentAuth({ searchParams }: { searchParams: { t?: string } }) {
  return (
    <form action={signInWithLink} className="mx-auto flex max-w-sm flex-col gap-4 py-8">
      <h1 className="text-2xl font-bold tracking-tight">Welcome to AlmaED</h1>
      <input type="hidden" name="t" value={searchParams.t ?? ''} />
      <button type="submit" className={buttonVariants({ size: 'lg' })}>
        Sign in to the parent portal
      </button>
    </form>
  );
}
