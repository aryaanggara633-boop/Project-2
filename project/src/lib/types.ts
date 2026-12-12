export interface Crew {
  id: string;
  name: string;
  role: string;
  phone: string;
  default_fee: number;
  is_active: boolean;
}

export interface Job {
  id: string;
  job_date: string;
  end_date?: string | null;
  start_time: string | null;
  client_name: string;
  client_phone: string;
  project_name: string;
  category: string;
  location: string;
  project_value: number;
  payment_status: 'Belum Bayar' | 'DP' | 'Lunas';
  job_status: 'Belum Dimulai' | 'Terjadwal' | 'Sedang Berlangsung' | 'Proses Editing' | 'Selesai' | 'Batal';
  notes: string;
}

export interface JobCrew {
  id: string;
  job_id: string;
  crew_id: string;
  assigned_role: string;
  fee: number;
  crew?: Crew;
}

export interface Income {
  id: string;
  job_id: string | null;
  income_date: string;
  description: string;
  amount: number;
  payment_method: string;
  jobs?: { id: string; project_name: string } | null;
}

export interface Expense {
  id: string;
  job_id: string | null;
  expense_date: string;
  category: 'Sewa Alat' | 'Transportasi' | 'Makan' | 'Fee Kru' | 'Operasional Studio' | 'Lain-lain';
  description: string;
  amount: number;
  jobs?: { id: string; project_name: string } | null;
}

export const PAYMENT_STATUSES: Job['payment_status'][] = ['Belum Bayar', 'DP', 'Lunas'];
export const JOB_STATUSES: Job['job_status'][] = [
  'Belum Dimulai',
  'Sedang Berlangsung',
  'Proses Editing',
  'Selesai',
  'Batal',
];
export const EXPENSE_CATEGORIES: Expense['category'][] = [
  'Sewa Alat', 'Transportasi', 'Makan', 'Fee Kru', 'Operasional Studio', 'Lain-lain',
];
export const PAYMENT_METHODS = ['Transfer Bank', 'Tunai', 'QRIS', 'E-Wallet'];
