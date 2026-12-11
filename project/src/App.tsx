import { AuthProvider, useAuth } from '@/context/AuthContext';
import Shell from '@/components/Shell';
import LoginPage from '@/pages/LoginPage';
import { Spinner, ConfigWarning } from '@/components/ui';

function Gate() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      {!session && <ConfigWarning />}
      {session ? <Shell /> : <LoginPage />}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
