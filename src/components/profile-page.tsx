import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ProfilePictureForm } from '@/components/profile-picture-form';
import { AltEmailsEditor } from '@/components/alt-emails-editor';
import { SubmitButton } from '@/components/form';
import { setExtraReminders } from '@/lib/profile-actions';

// Shared by /teacher/profile and /student/profile.
export async function ProfilePage({ children }: { children?: React.ReactNode }) {
  const session = await auth();
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session!.user.id },
    select: { id: true, name: true, email: true, image: true, altEmails: true, emailOptout: { select: { userId: true } } },
  });

  return (
    <div className="max-w-xl">
      <PageHeader title="Profile" description={`${user.name} · ${user.email}`} />
      <div className="flex flex-col gap-6">
        {children}
        <Card>
          <CardHeader>
            <CardTitle>Profile picture</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfilePictureForm name={user.name} image={user.image} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Email addresses</CardTitle>
            <CardDescription>
              You log in with your main email. Extra emails also get every notification (class reminders and new
              assignments).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AltEmailsEditor userId={user.id} mainEmail={user.email} altEmails={user.altEmails} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Extra class reminders</CardTitle>
            <CardDescription>
              Emails a day, an hour and 10 minutes before each class. {user.emailOptout ? 'They’re off.' : 'They’re on.'} The reminder 30 minutes before still comes either way.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={setExtraReminders}>
              <input type="hidden" name="on" value={user.emailOptout ? 'yes' : 'no'} />
              <SubmitButton>{user.emailOptout ? 'Turn them on' : 'Turn them off'}</SubmitButton>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
