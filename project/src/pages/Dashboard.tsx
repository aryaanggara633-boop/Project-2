import { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Calendar,
  Briefcase,
  Plus,
  Eye,
  EyeOff,
  LogOut,
  ChevronRight,
  Camera,
  CheckCircle2,
  Share2,
  MapPin,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import {
  formatRupiah,
  formatTanggal,
  formatJam,
  pad2,
  BULAN_LIST,
} from '@/lib/format';
import type { Job, Income, Expense } from '@/lib/types';
import { ConfigWarning, Spinner } from '@/components/ui';
import { PaymentBadge } from '@/components/JobBadges';

interface Props {
  onGoJobs: () => void;
  onGoFinance: () => void;
  onOpenNewJob: () => void;
}

interface JobWithCrew extends Job {
  crew_names: string[];
}

function formatDashboardDateRange(j: Job) {
  if (!j.end_date || j.end_date <= j.job_date) return formatTanggal(j.job_date);
  return `${formatTanggal(j.job_date)} – ${formatTanggal(j.end_date)}`;
}

function getDurationDays(j: Job) {
  if (!j.end_date || j.end_date <= j.job_date) return 1;
  const start = new Date(j.job_date + 'T00:00:00');
  const end = new Date(j.end_date + 'T00:00:00');
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export default function Dashboard({ onGoJobs, onGoFinance, onOpenNewJob }: Props) {
  const { session, signOut } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [showValues, setShowValues] = useState(true);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<JobWithCrew[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y - 1, y, y + 1];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = async () => {
    setLoading(true);
    const [jobsRes, crewRes, incomesRes, expensesRes] = await Promise.all([
      supabase.from('jobs').select('*').order('job_date'),
      supabase.from('job_crew').select('job_id, crew(name)'),
      supabase.from('incomes').select('*'),
      supabase.from('expenses').select('*'),
    ]);

    if (jobsRes.data) {
      const crewByJob = new Map<string, string[]>();
      for (const jc of (crewRes.data ?? []) as unknown as {
        job_id: string;
        crew: { name: string } | { name: string }[] | null;
      }[]) {
        if (!jc.crew) continue;
        const list = crewByJob.get(jc.job_id) ?? [];
        if (Array.isArray(jc.crew)) {
          for (const c of jc.crew) if (c?.name) list.push(c.name);
        } else if (jc.crew.name) {
          list.push(jc.crew.name);
        }
        crewByJob.set(jc.job_id, list);
      }
      setJobs(
        (jobsRes.data as Job[]).map((j) => ({
          ...j,
          crew_names: crewByJob.get(j.id) ?? [],
        }))
      );
    }
    if (incomesRes.data) setIncomes(incomesRes.data as Income[]);
    if (expensesRes.data) setExpenses(expensesRes.data as Expense[]);
    setLoading(false);
  };

  const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;

  const inMonth = (d: string) => {
    const date = d.slice(0, 10);
    return date.startsWith(`${year}-${pad2(month)}`);
  };

  const jobInMonth = (j: Job) => {
    const start = j.job_date.slice(0, 10);
    const end = (j.end_date || j.job_date).slice(0, 10);
    return inMonth(start) || inMonth(end);
  };

  // Monthly calculations
  const monthlyIncome = incomes
    .filter((i) => inMonth(i.income_date))
    .reduce((s, i) => s + Number(i.amount), 0);
  const monthlyExpense = expenses
    .filter((e) => inMonth(e.expense_date))
    .reduce((s, e) => s + Number(e.amount), 0);
  const monthlyNetProfit = monthlyIncome - monthlyExpense;
  const completedJobsMonth = jobs.filter(
    (j) => jobInMonth(j) && j.job_status === 'Selesai'
  ).length;
  const activeJobsMonth = jobs.filter(
    (j) => jobInMonth(j) && j.job_status !== 'Batal'
  ).length;

  // Daily (Hari Ini) calculations — mendukung job multi-hari (job_date <= hari ini <= end_date)
  const todayIncome = incomes
    .filter((i) => i.income_date.slice(0, 10) === todayStr)
    .reduce((s, i) => s + Number(i.amount), 0);
  const todayExpense = expenses
    .filter((e) => e.expense_date.slice(0, 10) === todayStr)
    .reduce((s, e) => s + Number(e.amount), 0);
  const todayNetProfit = todayIncome - todayExpense;
  const todayJobsCount = jobs.filter((j) => {
    if (j.job_status === 'Batal') return false;
    const start = j.job_date.slice(0, 10);
    const end = (j.end_date || j.job_date).slice(0, 10);
    return todayStr >= start && todayStr <= end;
  }).length;

  // Upcoming jobs (termasuk job multi-hari yang masih berlangsung hari ini)
  const upcoming = jobs
    .filter((j) => {
      const end = (j.end_date || j.job_date).slice(0, 10);
      return j.job_status === 'Terjadwal' && end >= todayStr;
    })
    .slice(0, 5);

  const mask = (val: number) => (showValues ? formatRupiah(val) : 'Rp ••••••');

  const getGreeting = () => {
    const h = now.getHours();
    if (h < 11) return 'Selamat pagi,';
    if (h < 15) return 'Selamat siang,';
    if (h < 18) return 'Selamat sore,';
    return 'Selamat malam,';
  };

  const todayDisplay = now.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleShareSummary = () => {
    const text = `Rekap Aya Studio Foto (${BULAN_LIST[month - 1]} ${year}):\n• Pemasukan: ${formatRupiah(monthlyIncome)}\n• Pengeluaran: ${formatRupiah(monthlyExpense)}\n• Laba Bersih: ${formatRupiah(monthlyNetProfit)}\n• Hari Ini (${todayDisplay}): Income ${formatRupiah(todayIncome)}, Biaya ${formatRupiah(todayExpense)}`;
    if (navigator.share) {
      void navigator.share({ title: 'Rekap Aya Studio Foto', text });
    } else {
      void navigator.clipboard?.writeText(text);
      alert('Ringkasan keuangan berhasil disalin ke clipboard!');
    }
  };

  const emailName = session?.user?.email?.split('@')[0] || 'Aya Studio';

  return (
    <div className="max-w-xl mx-auto lg:max-w-none">
      <ConfigWarning />

      {/* Top Header Greeting (Mobile & Desktop) */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center text-lg shadow-md shadow-blue-600/20">
            A
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">{getGreeting()}</p>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight capitalize">
              Aya Studio Foto
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Month / Year Pill Selector */}
          <div className="flex items-center bg-white border border-slate-200 rounded-full px-2.5 py-1 shadow-sm">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer pr-1"
            >
              {BULAN_LIST.map((b, i) => (
                <option key={b} value={i + 1}>
                  {b.slice(0, 3)}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => void signOut()}
            title={`Keluar (${emailName})`}
            className="lg:hidden w-10 h-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-600 shadow-sm hover:text-red-600 transition"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : (
        <>
          {/* Main Blue Hero Card (Laba Bersih Bulanan) */}
          <div className="bg-gradient-to-br from-blue-600 via-blue-600 to-blue-700 rounded-[28px] p-6 text-white shadow-xl shadow-blue-600/20 relative overflow-hidden mb-5">
            <div className="absolute -top-10 -right-10 w-44 h-44 bg-white/10 rounded-full pointer-events-none" />
            <div className="absolute bottom-6 right-16 w-20 h-20 bg-blue-400/20 rounded-full pointer-events-none" />

            <div className="flex items-center justify-between mb-1.5 relative z-10">
              <span className="text-sm font-medium text-blue-100">
                Laba bersih {BULAN_LIST[month - 1]}
              </span>
              <button
                onClick={() => setShowValues(!showValues)}
                aria-label="Sembunyikan atau tampilkan nominal"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition"
              >
                {showValues ? <Eye size={17} /> : <EyeOff size={17} />}
              </button>
            </div>

            <div className="mb-3 relative z-10">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {mask(monthlyNetProfit)}
              </h2>
            </div>

            <div className="mb-5 relative z-10">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-white/15 rounded-full text-xs font-semibold text-white">
                <CheckCircle2 size={13} className="text-blue-200" />
                {activeJobsMonth > 0
                  ? `${completedJobsMonth} Selesai dari ${activeJobsMonth} Job`
                  : 'Belum ada job bulan ini'}
              </span>
            </div>

            <div className="border-t border-white/15 pt-4 grid grid-cols-2 gap-4 relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-blue-100 shrink-0">
                  <ArrowDownLeft size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-blue-200 font-medium">Pemasukan bulanan</p>
                  <p className="text-sm sm:text-base font-bold truncate">{mask(monthlyIncome)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center text-blue-100 shrink-0">
                  <ArrowUpRight size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-blue-200 font-medium">Total biaya</p>
                  <p className="text-sm sm:text-base font-bold truncate">{mask(monthlyExpense)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Action Pills Row */}
          <div className="flex items-center gap-2.5 mb-6">
            <button
              onClick={onOpenNewJob}
              className="flex-1 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold py-3.5 px-4 rounded-full flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition text-xs sm:text-sm"
            >
              <Plus size={18} strokeWidth={2.5} />
              <span>Job Baru</span>
            </button>

            <button
              onClick={onGoFinance}
              className="flex-1 bg-blue-50 hover:bg-blue-100 active:scale-[0.99] text-blue-700 font-bold py-3.5 px-4 rounded-full flex items-center justify-center gap-2 border border-blue-200/70 transition text-xs sm:text-sm"
            >
              <Camera size={17} />
              <span>Sewa & Biaya</span>
            </button>

            <button
              onClick={handleShareSummary}
              title="Bagikan Ringkasan"
              className="w-12 h-12 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-full flex items-center justify-center text-slate-700 shadow-sm shrink-0 transition"
            >
              <Share2 size={18} />
            </button>
          </div>

          {/* Hari Ini Section Header */}
          <div className="flex items-center justify-between mb-3.5">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900">Hari ini</h3>
            <span className="text-xs font-medium text-slate-500">{todayDisplay}</span>
          </div>

          {/* 2x2 Pastel Cards Grid (Daily Summary) */}
          <div className="grid grid-cols-2 gap-3.5 mb-7">
            <div className="bg-[#eef3ff] border border-blue-100/80 rounded-3xl p-4 sm:p-5">
              <div className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-blue-600 mb-3">
                <DollarSign size={18} />
              </div>
              <p className="text-xs font-medium text-slate-600 mb-1">Pemasukan hari ini</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {mask(todayIncome)}
              </p>
            </div>

            <div className="bg-[#fdf0f3] border border-rose-100/80 rounded-3xl p-4 sm:p-5">
              <div className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-rose-500 mb-3">
                <TrendingDown size={18} />
              </div>
              <p className="text-xs font-medium text-slate-600 mb-1">Pengeluaran hari ini</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {mask(todayExpense)}
              </p>
            </div>

            <div className="bg-[#fff6eb] border border-amber-100/80 rounded-3xl p-4 sm:p-5">
              <div className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-amber-600 mb-3">
                <TrendingUp size={18} />
              </div>
              <p className="text-xs font-medium text-slate-600 mb-1">Laba hari ini</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {mask(todayNetProfit)}
              </p>
            </div>

            <div className="bg-[#edf9f2] border border-emerald-100/80 rounded-3xl p-4 sm:p-5">
              <div className="w-9 h-9 rounded-xl bg-white shadow-xs flex items-center justify-center text-emerald-600 mb-3">
                <Briefcase size={18} />
              </div>
              <p className="text-xs font-medium text-slate-600 mb-1">Job hari ini</p>
              <p className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {todayJobsCount} job
              </p>
            </div>
          </div>

          {/* Upcoming Jobs List */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">Jadwal Terdekat</h3>
              <button
                onClick={onGoJobs}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-0.5"
              >
                Lihat Semua <ChevronRight size={15} />
              </button>
            </div>

            {upcoming.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-xs text-slate-400">Belum ada jadwal job terdekat.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((j) => {
                  const days = getDurationDays(j);
                  return (
                    <li
                      key={j.id}
                      onClick={onGoJobs}
                      className="px-5 py-4 hover:bg-blue-50/40 transition cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-600 mb-1">
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={12} /> {formatDashboardDateRange(j)}
                            </span>
                            {days > 1 && (
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                {days} Hari
                              </span>
                            )}
                            {j.start_time && (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                · <Clock size={12} /> {formatJam(j.start_time)}
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-slate-900 text-sm truncate">
                            {j.project_name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 truncate">
                            {j.client_name}
                            {j.location && (
                              <span className="inline-flex items-center gap-1 ml-1">
                                · <MapPin size={11} /> {j.location}
                              </span>
                            )}
                          </p>

                          {/* Crew badges */}
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {j.crew_names.length > 0 ? (
                              j.crew_names.map((name) => (
                                <span
                                  key={name}
                                  className="inline-flex items-center rounded-full bg-blue-50 text-blue-700 border border-blue-100 px-2.5 py-0.5 text-[11px] font-semibold"
                                >
                                  {name}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                Kru belum diatur
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                          <p className="text-xs sm:text-sm font-extrabold text-slate-900">
                            {mask(j.project_value)}
                          </p>
                          <PaymentBadge status={j.payment_status} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
