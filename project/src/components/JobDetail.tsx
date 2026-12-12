import { useEffect, useState } from 'react';
import { Plus, Trash2, UserPlus, Wallet, ArrowDownCircle, X, Pencil, Check } from 'lucide-react';
import { Modal, Field, TextInput, Select, useToast } from '@/components/ui';
import { formatRupiah, formatTanggal, formatJam } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Crew, Income, Expense, JobCrew, Job } from '@/lib/types';
import { EXPENSE_CATEGORIES, JOB_STATUSES, PAYMENT_STATUSES } from '@/lib/types';
import { JobStatusBadge, PaymentBadge } from '@/components/JobBadges';

interface Props {
  job: Job | null;
  onClose: () => void;
  onChanged: () => void;
}

function getScheduleInfo(job: Job) {
  const hasMultiDay = job.end_date && job.end_date > job.job_date;
  if (!hasMultiDay) {
    return `${formatTanggal(job.job_date)}${job.start_time ? ` (${formatJam(job.start_time)} WIB)` : ''}`;
  }
  const start = new Date(job.job_date + 'T00:00:00');
  const end = new Date(job.end_date + 'T00:00:00');
  const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return `${formatTanggal(job.job_date)} – ${formatTanggal(job.end_date!)} (${days} Hari)${
    job.start_time ? ` · Mulai ${formatJam(job.start_time)} WIB` : ''
  }`;
}

export default function JobDetail({ job, onClose, onChanged }: Props) {
  const toast = useToast();
  const [jobStatus, setJobStatus] = useState<Job['job_status']>('Belum Dimulai');
  const [paymentStatus, setPaymentStatus] = useState<Job['payment_status']>('Belum Bayar');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    if (job) {
      setJobStatus(job.job_status);
      setPaymentStatus(job.payment_status);
    }
  }, [job]);

  const handleUpdateJobStatus = async (newStatus: Job['job_status']) => {
    if (!job || newStatus === jobStatus) return;
    const prev = jobStatus;
    setJobStatus(newStatus);
    setUpdatingStatus(true);
    const { error } = await supabase
      .from('jobs')
      .update({ job_status: newStatus })
      .eq('id', job.id);
    setUpdatingStatus(false);
    if (error) {
      setJobStatus(prev);
      toast.error('Gagal mengubah status proyek: ' + error.message);
      return;
    }
    toast.success(`Status proyek diubah ke "${newStatus}".`);
    onChanged();
  };

  const handleUpdatePaymentStatus = async (newStatus: Job['payment_status']) => {
    if (!job || newStatus === paymentStatus) return;
    const prev = paymentStatus;
    setPaymentStatus(newStatus);
    setUpdatingStatus(true);

    const { error } = await supabase
      .from('jobs')
      .update({ payment_status: newStatus })
      .eq('id', job.id);

    if (error) {
      setPaymentStatus(prev);
      setUpdatingStatus(false);
      toast.error('Gagal mengubah status pembayaran: ' + error.message);
      return;
    }

    if (newStatus === 'Lunas' && Number(job.project_value) > 0) {
      const { data: existingIncomes } = await supabase
        .from('incomes')
        .select('amount')
        .eq('job_id', job.id);

      const alreadyPaid = (existingIncomes ?? []).reduce(
        (sum, row) => sum + Number((row as { amount: number }).amount),
        0
      );
      const remaining = Number(job.project_value) - alreadyPaid;

      if (remaining > 0) {
        const today = new Date().toISOString().slice(0, 10);
        await supabase.from('incomes').insert({
          job_id: job.id,
          income_date: today,
          description: `Pelunasan - ${job.project_name} (${job.client_name})`,
          amount: remaining,
          payment_method: 'Transfer Bank',
        });
      }
    }

    setUpdatingStatus(false);
    toast.success(`Status pembayaran diubah ke "${newStatus}".`);
    onChanged();
  };

  return (
    <Modal open={job !== null} onClose={onClose} title={job ? job.project_name : 'Detail Job'} wide>
      {job && (
        <>
          <div className="mb-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
              <span className="text-slate-600">Jadwal: <strong className="text-slate-900">{getScheduleInfo(job)}</strong></span>
              <span className="text-slate-600">Klien: <strong className="text-slate-900">{job.client_name}</strong></span>
              {job.client_phone && <span className="text-slate-600">HP: <strong className="text-slate-900">{job.client_phone}</strong></span>}
              <span className="text-slate-600">Nilai Proyek: <strong className="text-slate-900">{formatRupiah(job.project_value)}</strong></span>
            </div>

            <div className="pt-3 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-500">Status Proyek</span>
                  <JobStatusBadge status={jobStatus} />
                </div>
                <Select
                  value={jobStatus}
                  disabled={updatingStatus}
                  onChange={(e) => void handleUpdateJobStatus(e.target.value as Job['job_status'])}
                >
                  {jobStatus === 'Terjadwal' && <option value="Terjadwal">Terjadwal</option>}
                  {JOB_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-slate-500">Status Pembayaran</span>
                  <PaymentBadge status={paymentStatus} />
                </div>
                <Select
                  value={paymentStatus}
                  disabled={updatingStatus}
                  onChange={(e) => void handleUpdatePaymentStatus(e.target.value as Job['payment_status'])}
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
          <JobDetailBody job={job} onChanged={onChanged} />
        </>
      )}
      <div className="flex justify-end pt-4">
        <button
          onClick={onClose}
          className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-5 py-2.5 transition"
        >
          Tutup
        </button>
      </div>
      {toast.node}
    </Modal>
  );
}

function JobDetailBody({ job, onChanged }: { job: Job; onChanged: () => void }) {
  const toast = useToast();
  const jobId = job.id;
  const [tab, setTab] = useState<'crew' | 'finance'>('crew');
  const [crew, setCrew] = useState<Crew[]>([]);
  const [assignments, setAssignments] = useState<JobCrew[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [selCrew, setSelCrew] = useState('');
  const [selRole, setSelRole] = useState('');
  const [selFee, setSelFee] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editFee, setEditFee] = useState('');

  const [incForm, setIncForm] = useState({ income_date: '', description: '', amount: '', payment_method: 'Transfer Bank' });
  const [expForm, setExpForm] = useState({ expense_date: '', category: 'Sewa Alat' as Expense['category'], description: '', amount: '' });

  const load = async () => {
    const [crewRes, assignRes, incRes, expRes] = await Promise.all([
      supabase.from('crew').select('*').eq('is_active', true).order('name'),
      supabase.from('job_crew').select('*, crew(*)').eq('job_id', jobId),
      supabase.from('incomes').select('*').eq('job_id', jobId).order('income_date'),
      supabase.from('expenses').select('*').eq('job_id', jobId).order('expense_date'),
    ]);

    if (assignRes.error) {
      toast.error('Gagal memuat daftar kru: ' + assignRes.error.message);
    }

    const crewList = (crewRes.data ?? []) as Crew[];
    setCrew(crewList);

    const crewMap = new Map(crewList.map((c) => [c.id, c]));
    const mappedAssignments = ((assignRes.data ?? []) as unknown as (JobCrew & { crew?: Crew | Crew[] | null })[]).map((a) => {
      const joinedCrew = Array.isArray(a.crew) ? a.crew[0] : a.crew;
      return {
        ...a,
        crew: joinedCrew ?? crewMap.get(a.crew_id),
      };
    });

    setAssignments(mappedAssignments);
    setIncomes((incRes.data ?? []) as Income[]);
    setExpenses((expRes.data ?? []) as Expense[]);
    setLoaded(true);
  };

  useEffect(() => {
    if (jobId) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  const projectValue = Number(job.project_value);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const totalFees = assignments.reduce((s, a) => s + Number(a.fee), 0);

  const assignCrew = async () => {
    if (!selCrew) return;
    const c = crew.find((x) => x.id === selCrew);
    if (!c) return;
    const { error } = await supabase.from('job_crew').insert({
      job_id: jobId,
      crew_id: c.id,
      assigned_role: selRole || c.role,
      fee: Number(selFee) || Number(c.default_fee) || 0,
    });
    if (error) {
      toast.error('Gagal menugaskan kru: ' + error.message);
      return;
    }
    toast.success(`Kru ${c.name} ditugaskan.`);
    setSelCrew('');
    setSelRole('');
    setSelFee('');
    await load();
    onChanged();
  };

  const startEditCrew = (a: JobCrew) => {
    setEditingId(a.id);
    setEditRole(a.assigned_role || '');
    setEditFee(String(a.fee ?? 0));
  };

  const saveEditCrew = async (id: string) => {
    const { error } = await supabase
      .from('job_crew')
      .update({
        assigned_role: editRole,
        fee: Number(editFee) || 0,
      })
      .eq('id', id);

    if (error) {
      toast.error('Gagal memperbarui data kru: ' + error.message);
      return;
    }
    toast.success('Data kru berhasil diperbarui.');
    setEditingId(null);
    await load();
    onChanged();
  };

  const removeAssignment = async (id: string, name: string) => {
    const { error } = await supabase.from('job_crew').delete().eq('id', id);
    if (error) {
      toast.error('Gagal menghapus kru: ' + error.message);
      return;
    }
    toast.success(`Kru ${name || 'terpilih'} dihapus dari job.`);
    if (editingId === id) setEditingId(null);
    await load();
    onChanged();
  };

  const addIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incForm.income_date || !incForm.description || !incForm.amount) return;
    const { error } = await supabase.from('incomes').insert({
      job_id: jobId,
      income_date: incForm.income_date,
      description: incForm.description,
      amount: Number(incForm.amount),
      payment_method: incForm.payment_method,
    });
    if (error) {
      toast.error('Gagal menambah pemasukan: ' + error.message);
      return;
    }
    toast.success('Pemasukan dicatat.');
    setIncForm({ income_date: '', description: '', amount: '', payment_method: 'Transfer Bank' });
    await load();
    onChanged();
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm.expense_date || !expForm.description || !expForm.amount) return;
    const { error } = await supabase.from('expenses').insert({
      job_id: jobId,
      expense_date: expForm.expense_date,
      category: expForm.category,
      description: expForm.description,
      amount: Number(expForm.amount),
    });
    if (error) {
      toast.error('Gagal menambah pengeluaran: ' + error.message);
      return;
    }
    toast.success('Pengeluaran dicatat.');
    setExpForm({ expense_date: '', category: 'Sewa Alat', description: '', amount: '' });
    await load();
    onChanged();
  };

  const deleteTx = async (table: 'incomes' | 'expenses', id: string) => {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      toast.error('Gagal menghapus transaksi.');
      return;
    }
    toast.success('Transaksi dihapus.');
    await load();
    onChanged();
  };

  if (!loaded) return <p className="py-6 text-center text-sm text-slate-500">Memuat...</p>;

  return (
    <div className="space-y-5">
      <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
        {(['crew', 'finance'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {t === 'crew' ? 'Tim & Kru' : 'Keuangan Proyek'}
          </button>
        ))}
      </div>

      {tab === 'crew' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 p-4 space-y-3">
            <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <UserPlus size={16} className="text-amber-500" /> Assign Kru yang Berangkat
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3">
              <Select value={selCrew} onChange={(e) => {
                setSelCrew(e.target.value);
                const c = crew.find((x) => x.id === e.target.value);
                if (c) { setSelRole(c.role); setSelFee(String(c.default_fee)); }
              }}>
                <option value="">Pilih kru...</option>
                {crew.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.role}</option>
                ))}
              </Select>
              <TextInput value={selRole} onChange={(e) => setSelRole(e.target.value)} placeholder="Peran di job ini" />
              <div className="flex gap-2">
                <TextInput
                  type="number"
                  min={0}
                  value={selFee}
                  onChange={(e) => setSelFee(e.target.value)}
                  placeholder="Fee (Rp)"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => void assignCrew()}
                  disabled={!selCrew}
                  className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-slate-950 font-semibold px-4 text-sm transition"
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>
          </div>

          {assignments.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">Belum ada kru yang ditugaskan untuk job ini.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {assignments.map((a) => (
                <li key={a.id} className="px-4 py-3">
                  {editingId === a.id ? (
                    <div className="space-y-2.5">
                      <p className="text-sm font-semibold text-slate-900">{a.crew?.name ?? 'Kru'}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                        <TextInput
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value)}
                          placeholder="Peran di job ini"
                        />
                        <TextInput
                          type="number"
                          min={0}
                          value={editFee}
                          onChange={(e) => setEditFee(e.target.value)}
                          placeholder="Fee (Rp)"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => void saveEditCrew(a.id)}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 transition"
                          >
                            <Check size={14} /> Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-medium px-3 py-2 transition"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{a.crew?.name ?? '(kru tidak ditemukan)'}</p>
                        <p className="text-xs text-slate-500 truncate">{a.assigned_role || '—'}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-sm font-semibold text-slate-900 mr-1">{formatRupiah(a.fee)}</span>
                        <button
                          type="button"
                          onClick={() => startEditCrew(a)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                          aria-label="Edit kru"
                          title="Ubah peran / fee"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeAssignment(a.id, a.crew?.name ?? '')}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          aria-label="Hapus kru"
                          title="Hapus kru"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
              <li className="flex items-center justify-between px-4 py-3 bg-slate-50 rounded-b-xl">
                <span className="text-sm font-semibold text-slate-600">Total Fee Kru</span>
                <span className="text-sm font-bold text-slate-900">{formatRupiah(totalFees)}</span>
              </li>
            </ul>
          )}
        </div>
      )}

      {tab === 'finance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <StatBox label="Nilai Proyek" value={projectValue} tone="text-slate-900" />
            <StatBox label="Total Pengeluaran" value={totalExpenses} tone="text-red-600" />
            <StatBox label="Profit Bersih" value={projectValue - totalExpenses} tone="text-emerald-600" />
          </div>

          <TxSection
            title="Pemasukan Proyek"
            icon={<Wallet size={15} className="text-emerald-600" />}
            form={
              <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_auto_auto_auto] gap-2.5 items-end">
                <Field label="Tanggal">
                  <TextInput type="date" required value={incForm.income_date}
                    onChange={(e) => setIncForm({ ...incForm, income_date: e.target.value })} />
                </Field>
                <Field label="Keterangan">
                  <TextInput required value={incForm.description} placeholder="DP klien, pelunasan, dll."
                    onChange={(e) => setIncForm({ ...incForm, description: e.target.value })} />
                </Field>
                <Field label="Metode">
                  <Select value={incForm.payment_method} onChange={(e) => setIncForm({ ...incForm, payment_method: e.target.value })}>
                    {['Transfer Bank', 'Tunai', 'QRIS', 'E-Wallet'].map((m) => <option key={m}>{m}</option>)}
                  </Select>
                </Field>
                <Field label="Jumlah (Rp)">
                  <TextInput type="number" min={0} required value={incForm.amount}
                    onChange={(e) => setIncForm({ ...incForm, amount: e.target.value })} />
                </Field>
                <button type="submit" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm px-4 py-2.5 h-[42px] transition">
                  <Plus size={16} className="inline" /> Tambah
                </button>
              </div>
            }
            onSubmit={addIncome}
            rows={incomes.map((i) => (
              <li key={i.id} className="flex items-center justify-between px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 truncate">{i.description}</p>
                  <p className="text-xs text-slate-500">{formatTanggal(i.income_date)} · {i.payment_method || '—'}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold text-emerald-600">+{formatRupiah(i.amount)}</span>
                  <button onClick={() => void deleteTx('incomes', i.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition" aria-label="Hapus">
                    <X size={15} />
                  </button>
                </div>
              </li>
            ))}
            empty="Belum ada pemasukan untuk job ini."
          />

          <TxSection
            title="Pengeluaran Proyek"
            icon={<ArrowDownCircle size={15} className="text-red-600" />}
            form={
              <div className="grid grid-cols-1 sm:grid-cols-[auto_auto_1fr_auto_auto] gap-2.5 items-end">
                <Field label="Tanggal">
                  <TextInput type="date" required value={expForm.expense_date}
                    onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} />
                </Field>
                <Field label="Kategori">
                  <Select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value as Expense['category'] })}>
                    {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </Select>
                </Field>
                <Field label="Keterangan">
                  <TextInput required value={expForm.description} placeholder="Sewa lighting, bensin, catering..."
                    onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} />
                </Field>
                <Field label="Jumlah (Rp)">
                  <TextInput type="number" min={0} required value={expForm.amount}
                    onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} />
                </Field>
                <button type="submit" className="rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm px-4 py-2.5 h-[42px] transition">
                  <Plus size={16} className="inline" /> Tambah
                </button>
              </div>
            }
            onSubmit={addExpense}
            rows={expenses.map((ex) => (
              <li key={ex.id} className="flex items-center justify-between px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 truncate">{ex.description}</p>
                  <p className="text-xs text-slate-500">{formatTanggal(ex.expense_date)} · {ex.category}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold text-red-600">-{formatRupiah(ex.amount)}</span>
                  <button onClick={() => void deleteTx('expenses', ex.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition" aria-label="Hapus">
                    <X size={15} />
                  </button>
                </div>
              </li>
            ))}
            empty="Belum ada pengeluaran untuk job ini."
          />
        </div>
      )}
      {toast.node}
    </div>
  );
}

function StatBox({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-3 text-center">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-sm sm:text-base font-bold mt-1 ${tone}`}>{formatRupiah(value)}</p>
    </div>
  );
}

function TxSection({
  title, icon, form, onSubmit, rows, empty,
}: {
  title: string;
  icon: React.ReactNode;
  form: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  rows: React.ReactNode[];
  empty: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-800 px-4 py-3 border-b border-slate-100">
        {icon} {title}
      </p>
      <form onSubmit={onSubmit} className="px-4 py-3 bg-slate-50/60">
        {form}
      </form>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 text-center py-4">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100">{rows}</ul>
      )}
    </div>
  );
}
