import { PaymentReceipt } from '@/components/payment-receipt';

export default function AdminReceiptPage({ params }: { params: { id: string } }) {
  return <PaymentReceipt id={params.id} />;
}
