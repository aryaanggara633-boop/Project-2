import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}

export function Modal({ open, onClose, title, children, wide }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4">
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className={`relative z-10 w-full ${
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        } bg-white rounded-2xl shadow-2xl max-h-[85dvh] flex flex-col overflow-hidden animate-[modalIn_0.22s_cubic-bezier(0.22,1,0.36,1)]`}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
          <h3 className="font-semibold text-slate-900 truncate pr-2">{title}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
            aria-label="Tutup"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 sm:px-6 py-5">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function ConfigWarning() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="mx-4 sm:mx-0 mt-4 flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-sm text-amber-900">
      <AlertCircle size={18} className="shrink-0 mt-0.5" />
      <div>
        <p className="font-semibold">Koneksi database belum dikonfigurasi.</p>
        <p className="mt-0.5 leading-relaxed">
          Tambahkan <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> dan{' '}
          <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code> ke file{' '}
          <code className="bg-amber-100 px-1 rounded">.env</code> di root proyek (kedua nilai bisa
          dilihat di dashboard Supabase, menu Project Settings → API), lalu jalankan ulang aplikasi.
        </p>
      </div>
    </div>
  );
}

const inputBase =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 transition';

export function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputBase} ${props.className ?? ''}`} />;
}

export function Badge({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'slate' | 'blue';
  children: ReactNode;
}) {
  const tones = {
    green: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-100 text-amber-800 ring-amber-200',
    red: 'bg-red-100 text-red-700 ring-red-200',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    blue: 'bg-sky-100 text-sky-800 ring-sky-200',
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon, message }: { icon: ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
        {icon}
      </div>
      <p className="text-sm text-slate-500 max-w-xs">{message}</p>
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-14">
      <div className="w-8 h-8 rounded-full border-[3px] border-slate-200 border-t-amber-400 animate-spin" />
    </div>
  );
}

export function useToast() {
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);

  const node = message
    ? createPortal(
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[110] w-[calc(100%-2rem)] max-w-sm">
          <div
            className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm shadow-lg ${
              message.type === 'success'
                ? 'bg-slate-900 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            {message.type === 'success' ? '✓' : <AlertCircle size={16} />}
            <span>{message.text}</span>
          </div>
        </div>,
        document.body
      )
    : null;

  return {
    node,
    success: (text: string) => setMessage({ text, type: 'success' }),
    error: (text: string) => setMessage({ text, type: 'error' }),
  };
}
