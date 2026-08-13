'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      // Note: Dans une vraie application, utilisez l'authentification Supabase
      // Ceci est une version simplifiée pour la démo
      
      // Rechercher l'utilisateur par email
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('id, name, role')
        .eq('email', email)
        .single();

      if (userError || !user) {
        setError('Utilisateur non trouvé');
        return;
      }

      // Stocker l'ID utilisateur dans le localStorage (pour démo)
      localStorage.setItem('userId', user.id);
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userRole', user.role);

      // Rediriger selon le rôle
      if (user.role === 'admin_reception') {
        router.push('/reception');
      } else if (user.role === 'server') {
        router.push('/server');
      }
    } catch (err) {
      setError('Une erreur est survenue lors de la connexion');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Connexion rapide pour démo (à retirer en production)
  const quickLogin = async (role: 'server' | 'admin_reception') => {
    setIsLoading(true);
    setError(null);

    try {
      const { data: user, error: userError } = await supabase
        .from('users')
        .select('id, name, role')
        .eq('role', role)
        .limit(1)
        .single();

      if (userError || !user) {
        setError(`Aucun ${role === 'server' ? 'serveur' : 'admin'} trouvé`);
        return;
      }

      localStorage.setItem('userId', user.id);
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userRole', user.role);

      router.push(role === 'admin_reception' ? '/reception' : '/server');
    } catch (err) {
      setError('Erreur de connexion rapide');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
            <svg
              className="w-8 h-8 text-blue-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
              />
            </svg>
          </div>
          <CardTitle className="text-2xl font-bold">Connexion Staff</CardTitle>
          <CardDescription className="mt-2">
            Accédez à votre interface de travail
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="votre@restaurant.com"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Mot de passe
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm">
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-blue-500 hover:bg-blue-600"
            >
              {isLoading ? 'Connexion...' : 'Se connecter'}
            </Button>
          </form>

          {/* Connexion rapide pour démo */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center mb-3">
              Connexion rapide (Démo)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                onClick={() => quickLogin('server')}
                variant="outline"
                size="sm"
                disabled={isLoading}
              >
                🧑‍🍳 Serveur
              </Button>
              <Button
                onClick={() => quickLogin('admin_reception')}
                variant="outline"
                size="sm"
                disabled={isLoading}
              >
                📊 Réception
              </Button>
            </div>
          </div>

          <div className="mt-4 text-center">
            <button
              onClick={() => router.push('/')}
              className="text-sm text-blue-500 hover:underline"
            >
              ← Retour à l'accueil
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
