// ponytail: every class is taken as 60 minutes long; read the length from the sheet if that changes.
export const CLASS_MINUTES = 60;

/** A class is over once admin marks it ended, or an hour after it starts. */
export const classEnded = (cls: { status: string; scheduledAt: Date }, now = new Date()) =>
  cls.status === 'COMPLETED' ||
  (cls.status === 'SCHEDULED' && new Date(cls.scheduledAt).getTime() + CLASS_MINUTES * 60e3 <= now.getTime());
