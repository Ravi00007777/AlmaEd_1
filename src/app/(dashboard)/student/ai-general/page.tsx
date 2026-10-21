import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/ui/page-header';
import { aiClassesEnabled } from '@/lib/ai-classes/flag';
import { CLASSES } from '@/lib/ai-classes/lesson';

// AI general classes: self-paced classes taught by Almo, who answers doubts on the spot. Separate
// from the AI class at /student/ai-class. Off unless AI_CLASSES_ENABLED=true.
export default function AiGeneralClassesPage() {
  if (!aiClassesEnabled()) notFound();
  return (
    <div>
      <PageHeader title="AI general classes" description="Join a class any time. Almo teaches it on the whiteboard; raise your hand to ask a doubt." />
      <div className="grid gap-4 sm:grid-cols-2">
        {CLASSES.map((c) => (
          <Link key={c.id} href={`/student/ai-general/${c.id}`} className="block min-h-[96px] rounded-2xl border-2 border-slate-200 bg-white p-5 hover:border-blue-400 active:bg-slate-50">
            <p className="text-xl font-semibold text-slate-900">{c.title}</p>
            <p className="mt-1 text-slate-600">
              {c.subtitle} · {c.lesson.topics.length} topics
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
