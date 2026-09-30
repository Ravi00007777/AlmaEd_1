import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Terms of Service · AlmaEd' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="30 September 2026">
      <p>By using the AlmaEd website, students, parents and teachers agree to these terms.</p>

      <h2>Accounts</h2>
      <p>
        Accounts are created by the AlmaEd team. A student&rsquo;s account may be used by the student and their parent. Keep
        your password private; you are responsible for activity on your account.
      </p>

      <h2>Classes</h2>
      <p>
        Classes are held online on Google Meet at the times shown on your dashboard. The AlmaEd team may reschedule or
        cancel a class; you will be told by email, calendar invite or WhatsApp.
      </p>

      <h2>Conduct</h2>
      <ul>
        <li>Teachers and students communicate only through AlmaEd, not by sharing personal phone numbers or emails.</li>
        <li>Fees and payments are arranged with the AlmaEd team, never with a teacher.</li>
        <li>Be respectful in classes and doubt chats. We may suspend an account that breaks these rules.</li>
      </ul>

      <h2>Content</h2>
      <p>Class notes, assignments and tests are for the enrolled student&rsquo;s personal study only.</p>

      <h2>Changes</h2>
      <p>We may update these terms; the date above shows the latest version.</p>
    </LegalPage>
  );
}
