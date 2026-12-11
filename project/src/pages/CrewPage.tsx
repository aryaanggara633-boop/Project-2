import { useEffect, useState } from 'react';
import { UserPlus, Pencil, Trash2, UserX, Phone } from 'lucide-react';
import { Modal, Field, TextInput, ConfigWarning, EmptyState, Spinner, useToast } from '@/components/ui';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { formatRupiah } from '@/lib/format';
import type { Crew } from '@/lib/types';

export default function CrewPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [crew, setCrew] = useState<Crew[]>([]);
  const [editing, setEditing] = useState<Crew | null>(null);
  const [adding, setAdding] = useState(false);
  const [showInactive, setShowInactive] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('crew').select('*').order('name');
    if (error) toast.error('Gagal memuat data kru.');
    setCrew((data ?? []) as Crew[]);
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

  const toggleActive = async (c: Crew) => {
    const { error } = await supabase.from('crew').update({ is_active: !c.is_active }).eq('id', c.id);
    if (error) {
      toast.error('Gagal mengubah status kru.');
      return;
    }
    toast.success(c.is_active ? `${c.name} dinonaktifkan.` : `${c.name} diaktifkan kembali.`);
    await load();
  };

  const deleteCrew = async (c: Crew) => {
    const { error } = await supabase.from('crew').delete().eq('id', c.id);
    if (error) {
      toast.error('Gagal menghapus kru: ' + error.message);
      return;
    }
    toast.success(`${c.name} dihapus.`);
    await load();
  };

  const active = crew.filter((c) => c.is_active);
  const inactive = crew.filter((c) => !c.is_active);
  const shown = showInactive ? [...active, ...inactive] : active;

  return (
    <div>
      <ConfigWarning />

      <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400"
          />
          Tampilkan kru nonaktif
        </label>
        <button
          onClick={() => setAdding(true)}
          className="flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-sm px-4 py-2.5 transition shadow-sm"
        >
          <UserPlus size={17} /> Tambah Kru
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : shown.length === 0 ? (
        <div className="mt-4 bg-white rounded-2xl border border-slate-200">
          <EmptyState icon={<UserPlus size={26} />} message="Belum ada data kru. Klik 'Tambah Kru' untuk menambahkan anggota tim." />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((c) => (
            <div
              key={c.id}
              className={`bg-white rounded-2xl border border-slate-200 p-5 shadow-sm transition ${
                c.is_active ? '' : 'opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-slate-900 text-amber-300 flex items-center justify-center font-bold uppercase shrink-0">
                    {c.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                    <p className="text-sm text-slate-500 truncate">{c.role || 'Kru'}</p>
                  </div>
                </div>
                {!c.is_active && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 shrink-0">
                    Nonaktif
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-center justify-between text-sm">
                {c.phone ? (
                  <span className="flex items-center gap-1.5 text-slate-500 truncate">
                    <Phone size={13} /> {c.phone}
                  </span>
                ) : <span />}
                <span className="font-semibold text-slate-900">{formatRupiah(c.default_fee)}</span>
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => setEditing(c)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-sky-700 hover:bg-sky-50 transition"
                >
                  <Pencil size={13} /> Edit
                </button>
                <button
                  onClick={() => void toggleActive(c)}
                  className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
                >
                  <UserX size={13} /> {c.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                </button>
                <button
                  onClick={() => void deleteCrew(c)}
                  className="ml-auto w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                  aria-label="Hapus kru"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adding && <CrewFormModal onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void load(); }} />}
      {editing && <CrewFormModal crew={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void load(); }} />}
      {toast.node}
    </div>
  );
}

function CrewFormModal({ crew, onClose, onSaved }: { crew?: Crew; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(crew?.name ?? '');
  const [role, setRole] = useState(crew?.role ?? '');
  const [phone, setPhone] = useState(crew?.phone ?? '');
  const [fee, setFee] = useState(String(crew?.default_fee ?? ''));
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = { name, role, phone, default_fee: Number(fee) || 0 };
    const { error } = crew
      ? await supabase.from('crew').update(payload).eq('id', crew.id)
      : await supabase.from('crew').insert(payload);
    setSaving(false);
    if (error) {
      toast.error('Gagal menyimpan kru: ' + error.message);
      return;
    }
    toast.success(crew ? 'Data kru diperbarui.' : 'Kru baru ditambahkan.');
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={crew ? 'Edit Kru' : 'Tambah Kru'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nama Lengkap" required>
          <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama anggota tim" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Peran/Posisi">
            <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder="Fotografer, Editor, Asisten..." />
          </Field>
          <Field label="No. HP">
            <TextInput value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xx-xxxx-xxxx" />
          </Field>
        </div>
        <Field label="Fee Standar per Job (Rp)">
          <TextInput type="number" min={0} step={1} value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0" />
        </Field>
        <div className="flex justify-end gap-3 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 transition">
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 transition"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
