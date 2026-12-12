import type { Job } from '@/lib/types';

export function paymentTone(status: Job['payment_status']): 'green' | 'amber' | 'red' {
  if (status === 'Lunas') return 'green';
  if (status === 'DP') return 'amber';
  return 'red';
}

export function statusTone(status: Job['job_status']): 'green' | 'amber' | 'blue' | 'slate' | 'red' {
  switch (status) {
    case 'Selesai':
      return 'green';
    case 'Proses Editing':
      return 'amber';
    case 'Sedang Berlangsung':
    case 'Terjadwal':
      return 'blue';
    case 'Batal':
      return 'red';
    case 'Belum Dimulai':
    default:
      return 'slate';
  }
}
