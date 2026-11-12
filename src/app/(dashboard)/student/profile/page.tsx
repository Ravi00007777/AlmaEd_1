import { auth } from '@/lib/auth';
import { ProfilePage } from '@/components/profile-page';
import { StudentDetailsCard } from '@/components/student-details-card';

export default async function StudentProfilePage() {
  const session = await auth();
  return (
    <ProfilePage>
      <StudentDetailsCard studentId={session!.user.id} />
    </ProfilePage>
  );
}
