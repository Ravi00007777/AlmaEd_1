'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { DRIP_DAYS, dripKey, lessonLocks, youtubeId } from '@/lib/course';

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);

async function isAdmin() {
  return (await auth())?.user.role === 'ADMIN';
}

function refresh(id: string) {
  revalidatePath('/admin/courses');
  revalidatePath(`/admin/courses/${id}`);
  revalidatePath('/student/courses');
  revalidatePath('/courses');
}

export async function createCourse(formData: FormData) {
  if (!(await isAdmin())) return;
  const title = text(formData, 'title', 120);
  if (!title) return;
  const c = await prisma.course.create({ data: { title } });
  redirect(`/admin/courses/${c.id}`);
}

export async function updateCourse(formData: FormData) {
  if (!(await isAdmin())) return;
  const id = text(formData, 'id', 40);
  const title = text(formData, 'title', 120);
  const price = Number(text(formData, 'price', 9));
  if (!title) return;
  await prisma.course.update({
    where: { id },
    data: {
      title,
      description: text(formData, 'description', 2000) || null,
      price: Number.isInteger(price) && price > 0 ? price : null,
      bundle: text(formData, 'bundle', 80) || null,
      published: formData.get('published') === 'on',
    },
  });
  refresh(id);
}

export async function deleteCourse(formData: FormData) {
  if (!(await isAdmin())) return;
  await prisma.course.delete({ where: { id: text(formData, 'id', 40) } });
  revalidatePath('/admin/courses');
  redirect('/admin/courses');
}

/** Admin: whether the course's lessons open all at once, or in order (and how many days apart). */
export async function setCourseDrip(formData: FormData) {
  if (!(await isAdmin())) return;
  const id = text(formData, 'id', 40);
  const days = Number(text(formData, 'drip', 2));
  if (text(formData, 'drip', 2) === '' || !DRIP_DAYS.includes(days)) await prisma.appSetting.deleteMany({ where: { key: dripKey(id) } });
  else await prisma.appSetting.upsert({ where: { key: dripKey(id) }, create: { key: dripKey(id), value: String(days) }, update: { value: String(days) } });
  refresh(id);
}

// Not exported: everything exported from a 'use server' file can be called from the browser.
async function courseDrip(courseId: string) {
  const v = (await prisma.appSetting.findUnique({ where: { key: dripKey(courseId) } }))?.value;
  return v == null ? null : Number(v);
}

export async function addLesson(formData: FormData) {
  if (!(await isAdmin())) return;
  const courseId = text(formData, 'courseId', 40);
  const title = text(formData, 'title', 120);
  const videoId = youtubeId(text(formData, 'video', 300));
  if (!title || !videoId) return;
  const last = await prisma.courseLesson.findFirst({ where: { courseId }, orderBy: { position: 'desc' }, select: { position: true } });
  await prisma.courseLesson.create({ data: { courseId, title, videoId, notes: text(formData, 'notes', 2000) || null, position: (last?.position ?? 0) + 1 } });
  refresh(courseId);
}

export async function removeLesson(formData: FormData) {
  if (!(await isAdmin())) return;
  const l = await prisma.courseLesson.delete({ where: { id: text(formData, 'id', 40) } });
  refresh(l.courseId);
}

/** Student: tick a lesson done, or untick it. */
export async function toggleLessonDone(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const lessonId = text(formData, 'lessonId', 40);
  const lesson = await prisma.courseLesson.findFirst({ where: { id: lessonId, course: { published: true } }, select: { courseId: true } });
  if (!lesson) return;
  // A lesson that hasn't opened yet (drip) can't be ticked.
  const lessons = await prisma.courseLesson.findMany({
    where: { courseId: lesson.courseId },
    orderBy: { position: 'asc' },
    select: { id: true, progress: { where: { studentId }, select: { doneAt: true } } },
  });
  const locks = lessonLocks(lessons.map((l) => ({ doneAt: l.progress[0]?.doneAt ?? null })), await courseDrip(lesson.courseId));
  if (locks[lessons.findIndex((l) => l.id === lessonId)]) return;
  const key = { lessonId_studentId: { lessonId, studentId } };
  if (await prisma.courseProgress.findUnique({ where: key })) await prisma.courseProgress.delete({ where: key });
  else await prisma.courseProgress.create({ data: { lessonId, studentId } });
  revalidatePath(`/student/courses/${lesson.courseId}`);
  revalidatePath('/student/courses');
}
