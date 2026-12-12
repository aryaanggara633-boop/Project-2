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
  Bell,
  BellRing,
  CalendarPlus,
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
import { PaymentBadge, JobStatusBadge } from '@/components/JobBadges';

interface Props {
  onGoJobs: () => void;
  onGoFinance: () => void;
  onOpenNewJob: () => void;
}

interface JobWithCrew extends Job {
  crew_names: string[];
}

interface JobReminder {
  id: string;
  job: JobWithCrew;
  type: 'H-3JAM' | 'H-1HARI';
  title: string;
  subtitle: string;
  targetTime: Date;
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

function getJobStartDateTime(j: Job): Date {
  const datePart = j.job_date.slice(0, 10);
  const timePart = j.start_time && j.start_time.trim() ? j.start_time.slice(0, 5) : '08:00';
  return new Date(`${datePart}T${timePart}:00`);
}

function formatCountdown(diffMs: number): string {
  if (diffMs <= 0) return 'Sedang berlangsung';
  const totalMins = Math.round(diffMs / 60000);
  if (totalMins < 60) return `${totalMins} menit lagi`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 24) return mins > 0 ? `${hrs} jam ${mins} mnt lagi` : `${hrs} jam lagi`;
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days} hari ${remHrs} jam lagi` : `${days} hari lagi`;
}

function downloadJobCalendarICS(job: JobWithCrew) {
  const startDt = getJobStartDateTime(job);
  const endDateStr = (job.end_date && job.end_date > job.job_date ? job.end_date : job.job_date).slice(0, 10);
  const endDt = new Date(`${endDateStr}T${job.start_time ? job.start_time.slice(0, 5) : '17:00'}:00`);
  if (endDt <= startDt) {
    endDt.setHours(startDt.getHours() + 3);
  }

  const toICSDate = (d: Date) =>
    `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}00`;

  const crewInfo = job.crew_names.length > 0 ? `Kru: ${job.crew_names.join(', ')}` : 'Kru belum diatur';
  const desc = `Klien: ${job.client_name}${job.client_phone ? ` (${job.client_phone})` : ''}\n${crewInfo}\nStatus: ${job.job_status} (${job.payment_status})`;

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Aya Studio Foto//Jadwal Job//ID',
    'BEGIN:VEVENT',
    `UID:job-${job.id}@ayastudiofoto`,
    `DTSTAMP:${toICSDate(new Date())}`,
    `DTSTART:${toICSDate(startDt)}`,
    `DTEND:${toICSDate(endDt)}`,
    `SUMMARY:[Aya Studio] ${job.project_name} - ${job.client_name}`,
    `LOCATION:${job.location || 'Lokasi belum diisi'}`,
    `DESCRIPTION:${desc}`,
    // Alarm H-1 Hari (24 jam sebelumnya)
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Pengingat H-1 Hari: ${job.project_name} besok!`,
    'END:VALARM',
    // Alarm H-3 Jam
    'BEGIN:VALARM',
    'TRIGGER:-PT3H',
    'ACTION:DISPLAY',
    `DESCRIPTION:Pengingat H-3 Jam: ${job.project_name} dimulai 3 jam lagi!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('
');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Jadwal-${job.project_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function Dashboard({ onGoJobs, onGoFinance, onOpenNewJob }: Props) {
  const { session, signOut } = useAuth();
  const [now, setNow] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [showValues, setShowValues] = useState(true);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<JobWithCrew[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  // Update waktu setiap 1 menit supaya hitung mundur H-3 jam & notifikasi berjalan real-time
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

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
      supabase.from('jobs').select('*').order('job_date').order('start_time'),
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

  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(now.getDate() + 1);
  const tomorrowStr = `${tomorrowDate.getFullYear()}-${pad2(tomorrowDate.getMonth() + 1)}-${pad2(tomorrowDate.getDate())}`;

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

  // Daily (Hari Ini) calculations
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

  // Upcoming jobs: semua job yang belum Selesai & bukan Batal dengan tanggal berakhir >= hari ini
  const upcoming = useMemo(() => {
    return jobs
      .filter((j) => {
        if (j.job_status === 'Selesai' || j.job_status === 'Batal') return false;
        const end = (j.end_date || j.job_date).slice(0, 10);
        return end >= todayStr;
      })
      .sort((a, b) => {
        const da = `${a.job_date.slice(0, 10)}T${a.start_time || '23:59'}`;
        const db = `${b.job_date.slice(0, 10)}T${b.start_time || '23:59'}`;
        return da.localeCompare(db);
      })
      .slice(0, 5);
  }, [jobs, todayStr]);

  // Deteksi otomatis pengingat H-3 Jam & H-1 Hari
  const reminders = useMemo<JobReminder[]>(() => {
    const list: JobReminder[] = [];
    const nowMs = now.getTime();
    const threeHoursMs = 3 * 60 * 60 * 1000;

    for (const j of jobs) {
      if (j.job_status === 'Selesai' || j.job_status === 'Batal') continue;
      const startDateStr = j.job_date.slice(0, 10);
      const startDt = getJobStartDateTime(j);
      const diffMs = startDt.getTime() - nowMs;

      // 1. Cek H-3 Jam (mulai dari 3 jam sebelum acara hingga 30 menit setelah mulai)
      if (startDateStr === todayStr && diffMs <= threeHoursMs && diffMs >= -30 * 60 * 1000) {
        list.push({
          id: `${j.id}-H3JAM`,
          job: j,
          type: 'H-3JAM',
          title: `Pengingat H-3 Jam · ${j.project_name}`,
          subtitle: `${j.start_time ? `Mulai pukul ${formatJam(j.start_time)} WIB` : 'Hari ini'} (${formatCountdown(diffMs)}) · Klien ${j.client_name}`,
          targetTime: startDt,
        });
        continue;
      }

      // 2. Cek H-1 Hari (job yang dijadwalkan besok)
      if (startDateStr === tomorrowStr) {
        list.push({
          id: `${j.id}-H1HARI`,
          job: j,
          type: 'H-1HARI',
          title: `Pengingat H-1 Hari · ${j.project_name}`,
          subtitle: `Besok, ${formatTanggal(j.job_date)}${j.start_time ? ` pukul ${formatJam(j.start_time)} WIB` : ''} · Klien ${j.client_name}`,
          targetTime: startDt,
        });
      }
    }
    return list;
  }, [jobs, now, todayStr, tomorrowStr]);

  // Trigger notifikasi sistem (Browser / PWA) sekali per reminder agar tidak spam
  useEffect(() => {
    if (notifPermission !== 'granted' || reminders.length === 0) return;

    for (const r of reminders) {
      const storageKey = `aya_notified_${r.id}_${todayStr}`;
      if (!localStorage.getItem(storageKey)) {
        try {
          new Notification(r.title, {
            body: r.subtitle,
            tag: r.id,
          });
          localStorage.setItem(storageKey, '1');
        } catch {
          // Abaikan jika browser memblokir konstruktor Notification langsung
        }
      }
    }
  }, [reminders, notifPermission, todayStr]);

  const requestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      alert('Browser ini belum mendukung notifikasi push langsung. Gunakan tombol ikon kalender pada tiap jadwal untuk pasang alarm H-1 Hari & H-3 Jam di HP.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      new Notification('Notifikasi Aya Studio Foto Aktif', {
        body: 'Pengingat otomatis H-1 Hari dan H-3 Jam sebelum job dimulai telah diaktifkan.',
      });
    }
  };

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
          {/* Banner Notifikasi Pengingat H-3 Jam & H-1 Hari */}
          {reminders.length > 0 && (
            <div className="mb-5 space-y-2.5">
              {reminders.map((r) => (
                <div
                  key={r.id}
                  onClick={onGoJobs}
                  className={`cursor-pointer rounded-2xl border p-4 shadow-sm transition flex items-start gap-3 ${
                    r.type === 'H-3JAM'
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-blue-50 border-blue-200 text-blue-950'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      r.type === 'H-3JAM'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-blue-600 text-white'
                    }`}
                  >
                    <BellRing size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          r.type === 'H-3JAM'
                            ? 'bg-amber-200/80 text-amber-900'
                            : 'bg-blue-200/70 text-blue-900'
                        }`}
                      >
                        {r.type === 'H-3JAM' ? 'H-3 Jam' : 'H-1 Hari'}
                      </span>
                      <p className="text-xs sm:text-sm font-bold truncate">{r.job.project_name}</p>
                    </div>
                    <p className="text-xs mt-1 opacity-85">{r.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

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
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">Jadwal Terdekat</h3>
                {notifPermission !== 'granted' && (
                  <button
                    type="button"
                    onClick={() => void requestNotificationPermission()}
                    title="Aktifkan notifikasi pengingat H-1 Hari & H-3 Jam"
                    className="inline-flex items-center gap-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold transition"
                  >
                    <Bell size={11} /> Aktifkan Pengingat
                  </button>
                )}
              </div>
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
                  const isToday = j.job_date.slice(0, 10) <= todayStr && (j.end_date || j.job_date).slice(0, 10) >= todayStr;
                  const isTomorrow = j.job_date.slice(0, 10) === tomorrowStr;
                  const startDt = getJobStartDateTime(j);
                  const diffMs = startDt.getTime() - now.getTime();

                  return (
                    <li
                      key={j.id}
                      onClick={onGoJobs}
                      className="px-5 py-4 hover:bg-blue-50/40 transition cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-blue-600 mb-1">
                            {isToday && (
                              <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-bold">
                                Hari Ini
                              </span>
                            )}
                            {isTomorrow && (
                              <span className="rounded bg-indigo-100 text-indigo-800 px-1.5 py-0.5 text-[10px] font-bold">
                                Besok (H-1)
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={12} /> {formatDashboardDateRange(j)}
                            </span>
                            {days > 1 && (
                              <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                {days} Hari
                              </span>
                            )}
                            {j.start_time && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                · <Clock size={12} /> {formatJam(j.start_time)} WIB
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

                          {/* Info status & hitung mundur pengingat */}
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <JobStatusBadge status={j.job_status} />
                            {isToday && diffMs > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold">
                                <Bell size={10} /> {formatCountdown(diffMs)}
                              </span>
                            )}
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
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadJobCalendarICS(j);
                            }}
                            title="Pasang alarm pengingat H-1 Hari & H-3 Jam ke Kalender HP"
                            className="mt-0.5 inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 px-2 py-1 text-[10px] font-semibold transition"
                          >
                            <CalendarPlus size={12} /> Alarm HP
                          </button>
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
