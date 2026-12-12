import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, List, ChevronLeft, ChevronRight, Plus, MapPin, Clock, Users, Trash2 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatRupiah, formatTanggal, formatJam, monthYearLabel, pad2 } from '@/lib/format';
import { startOfMonthGrid, addDays, toISODate } from '@/lib/calendar';
import type { Job } from '@/lib/types';
import { ConfigWarning, EmptyState, Spinner, useToast } from '@/components/ui';
import { PaymentBadge, JobStatusBadge } from '@/components/JobBadges';
import JobFormModal from '@/components/JobFormModal';
import JobDetail from '@/components/JobDetail';

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function getJobDateRangeLabel(job: Job) {
  const end = job.end_date && job.end_date > job.job_date ? job.end_date : null;
  if (!end) return formatTanggal(job.job_date);
  return `${formatTanggal(job.job_date)} – ${formatTanggal(end)}`;
}

function getJobDurationDays(job: Job) {
  if (!job.end_date || job.end_date <= job.job_date) return 1;
  const start = new Date(job.job_date + 'T00:00:00');
  const end = new Date(job.end_date + 'T00:00:00');
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export default function JobsPage() {
  const toast = useToast();
  const now = new Date();
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [crewCounts, setCrewCounts] = useState<Record<string, number>>({});
  const [formOpen, setFormOpen] = useState(false);
  const [formDate, setFormDate] = useState<string | undefined>();
  const [detailJob, setDetailJob] = useState<Job | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [jobsRes, crewRes] = await Promise.all([
      supabase.from('jobs').select('*').order('job_date', { ascending: false }).order('start_time'),
      supabase.from('job_crew').select('job_id'),
    ]);
    if (jobsRes.error) toast.error('Gagal memuat data job: ' + jobsRes.error.message);
    setJobs((jobsRes.data ?? []) as Job[]);
    const counts: Record<string, number> = {};
    for (const jc of (crewRes.data ?? []) as { job_id: string }[]) {
      counts[jc.job_id] = (counts[jc.job_id] ?? 0) + 1;
    }
    setCrewCounts(counts);
    setLoading(false);
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDeleteJob = async (e: React.MouseEvent, job: Job) => {
    e.stopPropagation();
    const confirmed = window.confirm(
      `Yakin ingin menghapus job "${job.project_name}" (${job.client_name})?\nSemua data kru, pemasukan, dan pengeluaran terkait job ini juga akan dihapus.`
    );
    if (!confirmed) return;

    setDeletingId(job.id);
    await Promise.all([
      supabase.from('job_crew').delete().eq('job_id', job.id),
      supabase.from('incomes').delete().eq('job_id', job.id),
      supabase.from('expenses').delete().eq('job_id', job.id),
    ]);

    const { error } = await supabase.from('jobs').delete().eq('id', job.id);
    setDeletingId(null);

    if (error) {
      toast.error('Gagal menghapus job: ' + error.message);
      return;
    }

    toast.success('Job beserta data keuangan terkait berhasil dihapus.');
    if (detailJob?.id === job.id) setDetailJob(null);
    void load();
  };

  const monthPrefix = `${year}-${pad2(month)}`;
  const monthJobs = useMemo(
    () =>
      jobs.filter((j) => {
        const end = j.end_date || j.job_date;
        return j.job_date.startsWith(monthPrefix) || end.startsWith(monthPrefix) || (j.job_date <= `${monthPrefix}-01` && end >= `${monthPrefix}-28`);
      }),
    [jobs, monthPrefix]
  );

  const listJobs = view === 'calendar' ? monthJobs : jobs;

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); } else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); } else setMonth(month + 1);
  };

  const openNewJob = (date?: string) => {
    setFormDate(date);
    setFormOpen(true);
  };

  const gridStart = startOfMonthGrid(year, month);
  const gridDays = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const todayIso = toISODate(now);

  return (
    <div>
      <ConfigWarning />

      <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="flex gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
          <button
            onClick={() => setView('list')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              view === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <List size={15} /> Daftar
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              view === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays size={15} /> Kalender
          </button>
        </div>
        <button
          onClick={() => openNewJob()}
          className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm px-4 py-2.5 transition shadow-sm"
        >
          <Plus size={17} /> Tambah Job Baru
        </button>
      </div>

      {view === 'calendar' && (
        <div className="mt-4 flex items-center justify-between bg-white rounded-xl border border-slate-200 px-3 py-2.5">
          <button onClick={prevMonth} className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition" aria-label="Bulan sebelumnya">
            <ChevronLeft size={19} />
          </button>
          <p className="font-semibold text-slate-900">{monthYearLabel(month, year)}</p>
          <button onClick={nextMonth} className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 transition" aria-label="Bulan berikutnya">
            <ChevronRight size={19} />
          </button>
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : view === 'calendar' ? (
        <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-100">
            {HARI.map((h) => (
              <div key={h} className="py-2 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {gridDays.map((d) => {
              const iso = toISODate(d);
              const inMonth = d.getMonth() === month - 1;
              const dayJobs = monthJobs.filter((j) => {
                const end = j.end_date || j.job_date;
                return iso >= j.job_date && iso <= end;
              });
              return (
                <button
                  key={iso}
                  onClick={() => openNewJob(iso)}
                  onDoubleClick={() => dayJobs.length > 0 && setDetailJob(dayJobs[0])}
                  className={`min-h-[76px] sm:min-h-[96px] border-b border-r border-slate-100 p-1.5 text-left align-top transition hover:bg-amber-50/60 ${
                    inMonth ? 'bg-white' : 'bg-slate-50/60'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${
                      iso === todayIso ? 'bg-amber-400 text-slate-950 font-bold' : inMonth ? 'text-slate-700' : 'text-slate-400'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {dayJobs.slice(0, 2).map((j) => {
                      const days = getJobDurationDays(j);
                      return (
                        <span
                          key={j.id}
                          className={`block truncate rounded-md px-1.5 py-0.5 text-[10px] sm:text-[11px] font-medium ${
                            j.job_status === 'Batal'
                              ? 'bg-slate-200 text-slate-500 line-through'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {iso === j.job_date && formatJam(j.start_time) ? `${formatJam(j.start_time)} ` : ''}
                          {j.project_name}
                          {days > 1 ? ` (${days}H)` : ''}
                        </span>
                      );
                    })}
                    {dayJobs.length > 2 && (
                      <span className="block text-[10px] text-slate-400 px-1">+{dayJobs.length - 2} lainnya</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="px-4 py-2.5 text-xs text-slate-400">Klik tanggal kosong untuk menambah job baru. Klik dua kali job di kalender untuk membuka detail.</p>
        </div>
      ) : listJobs.length === 0 ? (
        <div className="mt-4 bg-white rounded-2xl border border-slate-200">
          <EmptyState icon={<CalendarDays size={26} />} message="Belum ada job tercatat. Klik 'Tambah Job Baru' untuk memulai." />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {listJobs.map((j) => {
            const days = getJobDurationDays(j);
            return (
              <div
                key={j.id}
                onClick={() => setDetailJob(j)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setDetailJob(j);
                }}
                className="cursor-pointer text-left bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-amber-300 transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-amber-600 uppercase tracking-wide">{j.category || 'Job'}</p>
                      {days > 1 && (
                        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                          {days} Hari
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-slate-900 mt-0.5 truncate">{j.project_name}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-slate-900">{getJobDateRangeLabel(j)}</p>
                    {j.start_time && (
                      <p className="text-xs text-slate-500 flex items-center justify-end gap-1 mt-0.5">
                        <Clock size={11} /> Mulai {formatJam(j.start_time)} WIB
                      </p>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-600 mt-2 flex items-center gap-1">
                  <Users size={13} /> {j.client_name}
                  {j.location && <span className="flex items-center gap-1 text-slate-500">· <MapPin size={12} /> {j.location}</span>}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <JobStatusBadge status={j.job_status} />
                  <PaymentBadge status={j.payment_status} />
                  <span className="ml-auto text-sm font-bold text-slate-900">{formatRupiah(j.project_value)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-xs text-slate-400">
                    {(crewCounts[j.id] ?? 0)} kru ditugaskan
                  </p>
                  <button
                    type="button"
                    onClick={(e) => void handleDeleteJob(e, j)}
                    disabled={deletingId === j.id}
                    title="Hapus job"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition"
                  >
                    <Trash2 size={14} />
                    {deletingId === j.id ? 'Menghapus...' : 'Hapus'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <JobFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
        defaultDate={formDate}
      />
      <JobDetail
        job={detailJob}
        onClose={() => setDetailJob(null)}
        onChanged={() => void load()}
      />
      {toast.node}
    </div>
  );
}
