import { auth } from '@/lib/auth';
import { PaymentReceipt } from '@/components/payment-receipt';

export default async function StudentReceiptPage({ params }: { params: { id: string } }) {
  const session = await auth();
  return <PaymentReceipt id={params.id} studentId={session!.user.id} />;
}
