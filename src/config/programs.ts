// The program pages (/programs/<slug>), sitemap entries and booking pre-fills, all from this list.
// Copy states only what AlmaED offers (docs/ROADMAP.md, Phase 1 item 2); no results or numbers.

export type Program = {
  slug: string;
  kind: 'class' | 'program';
  name: string;
  // <title> and meta description: unique per page.
  title: string;
  description: string;
  intro: string;
  subjects: string[];
  boards: string[];
  focus: string[];
  // Pre-fills the booking flow (/book?grade=…&goal=…).
  book: { grade?: string; goal?: string };
};

const ALL = ['Maths', 'Physics', 'Chemistry', 'Biology'];
const BOARDS = ['CBSE', 'ICSE', 'State board', 'IGCSE', 'IBDP'];

export const PROGRAMS: Program[] = [
  {
    slug: 'class-3-5',
    kind: 'class',
    name: 'Classes 3–5',
    title: 'Online Maths tutoring for Classes 3–5',
    description: 'Live 1-on-1 Maths classes for Classes 3 to 5 with a mentor from IIT, NIT or AIIMS. CBSE, ICSE, State, IGCSE and IBDP. Book a free demo.',
    intro: 'Strong foundations in numbers, fractions and problem solving, at your child’s own pace, with one mentor who knows them.',
    subjects: ['Maths'],
    boards: BOARDS,
    focus: ['Number sense and mental maths', 'Fractions, the AlmaED way: games and our AI fractions class', 'Word problems and reasoning', 'School homework and tests'],
    book: { grade: '3-5', goal: 'School' },
  },
  {
    slug: 'class-6-8',
    kind: 'class',
    name: 'Classes 6–8',
    title: 'Online Maths & Science tutoring for Classes 6–8',
    description: 'Live 1-on-1 Maths and Science classes for Classes 6 to 8 with mentors from IIT, NIT and AIIMS, for every major board. Book a free demo.',
    intro: 'The years where concepts start to stack up. Your child builds a clear understanding before moving on, with practice checked every week.',
    subjects: ALL,
    boards: BOARDS,
    focus: ['Concepts before formulas', 'Weekly practice and tests', 'Olympiad-style reasoning for those who want more', 'School exams'],
    book: { grade: '6-8', goal: 'School' },
  },
  {
    slug: 'class-9-10',
    kind: 'class',
    name: 'Classes 9–10',
    title: 'Online tutoring for Classes 9–10: Maths & Science board prep',
    description: 'Live 1-on-1 Maths, Physics, Chemistry and Biology for Classes 9 and 10: board exam preparation with IIT, NIT and AIIMS mentors. Book a free demo.',
    intro: 'Board exam preparation with a mentor who plans the year with your child: chapter by chapter, with weekly tests to show where they stand.',
    subjects: ALL,
    boards: BOARDS,
    focus: ['Board syllabus, chapter by chapter', 'Weekly tests and past papers', 'Foundation for JEE and NEET', 'Exam strategy and time management'],
    book: { grade: '9-10', goal: 'Boards' },
  },
  {
    slug: 'class-11-12',
    kind: 'class',
    name: 'Classes 11–12',
    title: 'Online tutoring for Classes 11–12: Physics, Chemistry, Maths, Biology',
    description: 'Live 1-on-1 PCMB tutoring for Classes 11 and 12, for boards, JEE and NEET, with mentors from IIT, NIT and AIIMS. Book a free demo.',
    intro: 'Boards and entrance exams in the same plan, taught 1-on-1 by mentors who have been through them.',
    subjects: ALL,
    boards: BOARDS,
    focus: ['Board exams and entrance exams together', 'Doubt solving between classes', 'Weekly tests', 'Mentoring on strategy and motivation'],
    book: { grade: '11-12', goal: 'Boards' },
  },
  {
    slug: 'jee',
    kind: 'program',
    name: 'JEE',
    title: 'JEE Main & Advanced 1-on-1 online coaching',
    description: 'Live 1-on-1 JEE Physics, Chemistry and Maths coaching by mentors from IIT and NIT. Weekly tests and a plan for your child. Book a free demo.',
    intro: 'JEE preparation with a mentor from IIT or NIT who teaches your child 1-on-1 and plans each week with them.',
    subjects: ['Physics', 'Chemistry', 'Maths'],
    boards: [],
    focus: ['Concepts to problem solving, at your child’s pace', 'Weekly tests', 'Doubt solving between classes', 'Strategy, revision and time management'],
    book: { grade: '11-12', goal: 'JEE' },
  },
  {
    slug: 'neet',
    kind: 'program',
    name: 'NEET',
    title: 'NEET 1-on-1 online coaching: Biology, Physics, Chemistry',
    description: 'Live 1-on-1 NEET coaching with mentors from AIIMS and other top colleges: Biology, Physics and Chemistry with weekly tests. Book a free demo.',
    intro: 'NEET preparation with a mentor who has been through it: Biology, Physics and Chemistry, 1-on-1.',
    subjects: ['Biology', 'Physics', 'Chemistry'],
    boards: [],
    focus: ['NCERT-first Biology', 'Physics and Chemistry problem practice', 'Weekly tests', 'Revision planning'],
    book: { grade: '11-12', goal: 'NEET' },
  },
  {
    slug: 'igcse',
    kind: 'program',
    name: 'IGCSE',
    title: 'IGCSE Maths & Science online tutoring',
    description: 'Live 1-on-1 IGCSE Maths, Physics, Chemistry and Biology tutoring with mentors from IIT, NIT and AIIMS. Book a free demo.',
    intro: 'IGCSE Maths and Sciences taught 1-on-1, following your child’s syllabus and school calendar.',
    subjects: ALL,
    boards: ['IGCSE'],
    focus: ['Your child’s syllabus and school calendar', 'Past-paper practice', 'Weekly tests', 'Exam technique'],
    book: { goal: 'IGCSE' },
  },
  {
    slug: 'ibdp',
    kind: 'program',
    name: 'IBDP',
    title: 'IBDP Maths & Science online tutoring',
    description: 'Live 1-on-1 IB Diploma Maths, Physics, Chemistry and Biology tutoring with mentors from IIT, NIT and AIIMS. Book a free demo.',
    intro: 'IB Diploma Maths and Sciences, 1-on-1, alongside your child’s school work.',
    subjects: ALL,
    boards: ['IBDP'],
    focus: ['Concept understanding for SL and HL', 'Past-paper practice', 'Weekly tests', 'Planning around school deadlines'],
    book: { goal: 'IBDP' },
  },
  {
    slug: 'boards',
    kind: 'program',
    name: 'Board exams',
    title: 'CBSE, ICSE & State board exam tutoring online',
    description: 'Live 1-on-1 board exam preparation in Maths, Physics, Chemistry and Biology for CBSE, ICSE and State boards. Book a free demo.',
    intro: 'Board exam preparation, 1-on-1: the syllabus chapter by chapter, with weekly tests that show exactly where your child stands.',
    subjects: ALL,
    boards: ['CBSE', 'ICSE', 'State board'],
    focus: ['Syllabus, chapter by chapter', 'Past papers and sample papers', 'Weekly tests', 'Exam strategy'],
    book: { goal: 'Boards' },
  },
  {
    slug: 'college',
    kind: 'program',
    name: 'College',
    title: 'College Maths, Physics, Chemistry & Biology tutoring online',
    description: 'Live 1-on-1 tutoring for college Maths, Physics, Chemistry and Biology with mentors from IIT, NIT and AIIMS. Book a free demo.',
    intro: 'Help with college courses, 1-on-1, from mentors who studied them.',
    subjects: ALL,
    boards: [],
    focus: ['Your course, your syllabus', 'Problem sets and exam preparation', 'Concept clarity'],
    book: { grade: 'college', goal: 'College' },
  },
];

export const programBySlug = (slug: string) => PROGRAMS.find((p) => p.slug === slug);
export const bookHref = (p: Program) => `/book?${new URLSearchParams({ ...p.book, from: p.slug })}`;
