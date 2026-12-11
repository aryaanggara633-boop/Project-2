import type { Job } from '@/lib/types';

export const paymentTone = (s: Job['payment_status']): 'red' | 'amber' | 'green' =>
  s === 'Lunas' ? 'green' : s === 'DP' ? 'amber' : 'red';

export const statusTone = (s: Job['job_status']): 'blue' | 'green' | 'slate' =>
  s === 'Terjadwal' ? 'blue' : s === 'Selesai' ? 'green' : 'slate';
