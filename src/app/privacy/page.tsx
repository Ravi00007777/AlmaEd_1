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
        this is checked when needed and not stored. Anyone can disconnect from their dashboard. We do not read anyone&rsquo;s
        mailbox, and data from Google APIs is used only for scheduling classes and class notifications. Students and
        teachers who sign in with Google share only their name, email address and profile picture with us.
      </p>

      <h2>AlmaED Meet notes (Chrome extension)</h2>
      <p>
        Teachers can install the AlmaED Meet notes extension. During an AlmaED class on Google Meet it reads Meet&rsquo;s
        live captions in the teacher&rsquo;s browser and sends the words to AlmaED, so a short AI summary of the class can
        be shown to the teacher. Speakers are saved only as &ldquo;Teacher&rdquo; or &ldquo;Student&rdquo;, never by name,
        and phone numbers and email addresses are removed. It does nothing on other websites or in Meet calls that are not
        an AlmaED class. The captions are sent to Google (Gemini) to write the summary, and kept with the class.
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
