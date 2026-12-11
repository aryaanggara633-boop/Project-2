import { Badge } from '@/components/ui';
import type { Job } from '@/lib/types';
import { paymentTone, statusTone } from '@/lib/badges';

export function PaymentBadge({ status }: { status: Job['payment_status'] }) {
  return <Badge tone={paymentTone(status)}>{status}</Badge>;
}

export function JobStatusBadge({ status }: { status: Job['job_status'] }) {
  return <Badge tone={statusTone(status)}>{status}</Badge>;
}
