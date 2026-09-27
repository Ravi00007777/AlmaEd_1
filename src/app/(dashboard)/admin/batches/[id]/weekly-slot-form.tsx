'use client';

import { useEffect } from 'react';
import { useFormState } from 'react-dom';
import { useRouter } from 'next/navigation';
import { addWeeklySlot } from '../actions';
import { Input, Select, SubmitButton, ErrorText } from '@/components/form';
import { WEEKDAYS } from '@/lib/weekly-occurrences';

export function WeeklySlotForm({ batchId }: { batchId: string }) {
  const [state, formAction] = useFormState(addWeeklySlot, undefined);
  const router = useRouter();

  useEffect(() => {
    if (state && !state.error) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="batchId" value={batchId} />
      <span className="self-center text-sm text-ink-muted">Every</span>
      <Select name="weekday" defaultValue="1" aria-label="Day of the week">
        {WEEKDAYS.map((day, i) => (
          <option key={day} value={i}>
            {day}
          </option>
        ))}
      </Select>
      <span className="self-center text-sm text-ink-muted">at</span>
      <Input name="time" type="time" required defaultValue="17:00" aria-label="Time (IST)" />
      <span className="self-center text-sm text-ink-muted">IST</span>
      <SubmitButton>Add weekly class</SubmitButton>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}
