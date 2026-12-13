import { cookies } from 'next/headers';

// Two admin dashboards on the same pages: the main one (Google Meet classes) and the Zoom one. A
// batch belongs to one (Batch.workspace); Switch Dashboard (DashboardShell) flips the admin's cookie,
// and every admin page then shows only that dashboard's batches and their classes. Teachers' and
// students' pages are unaffected: they show their own batches, whichever dashboard they are in.
export const WORKSPACES = {
  main: { label: 'Main dashboard', platform: 'google_meet' },
  zoom: { label: 'Zoom dashboard', platform: 'zoom' },
} as const;
export type Workspace = keyof typeof WORKSPACES;
export const WORKSPACE_COOKIE = 'adminWorkspace';

/** The admin dashboard being looked at: 'main' unless Switch Dashboard picked Zoom. */
export function adminWorkspace(): Workspace {
  return cookies().get(WORKSPACE_COOKIE)?.value === 'zoom' ? 'zoom' : 'main';
}

/** A live (not removed) batch of the admin dashboard being looked at: a Prisma Batch filter. */
export const liveBatch = () => ({ archivedAt: null, workspace: adminWorkspace() });
