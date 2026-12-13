import { PLATFORMS, platformOf } from '@/lib/platform';
// The student WhatsApp group's description, built from the batch's three links. The WhatsApp
// relay (almaed repo, src/groups.js) writes the same text into each group, so keep the two in
// step; this copy shows admin a preview on the batch page.
export function groupDescription(links: {
  meetLink: string | null;
  scheduleSheetLink: string | null;
  driveLink: string | null;
}): string {
  const parts: string[] = [];
  if (links.meetLink) parts.push(`Join classes using this ${PLATFORMS[platformOf({ meetLink: links.meetLink })].name} link: ${links.meetLink}`);
  if (links.scheduleSheetLink) parts.push(`Class&AssignmentSchedule- \n${links.scheduleSheetLink}`);
  if (links.driveLink) parts.push(`Assignment and notes docs:\n${links.driveLink}`);
  return parts.join('\n\n');
}
