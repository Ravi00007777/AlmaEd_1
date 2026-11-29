'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// On a wide screen the page's name and main buttons sit in the top bar (#page-title, #page-action in
// DashboardShell), like the reference app, so the page itself starts with its content; the
// description stays as one small line. On a phone, and before the page has loaded, all of it shows
// above the page as before.
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const [slots, setSlots] = useState<{ title: HTMLElement; action: HTMLElement } | null>(null);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const pick = () => {
      const t = document.getElementById('page-title');
      const a = document.getElementById('page-action');
      setSlots(wide.matches && t && a ? { title: t, action: a } : null);
    };
    pick();
    wide.addEventListener('change', pick);
    return () => wide.removeEventListener('change', pick);
  }, []);

  if (slots) {
    return (
      <>
        {createPortal(<h1 className="truncate text-base font-semibold text-ink">{title}</h1>, slots.title)}
        {action && createPortal(action, slots.action)}
        {description && <p className="mb-5 text-sm text-ink-subtle">{description}</p>}
      </>
    );
  }
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-ink-subtle">{description}</p>}
      </div>
      {action}
    </div>
  );
}
