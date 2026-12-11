import type { Crew, Job } from '@/lib/types';
import { formatJam } from '@/lib/format';

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function startOfMonthGrid(year: number, month: number): Date {
  const first = new Date(year, month - 1, 1);
  return addDays(first, -first.getDay());
}

export const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const jobsOnDate = (jobs: Job[], iso: string) => jobs.filter((j) => j.job_date === iso);

export function crewDefaults(crew: Crew): { crew_id: string; assigned_role: string; fee: number } {
  return { crew_id: crew.id, assigned_role: crew.role, fee: Number(crew.default_fee) };
}

export const timeLabel = (t: string | null) => (t ? `${formatJam(t)} WIB` : '');
