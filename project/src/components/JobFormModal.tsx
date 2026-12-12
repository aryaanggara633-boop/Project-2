import { useEffect, useState } from 'react';
import { Modal, Field, TextInput, TextArea, Select } from '@/components/ui';
import { useToast } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import type { Job } from '@/lib/types';
import { PAYMENT_STATUSES, JOB_STATUSES, PAYMENT_METHODS } from '@/lib/types';

const CATEGORIES = ['Pernikahan', 'Pre-Wedding', 'Keluarga', 'Produk', 'Event', 'Studio', 'Lainnya'];

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  defaultDate?: string;
}

export default function JobFormModal({ open, onClose, onSaved, defaultDate }: Props) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => blank(defaultDate));

  useEffect(() => {
    if (open) {
      setForm(blank(defaultDate));
    }
  }, [open, defaultDate]);

  const setStartDate = (newStart: string) => {
    setForm((f) => {
      const keepEnd = f.end_date && f.end_date >= newStart ? f.end_date : newStart;
      return { ...f, job_date: newStart, end_date: keepEnd };
    });
  };

  const set = (k: keyof ReturnType<typeof blank>, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const durationDays = (() => {
    if (!form.job_date || !form.end_date || form.end_date <= form.job_date) return 1;
    const start = new Date(form.job_date + 'T00:00:00');
    const end = new Date(form.end_date + 'T00:00:00');
    return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  })();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const finalEndDate = form.end_date && form.end_date >= form.job_date ? form.end_date : form.job_date;
    const projectValue = Number(form.project_value) || 0;

    const payload = {
      job_date: form.job_date,
      end_date: finalEndDate,
      start_time: form.start_time || null,
      client_name: form.client_name,
      client_phone: form.client_phone,
      project_name: form.project_name,
      category: form.category,
      location: form.location,
      project_value: projectValue,
      payment_status: form.payment_status,
      job_status: form.job_status,
      notes: form.notes,
    };

    const { data: insertedJob, error } = await supabase
      .from('jobs')
      .insert(payload)
      .select('id')
      .single();

    if (error) {
      setSaving(false);
      toast.error('Gagal menyimpan job: ' + error.message);
      return;
    }

    // Otomatis catat ke tabel incomes jika status pembayaran DP atau Lunas
    if (insertedJob?.id && form.payment_status !== 'Belum Bayar') {
      const paidAmount =
        form.payment_status === 'Lunas'
          ? projectValue
          : Number(form.paid_amount) || 0;

      if (paidAmount > 0) {
        const incomeDate = form.income_date || new Date().toISOString().slice(0, 10);
        const descPrefix = form.payment_status === 'Lunas' ? 'Pelunasan' : 'DP';
        const { error: incErr } = await supabase.from('incomes').insert({
          job_id: insertedJob.id,
          income_date: incomeDate,
          description: `${descPrefix} - ${form.project_name} (${form.client_name})`,
          amount: paidAmount,
          payment_method: form.payment_method,
        });

        if (incErr) {
          setSaving(false);
          toast.error('Job tersimpan, tapi gagal mencatat pemasukan otomatis: ' + incErr.message);
          onSaved();
          onClose();
          return;
        }
      }
    }

    setSaving(false);
    toast.success(
      form.payment_status !== 'Belum Bayar'
        ? 'Job & pemasukan berhasil dicatat.'
        : 'Job baru berhasil ditambahkan.'
    );
    setForm(blank());
    onSaved();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Tambah Job Baru" wide>
      <form id="job-form" onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Tanggal Mulai" required>
            <TextInput
              type="date"
              required
              value={form.job_date}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>
          <Field label={`Tanggal Selesai (${durationDays} Hari)`} required>
            <TextInput
              type="date"
              required
              min={form.job_date}
              value={form.end_date}
              onChange={(e) => set('end_date', e.target.value)}
            />
          </Field>
          <Field label="Jam Mulai">
            <TextInput type="time" value={form.start_time} onChange={(e) => set('start_time', e.target.value)} />
          </Field>
          <Field label="Kategori">
            <Select value={form.category} onChange={(e) => set('category', e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Nama Klien" required>
            <TextInput required value={form.client_name} onChange={(e) => set('client_name', e.target.value)} placeholder="Nama klien" />
          </Field>
          <Field label="No. HP Klien">
            <TextInput value={form.client_phone} onChange={(e) => set('client_phone', e.target.value)} placeholder="08xx-xxxx-xxxx" />
          </Field>
          <Field label="Nama Proyek" required>
            <TextInput required value={form.project_name} onChange={(e) => set('project_name', e.target.value)} placeholder="Contoh: Pernikahan Andi & Rani" />
          </Field>
          <Field label="Lokasi">
            <TextInput value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Contoh: Gedung Serbaguna Kota Banjar" />
          </Field>
          <Field label="Nilai Proyek (Rp)">
            <TextInput
              type="number"
              min={0}
              step={1}
              value={form.project_value}
              onChange={(e) => set('project_value', e.target.value)}
              placeholder="1500000"
            />
          </Field>
          <Field label="Status Pembayaran">
            <Select value={form.payment_status} onChange={(e) => set('payment_status', e.target.value)}>
              {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>

          {form.payment_status !== 'Belum Bayar' && (
            <>
              {form.payment_status === 'DP' && (
                <Field label="Nominal DP Masuk (Rp)" required>
                  <TextInput
                    type="number"
                    min={1}
                    required
                    value={form.paid_amount}
                    onChange={(e) => set('paid_amount', e.target.value)}
                    placeholder="500000"
                  />
                </Field>
              )}
              <Field label="Tanggal Uang Masuk" required>
                <TextInput
                  type="date"
                  required
                  value={form.income_date}
                  onChange={(e) => set('income_date', e.target.value)}
                />
              </Field>
              <Field label="Metode Pembayaran">
                <Select value={form.payment_method} onChange={(e) => set('payment_method', e.target.value)}>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </Select>
              </Field>
            </>
          )}

          <Field label="Status Job">
            <Select value={form.job_status} onChange={(e) => set('job_status', e.target.value)}>
              {JOB_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Catatan">
          <TextArea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Detail paket, permintaan khusus klien, dll." />
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 transition">
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 transition"
          >
            {saving ? 'Menyimpan...' : 'Simpan Job'}
          </button>
        </div>
      </form>
      {toast.node}
    </Modal>
  );
}

function blank(date?: string) {
  const today = new Date().toISOString().slice(0, 10);
  const initialDate = date ?? today;
  return {
    job_date: initialDate,
    end_date: initialDate,
    start_time: '',
    client_name: '',
    client_phone: '',
    project_name: '',
    category: 'Pernikahan',
    location: '',
    project_value: '',
    payment_status: 'Belum Bayar' as Job['payment_status'],
    paid_amount: '',
    income_date: today,
    payment_method: 'Transfer Bank',
    job_status: 'Terjadwal' as Job['job_status'],
    notes: '',
  };
}
