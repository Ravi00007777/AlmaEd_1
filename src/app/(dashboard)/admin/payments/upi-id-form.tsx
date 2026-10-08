'use client';

import { useFormState } from 'react-dom';
import { setUpiId } from './actions';
import { Input, SubmitButton, ErrorText } from '@/components/form';

// The UPI ID parents pay to: shown on their Fees page and in every payment email.
export function UpiIdForm({ upiId }: { upiId: string | null }) {
  const [state, formAction] = useFormState(setUpiId, undefined);
  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Input name="upiId" defaultValue={upiId ?? ''} placeholder="almaed@okicici" aria-label="UPI ID" required className="w-64" />
        <SubmitButton>Save</SubmitButton>
        {state?.saved && <span className="text-sm text-success">Saved</span>}
      </div>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
