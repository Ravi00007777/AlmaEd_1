// What the public pages say about AlmaED, in one place for the owner to fill in. Never invent
// numbers, mentors, testimonials or policies: anything not supplied yet stays a marked placeholder
// (TODO) or is left out. See docs/ROADMAP.md, "TODO for the owner".

export const CONTACT = { phone: '7363088804', email: 'almaed021@gmail.com' };

// The trust strip under the hero. TODO(owner): real values; "XX+" shows until then.
export const TRUST_STATS: { value: string; label: string }[] = [
  { value: 'XX+', label: 'Students taught' },
  { value: 'XX+', label: 'Mentors from IIT, NIT & AIIMS' },
  { value: 'XX+', label: 'Classes held' },
  { value: 'X.X★', label: 'Parent rating' },
];

// Mentor cards: first name, college and subjects ONLY. Never a surname, phone, email or social link:
// mentors and families must not contact each other directly. TODO(owner): add mentors (with consent);
// the section is hidden while the list is empty.
export type Mentor = { firstName: string; college: string; subjects: string[] };
export const MENTORS: Mentor[] = [];

// Real testimonials only, with the family's permission. TODO(owner): add; hidden while empty.
export type Testimonial = { quote: string; name: string; detail: string };
export const TESTIMONIALS: Testimonial[] = [];

export const SUBJECTS = ['Maths', 'Physics', 'Chemistry', 'Biology'];
export const BOARDS = ['CBSE', 'ICSE', 'State board', 'IGCSE', 'IBDP'];

// FAQ (also given to search engines as JSON-LD). Answers state only what AlmaED does today; the
// ones that need an owner decision are marked TODO and say so plainly.
export const FAQ: { q: string; a: string }[] = [
  {
    q: 'Who teaches the classes?',
    a: 'Mentors from IIT, NIT and AIIMS. Each child has their own mentor, who teaches every class 1-on-1.',
  },
  {
    q: 'Which classes and subjects do you teach?',
    a: `Classes 3 to 12 and college: ${SUBJECTS.join(', ')}, for ${BOARDS.join(', ')}, and JEE and NEET preparation.`,
  },
  {
    q: 'How are classes held?',
    a: 'Live and online, on Google Meet, at a time that suits your child. Classes are added to your Google Calendar and you get a reminder before each one.',
  },
  {
    q: 'Is the demo class really free?',
    a: 'Yes. Book a free demo: we understand where your child is today, and you meet a mentor before deciding anything.',
  },
  {
    q: 'How will I know my child is improving?',
    a: 'Attendance and progress are on your dashboard, and you get a progress report every month.',
  },
  // TODO(owner): once prices and the refund policy are set in src/config/pricing.ts, say so here.
  { q: 'What are the fees?', a: 'Fees depend on the class and the plan length (3, 6 or 12 months); see the Pricing page. Book a free demo first and we will suggest the plan that fits your child.' },
];
