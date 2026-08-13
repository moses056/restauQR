'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ReceptionDashboard } from '@/components/reception/ReceptionDashboard';
import { Button } from '@/components/ui/button';

export default function ReceptionPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    // Vérifier l'authentification
    const storedUserId = localStorage.getItem('userId');
    const storedUserName = localStorage.getItem('userName');
    const userRole = localStorage.getItem('userRole');

    if (!storedUserId || userRole !== 'admin_reception') {
      router.push('/login');
      return;
    }

    setUserId(storedUserId);
    setUserName(storedUserName || 'Admin');
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    localStorage.removeItem('userRole');
    router.push('/login');
  };

  if (!userId) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">Chargement...</div>
      </div>
    );
  }

  return (
    <div>
      {/* Barre de navigation */}
      <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
            <span className="text-xl">📊</span>
          </div>
          <div>
            <h1 className="font-bold text-gray-800">{userName}</h1>
            <p className="text-xs text-gray-500">Réception / Management</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout}>
          Déconnexion
        </Button>
      </nav>

      {/* Dashboard réception */}
      <ReceptionDashboard userId={userId} />
    </div>
  );
}
