'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ServerDashboard } from '@/components/server/ServerDashboard';
import { Button } from '@/components/ui/button';

export default function ServerPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    // Vérifier l'authentification
    const storedUserId = localStorage.getItem('userId');
    const storedUserName = localStorage.getItem('userName');
    const userRole = localStorage.getItem('userRole');

    if (!storedUserId || userRole !== 'server') {
      router.push('/login');
      return;
    }

    setUserId(storedUserId);
    setUserName(storedUserName || 'Serveur');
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
      {/* Barre de navigation compacte pour mobile/montre */}
      <nav className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-gray-800">{userName}</span>
          <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded text-xs">
            Serveur
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={handleLogout}>
          Déconnexion
        </Button>
      </nav>

      {/* Dashboard serveur */}
      <ServerDashboard userId={userId} />

      {/* Instructions PWA pour installation */}
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-white rounded-lg shadow-lg border border-gray-200 p-4 z-20">
        <div className="flex items-start gap-3">
          <div className="text-2xl">📱</div>
          <div className="flex-1">
            <h3 className="font-semibold text-sm text-gray-800">
              Installer l'application
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Ajoutez cette page à votre écran d'accueil pour un accès rapide
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
