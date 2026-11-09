// Plans for the pricing page and enrollments (docs/ROADMAP.md, Phase 1 items 6-7).
// TODO(owner): every price, classes-per-week figure and the refund policy. Until then a price is null
// and the page shows "₹XXX"; nothing here is a real offer yet.

export const CLASS_BANDS = [
  { id: '3-5', name: 'Classes 3–5' },
  { id: '6-8', name: 'Classes 6–8' },
  { id: '9-10', name: 'Classes 9–10' },
  { id: '11-12', name: 'Classes 11–12, JEE & NEET' },
] as const;
export type BandId = (typeof CLASS_BANDS)[number]['id'];

export const DURATIONS = [3, 6, 12] as const;
export type Months = (typeof DURATIONS)[number];

// Per-class price in rupees and classes a week, per band and duration. null = TODO(owner).
export const PRICES: Record<BandId, Record<Months, { perClass: number | null; classesPerWeek: number | null }>> = {
  '3-5': { 3: { perClass: null, classesPerWeek: null }, 6: { perClass: null, classesPerWeek: null }, 12: { perClass: null, classesPerWeek: null } },
  '6-8': { 3: { perClass: null, classesPerWeek: null }, 6: { perClass: null, classesPerWeek: null }, 12: { perClass: null, classesPerWeek: null } },
  '9-10': { 3: { perClass: null, classesPerWeek: null }, 6: { perClass: null, classesPerWeek: null }, 12: { perClass: null, classesPerWeek: null } },
  '11-12': { 3: { perClass: null, classesPerWeek: null }, 6: { perClass: null, classesPerWeek: null }, 12: { perClass: null, classesPerWeek: null } },
};

// What every plan includes: only things AlmaED does today.
export const INCLUDED = [
  'Live 1-on-1 classes with your own mentor',
  'Class reminders and Google Calendar invites',
  'Attendance and progress on the dashboard',
  'A monthly progress report',
  'Doubt chat with the mentor between classes',
  'AI practice classes and games',
];

// TODO(owner): the refund policy text. null shows "will be published here" on the page.
export const REFUND_POLICY: string | null = null;

export type Plan = { id: string; band: BandId; months: Months; perClass: number | null; classesPerWeek: number | null; classes: number | null };

export const PLANS: Plan[] = CLASS_BANDS.flatMap(({ id: band }) =>
  DURATIONS.map((months) => {
    const p = PRICES[band][months];
    // ponytail: 4 weeks a month; use the real calendar if plans start counting exact weeks.
    return { id: `${band}-${months}m`, band, months, ...p, classes: p.classesPerWeek ? p.classesPerWeek * 4 * months : null };
  }),
);

export const planById = (id: string) => PLANS.find((p) => p.id === id);
export const planLabel = (p: Plan) => `${CLASS_BANDS.find((b) => b.id === p.band)!.name} · ${p.months} months`;
export const rupees = (n: number | null) => (n == null ? '₹XXX' : `₹${n.toLocaleString('en-IN')}`);
