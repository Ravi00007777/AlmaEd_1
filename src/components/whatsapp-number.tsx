'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Input, SubmitButton, ErrorText } from '@/components/form';
import { Card, CardContent } from '@/components/ui/card';
import { saveMyPhone, saveUserPhone } from '@/lib/whatsapp/phone-actions';

// A form's own state doesn't refresh the page it sits on (see HANDOFF.md),
// so a saved number would keep showing the old value until a manual reload.
function useRefreshOnSave(state: { error?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);
}

/** A teacher's or student's own WhatsApp number, on their dashboard. */
export function MyWhatsAppNumber({ phone, linked, hint }: { phone: string | null; linked: boolean; hint: string }) {
  const [state, action] = useFormState(saveMyPhone, { error: undefined as string | undefined });
  useRefreshOnSave(state);

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">WhatsApp number</h2>
          <p className="text-sm text-slate-500">{hint}</p>
        </div>
        <form action={action} className="flex flex-wrap items-center gap-2">
          <Input name="phone" type="tel" defaultValue={phone ?? ''} placeholder="+91 98765 43210" className="w-56" />
          <SubmitButton>Save</SubmitButton>
          <span className={`text-sm ${linked ? 'text-emerald-600' : 'text-slate-500'}`}>
            {linked ? 'WhatsApp messages are on for this number.' : 'Not set up for WhatsApp yet.'}
          </span>
        </form>
        <ErrorText>{state?.error}</ErrorText>
      </CardContent>
    </Card>
  );
}

/** One row's number in the admin's teachers/students list. */
export function AdminPhoneCell({ userId, phone, linked }: { userId: string; phone: string | null; linked: boolean }) {
  const [state, action] = useFormState(saveUserPhone, { error: undefined as string | undefined });
  useRefreshOnSave(state);

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <Input
        name="phone"
        type="tel"
        defaultValue={phone ?? ''}
        placeholder="+91 98765 43210"
        className="h-9 w-44"
        aria-label="WhatsApp number"
      />
      <button type="submit" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        Save
      </button>
      <span title={linked ? 'WhatsApp enabled' : 'No WhatsApp'} aria-hidden>
        {linked ? '🟢' : '⚪️'}
      </span>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
