import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy · AlmaEd' };

// Describes what the platform actually stores and why. Keep it in step with the code.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="17 November 2026">
      <p>
        AlmaEd is a one-on-one coaching service. This page explains what information we keep about students, parents
        and teachers, why, and who it is shared with.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email address, phone number, an optional parent phone number and profile picture.</li>
        <li>Class information: batches, class schedule and topics, assignments and notes shared by teachers.</li>
        <li>Doubts: questions and answers exchanged between a student and their teacher, on the website or WhatsApp.</li>
        <li>Payment status (paid or pending), recorded by the AlmaEd team. We do not process card or bank payments.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To schedule classes and send class links, reminders and schedule changes by email, Google Calendar and WhatsApp.</li>
        <li>To pass doubts between a student and their teacher.</li>
        <li>To keep teachers and students from exchanging personal contact details: messages with phone numbers, email addresses or payment details are held back.</li>
      </ul>

      <h2>Google account data</h2>
      <p>
        AlmaEd uses its own Google account for the batch calendars and to send class emails from Gmail. A teacher or
        student can also connect their own Google Calendar: AlmaEd then makes an &ldquo;AlmaED classes&rdquo; calendar in
        it and can manage only that calendar. A teacher who connects also lets AlmaEd see when they are busy or free in
        their main calendar (never the titles or details of their events), so classes are not moved onto those times;
        this is checked when needed and not stored.
      </p>
      <p>
        An AlmaEd admin can connect a Google account from the admin calendar. AlmaEd then also reads the events in its
        main calendar (title, time and Meet link) to show them beside the classes, and, only when the admin picks
        events and presses Import, adds those as classes; the events themselves are never changed. Moving or deleting
        a class in that account&rsquo;s &ldquo;AlmaED classes&rdquo; calendar moves or cancels it in AlmaEd.
      </p>
      <p>
        Anyone can disconnect from their dashboard. The Google access people give from their dashboard is stored
        encrypted, and event details are read when needed and not stored. We do not read anyone&rsquo;s mailbox, and data from Google APIs is used only for
        scheduling classes and class notifications: it is not sold, not used for advertising and not used to train AI
        models. AlmaEd&rsquo;s use and transfer of information received from Google APIs adheres to the{' '}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>,
        including the Limited Use requirements. Students and teachers who sign in with Google share only their name,
        email address and profile picture with us.
      </p>

      <h2>AlmaED Meet notes (Chrome extension)</h2>
      <p>
        Teachers can install the AlmaED Meet notes extension. During an AlmaED class on Google Meet it records the
        teacher&rsquo;s own microphone (not the other people in the call, and not while the teacher is muted) and sends
        it to AlmaED, so a short AI report of the class can be shown to the teacher and AlmaED&rsquo;s admins. The
        recording is sent to Google (Gemini) to write the report and deleted once the report is written; the report is
        kept with the class. It does nothing on other websites or in Meet calls that are not an AlmaED class.
      </p>

      <h2>Who we share it with</h2>
      <p>
        We do not sell personal information. It is shared only with the teacher or students of the same batch as needed
        for classes (never personal phone numbers or emails between teacher and student), and with the services that run
        the platform: Google (Meet, Calendar, Gmail, sign-in), Supabase (database and file storage), Vercel (hosting),
        Resend (email) and WhatsApp (group messages).
      </p>

      <h2>Keeping and removing data</h2>
      <p>
        We keep information while an account is active. To see, correct or delete your information, contact us using the
        details below.
      </p>
    </LegalPage>
  );
}
