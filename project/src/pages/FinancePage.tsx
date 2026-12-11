import { useEffect, useMemo, useState } from 'react';
import {
  TrendingUp, TrendingDown, Download, Plus, Pencil, Trash2, Link2,
} from 'lucide-react';
import { Modal, Field, TextInput, Select, ConfigWarning, EmptyState, Spinner, useToast } from '@/components/ui';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatRupiah, formatTanggal, BULAN_LIST, pad2 } from '@/lib/format';
import type { Income, Expense, Job } from '@/lib/types';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '@/lib/types';

type Tab = 'income' | 'expense';

interface JobOption { id: string; project_name: string; client_name: string }

export default function FinancePage() {
  const toast = useToast();
  const now = new Date();
  const [tab, setTab] = useState<Tab>('income');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [jobOptions, setJobOptions] = useState<JobOption[]>([]);
  const [editing, setEditing] = useState<{ tab: Tab; row: Income | Expense } | null>(null);
  const [adding, setAdding] = useState<Tab | null>(null);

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
    const [incRes, expRes, jobsRes] = await Promise.all([
      supabase.from('incomes').select('*, jobs(id, project_name)').order('income_date', { ascending: false }),
      supabase.from('expenses').select('*, jobs(id, project_name)').order('expense_date', { ascending: false }),
      supabase.from('jobs').select('id, project_name, client_name').order('job_date', { ascending: false }),
    ]);
    if (incRes.error || expRes.error) toast.error('Gagal memuat data keuangan.');
    setIncomes((incRes.data ?? []) as Income[]);
    setExpenses((expRes.data ?? []) as Expense[]);
    setJobOptions((jobsRes.data ?? []) as JobOption[]);
    setLoading(false);
  };

  const prefix = tab === 'income' ? 'income_date' : 'expense_date';
  const catField = tab === 'income' ? null : 'category';
  const rows: (Income | Expense)[] = tab === 'income' ? incomes : expenses;

  const filtered = useMemo(
    () =>
      rows
        .filter((r) => {
          const d = (tab === 'income' ? (r as Income).income_date : (r as Expense).expense_date).slice(0, 10);
          if (!d.startsWith(`${year}-${pad2(month)}`)) return false;
          if (tab === 'expense' && category && (r as Expense).category !== category) return false;
          return true;
        })
        .sort((a, b) => {
          const da = tab === 'income' ? (a as Income).income_date : (a as Expense).expense_date;
          const db = tab === 'income' ? (b as Income).income_date : (b as Expense).expense_date;
          return db.localeCompare(da);
        }),
    [rows, tab, year, month, category]
  );

  const total = filtered.reduce((s, r) => s + Number(r.amount), 0);

  const exportCsv = () => {
    const header = tab === 'income'
      ? ['Tanggal', 'Keterangan', 'Metode Bayar', 'Job Terkait', 'Jumlah (Rp)']
      : ['Tanggal', 'Kategori', 'Keterangan', 'Job Terkait', 'Jumlah (Rp)'];
    const lines = filtered.map((r) => {
      const jobName = r.jobs?.project_name ?? '';
      if (tab === 'income') {
        const i = r as Income;
        const esc = [i.income_date, i.description, i.payment_method, jobName, String(i.amount)];
        return esc.map(csvEscape).join(';');
      }
      const e = r as Expense;
      return [e.expense_date, e.category, e.description, jobName, String(e.amount)].map(csvEscape).join(';');
    });
    const title = tab === 'income' ? 'Pemasukan' : 'Pengeluaran';
    const csv = [
      `Laporan ${title} - ${BULAN_LIST[month - 1]} ${year}`,
      header.join(';'),
      ...lines,
      ['', '', '', 'TOTAL', String(total)],
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-${title}-${BULAN_LIST[month - 1]}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Laporan CSV berhasil diunduh.');
  };

  const deleteRow = async (row: Income | Expense) => {
    const table = tab === 'income' ? 'incomes' : 'expenses';
    const { error } = await supabase.from(table).delete().eq('id', row.id);
    if (error) {
      toast.error('Gagal menghapus transaksi.');
      return;
    }
    toast.success('Transaksi dihapus.');
    await load();
  };

  const showFilterCats = tab === 'expense';

  return (
    <div>
      <ConfigWarning />

      <div className="mt-4 flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-3">
          <div className="flex gap-1.5 rounded-xl bg-slate-200/70 p-1 w-fit">
            <button
              onClick={() => { setTab('income'); setCategory(''); }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                tab === 'income' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <TrendingUp size={15} /> Pemasukan
            </button>
            <button
              onClick={() => { setTab('expense'); setCategory(''); }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                tab === 'expense' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <TrendingDown size={15} /> Pengeluaran
            </button>
          </div>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:border-amber-400"
          >
            {BULAN_LIST.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:border-amber-400"
          >
            {[now.getFullYear() - 2, now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1, now.getFullYear() + 2].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          {showFilterCats && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:border-amber-400"
            >
              <option value="">Semua Kategori</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>
        <div className="flex gap-3">
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm px-4 py-2.5 transition"
          >
            <Download size={16} /> Export CSV
          </button>
          <button
            onClick={() => setAdding(tab)}
            className="flex items-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm px-4 py-2.5 transition"
          >
            <Plus size={17} /> Tambah
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-4">
        <p className="text-sm text-slate-400">
          Total {tab === 'income' ? 'Pemasukan' : 'Pengeluaran'} · {BULAN_LIST[month - 1]} {year}
          {showFilterCats && category ? ` · ${category}` : ''}
        </p>
        <p className={`text-xl font-bold ${tab === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
          {formatRupiah(total)}
        </p>
      </div>

      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <div className="mt-4 bg-white rounded-2xl border border-slate-200">
          <EmptyState
            icon={tab === 'income' ? <TrendingUp size={26} /> : <TrendingDown size={26} />}
            message="Tidak ada transaksi pada filter ini. Klik 'Tambah' untuk mencatat transaksi baru."
          />
        </div>
      ) : (
        <div className="mt-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 font-semibold">Tanggal</th>
                {showFilterCats && <th className="px-5 py-3 font-semibold">Kategori</th>}
                <th className="px-5 py-3 font-semibold">Keterangan</th>
                <th className="px-5 py-3 font-semibold">Job Terkait</th>
                <th className="px-5 py-3 font-semibold text-right">Jumlah</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 transition">
                  <td className="px-5 py-3 text-slate-700 whitespace-nowrap">
                    {formatTanggal(tab === 'income' ? (r as Income).income_date : (r as Expense).expense_date)}
                  </td>
                  {showFilterCats && (
                    <td className="px-5 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        {(r as Expense).category}
                      </span>
                    </td>
                  )}
                  <td className="px-5 py-3">
                    <p className="text-slate-900">{r.description}</p>
                    {tab === 'income' && (r as Income).payment_method && (
                      <p className="text-xs text-slate-400">{(r as Income).payment_method}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {r.jobs ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <Link2 size={13} /> {r.jobs.project_name}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic">Umum studio</span>
                    )}
                  </td>
                  <td className={`px-5 py-3 text-right font-semibold whitespace-nowrap ${tab === 'income' ? 'text-emerald-600' : 'text-red-600'}`}>
                    {tab === 'income' ? '+' : '-'}{formatRupiah(r.amount)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => setEditing({ tab, row: r })}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition"
                        aria-label="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => void deleteRow(r)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        aria-label="Hapus"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <TxFormModal
          tab={adding}
          jobOptions={jobOptions}
          defaultDate={`${year}-${pad2(month)}-01`}
          onClose={() => setAdding(null)}
          onSaved={() => { setAdding(null); void load(); }}
        />
      )}
      {editing && (
        <TxFormModal
          tab={editing.tab}
          row={editing.row}
          jobOptions={jobOptions}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); void load(); }}
        />
      )}
      {toast.node}
    </div>
  );
}

const csvEscape = (v: string) => `"${(v ?? '').replace(/"/g, '""')}"`;

interface TxFormProps {
  tab: Tab;
  row?: Income | Expense;
  jobOptions: JobOption[];
  defaultDate?: string;
  onClose: () => void;
  onSaved: () => void;
}

function TxFormModal({ tab, row, jobOptions, defaultDate, onClose, onSaved }: TxFormProps) {
  const toast = useToast();
  const isIncome = tab === 'income';
  const [saving, setSaving] = useState(false);

  const [jobId, setJobId] = useState(row?.job_id ?? '');
  const [date, setDate] = useState(
    row ? (isIncome ? (row as Income).income_date : (row as Expense).expense_date) : (defaultDate ?? new Date().toISOString().slice(0, 10))
  );
  const [category, setCategory] = useState<Expense['category']>((row as Expense)?.category ?? 'Sewa Alat');
  const [description, setDescription] = useState(row?.description ?? '');
  const [amount, setAmount] = useState(String(row?.amount ?? ''));
  const [method, setMethod] = useState((row as Income)?.payment_method ?? 'Transfer Bank');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const jobValue = jobId ? jobId : null;
    let error;
    if (isIncome) {
      const payload = { job_id: jobValue, income_date: date, description, amount: Number(amount), payment_method: method };
      error = row
        ? (await supabase.from('incomes').update(payload).eq('id', (row as Income).id)).error
        : (await supabase.from('incomes').insert(payload)).error;
    } else {
      const payload = { job_id: jobValue, expense_date: date, category, description, amount: Number(amount) };
      error = row
        ? (await supabase.from('expenses').update(payload).eq('id', (row as Expense).id)).error
        : (await supabase.from('expenses').insert(payload)).error;
    }
    setSaving(false);
    if (error) {
      toast.error('Gagal menyimpan transaksi: ' + error.message);
      return;
    }
    toast.success(row ? 'Transaksi diperbarui.' : 'Transaksi dicatat.');
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={row ? `Edit ${isIncome ? 'Pemasukan' : 'Pengeluaran'}` : `Tambah ${isIncome ? 'Pemasukan' : 'Pengeluaran'}`}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Tautkan ke Job (opsional)">
          <Select value={jobId} onChange={(e) => setJobId(e.target.value)}>
            <option value="">— Transaksi umum studio —</option>
            {jobOptions.map((j) => (
              <option key={j.id} value={j.id}>{j.project_name} ({j.client_name})</option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Tanggal" required>
            <TextInput type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {!isIncome && (
            <Field label="Kategori" required>
              <Select value={category} onChange={(e) => setCategory(e.target.value as Expense['category'])}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
          )}
          {isIncome && (
            <Field label="Metode Pembayaran">
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
          )}
        </div>
        <Field label="Keterangan" required>
          <TextInput required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Keterangan transaksi" />
        </Field>
        <Field label="Jumlah (Rp)" required>
          <TextInput type="number" min={0} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 transition">
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`rounded-xl text-white text-sm font-semibold px-5 py-2.5 transition disabled:opacity-60 ${
              isIncome ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-red-600 hover:bg-red-500'
            }`}
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
