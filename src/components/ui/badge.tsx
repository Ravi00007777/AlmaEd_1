import type { HTMLAttributes } from 'react';
import { cn } from './cn';
import { classEnded } from '@/lib/class-status';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const variantClasses: Record<BadgeVariant, string> = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-surface-muted text-ink-muted',
  info: 'bg-info-soft text-info',
};

type BadgeProps = { variant?: BadgeVariant } & HTMLAttributes<HTMLSpanElement>;

export function Badge({ variant = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}

export function ClassStatusBadge({ status, scheduledAt }: { status: string; scheduledAt: Date }) {
  if (status === 'CANCELLED') return <Badge variant="danger">Cancelled</Badge>;
  if (classEnded({ status, scheduledAt })) return <Badge variant="neutral">Ended</Badge>;
  return <Badge variant="success">Scheduled</Badge>;
}

export function PaymentStatusBadge({ status }: { status: string }) {
  if (status === 'PAID') return <Badge variant="success">Received</Badge>;
  return <Badge variant="warning">Pending</Badge>;
}

export function ResourceTypeBadge({ type }: { type: string }) {
  if (type === 'ASSIGNMENT') return <Badge variant="info">Assignment</Badge>;
  if (type === 'TEST') return <Badge variant="danger">Test</Badge>;
  return <Badge variant="neutral">Note</Badge>;
}
