import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { ProfilePictureForm } from '@/components/profile-picture-form';

// Shared by /teacher/profile and /student/profile.
export async function ProfilePage() {
  const session = await auth();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session!.user.id },
    select: { name: true, email: true, image: true },
  });

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>
          {user.name} · {user.email}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ProfilePictureForm name={user.name} image={user.image} />
      </CardContent>
    </Card>
  );
}
