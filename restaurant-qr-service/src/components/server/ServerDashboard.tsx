'use client';

import { Bell, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/lib/supabase';
import { useRealtimeStore } from '@/lib/store';
import { useEffect, useState } from 'react';

interface ServerDashboardProps {
  userId: string;
}

type RequestType = 'order' | 'bill' | 'issue';
type RequestStatus = 'pending' | 'accepted' | 'resolved';

interface ExtendedRequest {
  id: string;
  table_id: string;
  type: RequestType;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
  accepted_at: string | null;
  accepted_by: string | null;
  resolved_at: string | null;
  escalated: boolean;
  escalation_time: string | null;
  table_number: number;
  elapsed: number;
}

export function ServerDashboard({ userId }: ServerDashboardProps) {
  const [requests, setRequests] = useState<ExtendedRequest[]>([]);
  const [tables, setTables] = useState<{ id: string; table_number: number }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { isConnected, subscribeToRequests } = useRealtimeStore();

  // Charger les tables assignées au serveur
  useEffect(() => {
    const loadTables = async () => {
      const { data, error } = await supabase
        .from('tables')
        .select('id, table_number')
        .eq('assigned_server_id', userId);

      if (error) {
        console.error('Erreur chargement tables:', error);
        return;
      }

      setTables(data || []);
    };

    loadTables();
  }, [userId]);

  // Charger les requêtes en cours
  useEffect(() => {
    const loadRequests = async () => {
      if (tables.length === 0) return;

      const tableIds = tables.map(t => t.id);
      
      const { data, error } = await supabase
        .from('requests')
        .select(`
          *,
          tables (
            table_number
          )
        `)
        .in('table_id', tableIds)
        .eq('status', 'pending')
        .or(`status.eq.accepted,accepted_by.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erreur chargement requêtes:', error);
        return;
      }

      const extendedRequests = (data || []).map((req: any) => ({
        ...req,
        table_number: req.tables?.table_number || 0,
        elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
      }));

      setRequests(extendedRequests);
      setIsLoading(false);
    };

    loadRequests();
  }, [tables, userId]);

  // S'abonner aux mises à jour temps réel
  useEffect(() => {
    const unsubscribe = subscribeToRequests(undefined, userId);

    // Polling pour mettre à jour les compteurs de temps
    const interval = setInterval(() => {
      setRequests(prev => 
        prev.map(req => ({
          ...req,
          elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
        }))
      );
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [subscribeToRequests, userId]);

  // Accepter une requête
  const acceptRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('requests')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          accepted_by: userId,
        })
        .eq('id', requestId);

      if (error) throw error;

      // Mettre à jour localement
      setRequests(prev => 
        prev.map(req => 
          req.id === requestId 
            ? { ...req, status: 'accepted', accepted_by: userId }
            : req
        )
      );
    } catch (error) {
      console.error("Erreur lors de l'acceptation:", error);
    }
  };

  // Résoudre une requête
  const resolveRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('requests')
        .update({
          status: 'resolved',
          resolved_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      if (error) throw error;

      // Retirer de la liste
      setRequests(prev => prev.filter(req => req.id !== requestId));
    } catch (error) {
      console.error('Erreur lors de la résolution:', error);
    }
  };

  const getTypeLabel = (type: RequestType) => {
    const labels = {
      order: { text: 'Commande', icon: '🛎️' },
      bill: { text: 'Addition', icon: '💳' },
      issue: { text: 'Problème', icon: '⚠️' },
    };
    return labels[type];
  };

  const getElapsedColor = (seconds: number) => {
    if (seconds > 10) return 'text-red-600 font-bold animate-pulse';
    if (seconds > 5) return 'text-yellow-600';
    return 'text-green-600';
  };

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const acceptedRequests = requests.filter(r => r.status === 'accepted');

  return (
    <div className="min-h-screen bg-gray-50 p-2 md:p-4">
      {/* En-tête compact pour montre/mobile */}
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-800">Mes Tables</h1>
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-xs text-gray-500">{tables.length} tables</span>
        </div>
      </div>

      {/* Statistiques rapides */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <Card className="bg-orange-100 border-orange-200">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-orange-600">{pendingRequests.length}</div>
            <div className="text-xs text-orange-700">En attente</div>
          </CardContent>
        </Card>
        <Card className="bg-blue-100 border-blue-200">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-blue-600">{acceptedRequests.length}</div>
            <div className="text-xs text-blue-700">En cours</div>
          </CardContent>
        </Card>
      </div>

      {/* Alertes critiques (>10 secondes) */}
      {pendingRequests.some(r => r.elapsed > 10) && (
        <Card className="mb-3 bg-red-50 border-red-300 animate-pulse">
          <CardContent className="p-3">
            <div className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="w-5 h-5" />
              <span className="font-semibold text-sm">
                {pendingRequests.filter(r => r.elapsed > 10).length} demande(s) urgente(s)!
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Liste des requêtes en attente */}
      {isLoading ? (
        <div className="text-center py-8 text-gray-400">Chargement...</div>
      ) : pendingRequests.length === 0 ? (
        <Card className="mb-3 bg-green-50 border-green-200">
          <CardContent className="p-4 text-center">
            <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
            <p className="text-green-700 font-medium">Aucune demande en attente</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
            En attente ({pendingRequests.length})
          </h2>
          
          {pendingRequests.map((request) => {
            const typeInfo = getTypeLabel(request.type);
            const isUrgent = request.elapsed > 10;
            
            return (
              <Card 
                key={request.id} 
                className={`border-l-4 ${
                  isUrgent 
                    ? 'border-l-red-500 bg-red-50 animate-alert-pulse' 
                    : 'border-l-yellow-500 bg-white'
                }`}
              >
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{typeInfo.icon}</span>
                      <div>
                        <div className="font-bold text-gray-800">
                          Table {request.table_number}
                        </div>
                        <div className="text-xs text-gray-500">{typeInfo.text}</div>
                      </div>
                    </div>
                    
                    <div className={`text-right ${getElapsedColor(request.elapsed)}`}>
                      <div className="flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3" />
                        <span className="font-mono text-lg">{request.elapsed}s</span>
                      </div>
                      {isUrgent && (
                        <div className="text-xs text-red-600 font-bold">URGENT</div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-2">
                    <Button
                      onClick={() => acceptRequest(request.id)}
                      variant="success"
                      size="sm"
                      className="flex-1 h-9 text-sm"
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Accepter
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Requêtes acceptées (en cours) */}
      {acceptedRequests.length > 0 && (
        <div className="space-y-2 mt-4">
          <h2 className="text-sm font-semibold text-gray-600 uppercase tracking-wide">
            En cours ({acceptedRequests.length})
          </h2>
          
          {acceptedRequests.map((request) => {
            const typeInfo = getTypeLabel(request.type);
            
            return (
              <Card key={request.id} className="border-l-4 border-l-blue-500 bg-white">
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{typeInfo.icon}</span>
                      <div>
                        <div className="font-semibold text-gray-700">
                          Table {request.table_number}
                        </div>
                        <div className="text-xs text-gray-500">{typeInfo.text}</div>
                      </div>
                    </div>
                    
                    <div className="text-right text-blue-600">
                      <div className="flex items-center gap-1 justify-end">
                        <Clock className="w-3 h-3" />
                        <span className="font-mono">{request.elapsed}s</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-2">
                    <Button
                      onClick={() => resolveRequest(request.id)}
                      variant="default"
                      size="sm"
                      className="flex-1 h-9 text-sm"
                    >
                      Terminé
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Footer avec info de connexion */}
      <div className="mt-4 text-center text-xs text-gray-400">
        {isConnected ? '✓ Connecté en temps réel' : '✗ Déconnecté'}
      </div>
    </div>
  );
}
