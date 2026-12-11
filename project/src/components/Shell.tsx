import { useState } from 'react';
import {
  Camera, Home, CalendarDays, Wallet, Users, LogOut, Plus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import Dashboard from '@/pages/Dashboard';
import JobsPage from '@/pages/JobsPage';
import FinancePage from '@/pages/FinancePage';
import CrewPage from '@/pages/CrewPage';
import JobFormModal from '@/components/JobFormModal';

const NAV = [
  { id: 'dashboard', label: 'Beranda', icon: Home },
  { id: 'jobs', label: 'Jadwal', icon: CalendarDays },
  { id: 'finance', label: 'Keuangan', icon: Wallet },
  { id: 'crew', label: 'Tim Kru', icon: Users },
] as const;

type NavId = (typeof NAV)[number]['id'];

export default function Shell() {
  const { session, signOut } = useAuth();
  const [page, setPage] = useState<NavId>('dashboard');
  const [quickJobOpen, setQuickJobOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const email = session?.user?.email ?? '';

  const go = (id: NavId) => {
    setPage(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f6f8fc]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 bg-white border-r border-slate-200/80 z-30">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 px-5 py-6 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/20">
              <Camera size={20} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <p className="text-slate-900 font-bold leading-tight">Aya Studio</p>
              <p className="text-xs text-slate-500">Manajemen Internal</p>
            </div>
          </div>

          <nav className="flex-1 space-y-1.5 px-3 py-4">
            {NAV.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => go(id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-300 ${
                  page === id
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20'
                    : 'text-slate-600 hover:text-blue-600 hover:bg-blue-50/70'
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </nav>

          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center gap-3 rounded-xl px-3 py-2.5 bg-slate-50">
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold uppercase shrink-0">
                {email.charAt(0) || 'A'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-700 truncate">{email}</p>
              </div>
              <button
                onClick={() => void signOut()}
                title="Keluar"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content dengan Transisi Halus ala iOS */}
      <main className="lg:pl-64 pb-24 lg:pb-8">
        <div
          key={`${page}-${refreshKey}`}
          className="ios-page-transition mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-4 lg:pt-8"
        >
          {page !== 'dashboard' && (
            <div className="mb-5 flex items-center justify-between">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {NAV.find((n) => n.id === page)?.label}
              </h1>
              <button
                onClick={() => void signOut()}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 bg-white border border-slate-200 px-3 py-1.5 rounded-full"
              >
                <LogOut size={14} /> Keluar
              </button>
            </div>
          )}

          {page === 'dashboard' && (
            <Dashboard
              onGoJobs={() => go('jobs')}
              onGoFinance={() => go('finance')}
              onOpenNewJob={() => setQuickJobOpen(true)}
            />
          )}
          {page === 'jobs' && <JobsPage />}
          {page === 'finance' && <FinancePage />}
          {page === 'crew' && <CrewPage />}
        </div>
      </main>

      {/* Mobile Floating Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-4 inset-x-4 z-40 max-w-md mx-auto">
        <div className="bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xl shadow-slate-900/10 rounded-full px-2 py-2 flex items-center justify-between">
          <button
            onClick={() => go('dashboard')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all duration-300 ${
              page === 'dashboard'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-blue-600'
            }`}
          >
            <Home size={18} />
            {page === 'dashboard' && <span>Beranda</span>}
          </button>

          <button
            onClick={() => go('jobs')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-full text-xs font-bold transition-all duration-300 ${
              page === 'jobs'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-blue-600'
            }`}
            title="Jadwal"
          >
            <CalendarDays size={18} />
            {page === 'jobs' && <span>Jadwal</span>}
          </button>

          {/* Center Floating Plus Button */}
          <button
            onClick={() => setQuickJobOpen(true)}
            className="w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 transition-all duration-200"
            title="Tambah Job Baru"
          >
            <Plus size={22} strokeWidth={2.5} />
          </button>

          <button
            onClick={() => go('finance')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-full text-xs font-bold transition-all duration-300 ${
              page === 'finance'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-blue-600'
            }`}
            title="Keuangan"
          >
            <Wallet size={18} />
            {page === 'finance' && <span>Keuangan</span>}
          </button>

          <button
            onClick={() => go('crew')}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-full text-xs font-bold transition-all duration-300 ${
              page === 'crew'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:text-blue-600'
            }`}
            title="Data Kru"
          >
            <Users size={18} />
            {page === 'crew' && <span>Kru</span>}
          </button>
        </div>
      </nav>

      {/* Quick Job Modal */}
      <JobFormModal
        open={quickJobOpen}
        onClose={() => setQuickJobOpen(false)}
        onSaved={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}
