import React, { useEffect, useState } from 'react';
import { StaffLoginScreen } from './components/StaffLoginScreen';
import { ErpPortal } from './components/erp/ErpPortal';
import { fetchCurrentStaff } from './services/api';
import { StaffUserPublic } from './types/auth';

const TOKEN_KEY = 'banchaklang_erp_token';

export function App() {
  const [user, setUser] = useState<StaffUserPublic | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) {
      setChecking(false);
      return;
    }

    fetchCurrentStaff(savedToken)
      .then((u) => setUser(u))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setChecking(false));
  }, []);

  const handleLoginSuccess = (token: string, loggedInUser: StaffUserPublic) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm font-semibold">
        กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
      </div>
    );
  }

  if (!user) {
    return <StaffLoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return <ErpPortal user={user} onLogout={handleLogout} />;
}

export default App;
