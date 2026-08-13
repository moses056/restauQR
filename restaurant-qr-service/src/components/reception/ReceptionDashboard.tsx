'use client';

import { Bell, AlertTriangle, CheckCircle, Clock, Users, Utensils } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { useRealtimeStore } from '@/lib/store';
import { useEffect, useState } from 'react';

interface ReceptionDashboardProps {
  userId: string;
}

interface TableRequest {
  id: string;
  table_id: string;
  table_number: number;
  type: 'order' | 'bill' | 'issue';
  status: 'pending' | 'accepted' | 'resolved';
  created_at: string;
  accepted_by: string | null;
  accepted_at: string | null;
  escalated: boolean;
  escalation_time: string | null;
  elapsed: number;
  server_name?: string;
}

interface ServerStats {
  id: string;
  name: string;
  pending_count: number;
  accepted_count: number;
  urgent_count: number;
}

export function ReceptionDashboard({ userId }: ReceptionDashboardProps) {
  const [allRequests, setAllRequests] = useState<TableRequest[]>([]);
  const [servers, setServers] = useState<ServerStats[]>([]);
  const [escalatedRequests, setEscalatedRequests] = useState<TableRequest[]>([]);
  const { isConnected } = useRealtimeStore();
  const [audioAlertEnabled, setAudioAlertEnabled] = useState(false);

  // Charger toutes les requêtes en cours
  useEffect(() => {
    const loadAllRequests = async () => {
      const { data, error } = await supabase
        .from('requests')
        .select(`
          *,
          tables (
            table_number,
            assigned_server_id,
            users (
              name
            )
          )
        `)
        .neq('status', 'resolved')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erreur chargement requêtes:', error);
        return;
      }

      const requests = (data || []).map((req: any) => ({
        ...req,
        table_number: req.tables?.table_number || 0,
        server_name: req.tables?.users?.name || 'Non assigné',
        elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
      }));

      setAllRequests(requests);

      // Séparer les requêtes escaladées
      const escalated = requests.filter((r: TableRequest) => 
        r.escalated || r.elapsed > 10
      );
      setEscalatedRequests(escalated);

      // Calculer les stats par serveur
      calculateServerStats(requests);
    };

    loadAllRequests();
  }, []);

  // S'abonner aux mises à jour temps réel
  useEffect(() => {
    const channel = supabase
      .channel('reception-channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'requests',
        },
        async (payload) => {
          // Rafraîchir toutes les données
          const { data } = await supabase
            .from('requests')
            .select(`
              *,
              tables (
                table_number,
                assigned_server_id,
                users (
                  name
                )
              )
            `)
            .neq('status', 'resolved')
            .order('created_at', { ascending: false });

          if (data) {
            const requests = (data || []).map((req: any) => ({
              ...req,
              table_number: req.tables?.table_number || 0,
              server_name: req.tables?.users?.name || 'Non assigné',
              elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
            }));

            setAllRequests(requests);
            setEscalatedRequests(requests.filter((r: TableRequest) => 
              r.escalated || r.elapsed > 10
            ));
            calculateServerStats(requests);

            // Notification sonore pour nouvelle requête
            if (payload.eventType === 'INSERT' && audioAlertEnabled) {
              playAlertSound();
            }
          }
        }
      )
      .subscribe();

    // Timer pour mettre à jour les compteurs et vérifier les escalades
    const interval = setInterval(async () => {
      // Mettre à jour les temps écoulés
      setAllRequests(prev => 
        prev.map(req => ({
          ...req,
          elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
        }))
      );

      // Vérifier les nouvelles escalades
      const { data: escalations } = await supabase.rpc('check_escalations');
      
      if (escalations && escalations.length > 0) {
        // Marquer les requêtes comme escaladées
        for (const esc of escalations) {
          await supabase
            .from('requests')
            .update({
              escalated: true,
              escalation_time: new Date().toISOString(),
            })
            .eq('id', esc.request_id);
        }

        // Notification sonore pour escalade
        if (audioAlertEnabled) {
          playEscalationSound();
        }
      }

      // Recalculer les requêtes escaladées
      setAllRequests(prev => {
        const updated = prev.map(req => ({
          ...req,
          elapsed: Math.floor((Date.now() - new Date(req.created_at).getTime()) / 1000),
        }));
        setEscalatedRequests(updated.filter(r => r.escalated || r.elapsed > 10));
        calculateServerStats(updated);
        return updated;
      });
    }, 1000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [audioAlertEnabled]);

  const calculateServerStats = (requests: TableRequest[]) => {
    const statsMap = new Map<string, ServerStats>();

    // Récupérer tous les serveurs
    requests.forEach(req => {
      if (!req.server_name) return;

      if (!statsMap.has(req.server_name)) {
        statsMap.set(req.server_name, {
          id: req.server_name,
          name: req.server_name,
          pending_count: 0,
          accepted_count: 0,
          urgent_count: 0,
        });
      }

      const stats = statsMap.get(req.server_name)!;
      if (req.status === 'pending') {
        stats.pending_count++;
        if (req.elapsed > 10) {
          stats.urgent_count++;
        }
      } else if (req.status === 'accepted') {
        stats.accepted_count++;
      }
    });

    setServers(Array.from(statsMap.values()));
  };

  const playAlertSound = () => {
    if (!audioAlertEnabled) return;
    
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 600;
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.2, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (e) {
      console.log('Audio not supported');
    }
  };

  const playEscalationSound = () => {
    if (!audioAlertEnabled) return;
    
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 400;
      oscillator.type = 'square';
      
      // Son d'alerte plus fort et répétitif
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.setValueAtTime(0, audioContext.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + 0.3);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.6);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.6);
    } catch (e) {
      console.log('Audio not supported');
    }
  };

  const getTypeIcon = (type: string) => {
    const icons: Record<string, string> = {
      order: '🛎️',
      bill: '💳',
      issue: '⚠️',
    };
    return icons[type] || '📋';
  };

  const markAsResolved = async (requestId: string) => {
    try {
      await supabase
        .from('requests')
        .update({
          status: 'resolved',
          resolved_at: new Date().toISOString(),
        })
        .eq('id', requestId);

      setAllRequests(prev => prev.filter(r => r.id !== requestId));
      setEscalatedRequests(prev => prev.filter(r => r.id !== requestId));
    } catch (error) {
      console.error('Erreur résolution:', error);
    }
  };

  const totalPending = allRequests.filter(r => r.status === 'pending').length;
  const totalAccepted = allRequests.filter(r => r.status === 'accepted').length;
  const totalUrgent = escalatedRequests.length;

  return (
    <div className="min-h-screen bg-gray-100 p-4 md:p-6">
      {/* En-tête */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Bell className="w-6 h-6" />
            Tableau de Bord - Réception
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Surveillance en temps réel de toutes les tables
          </p>
        </div>
        
        <div className="flex items-center gap-4">
          <Button
            variant={audioAlertEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={() => setAudioAlertEnabled(!audioAlertEnabled)}
          >
            🔊 {audioAlertEnabled ? 'Son activé' : 'Son désactivé'}
          </Button>
          
          <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${
            isConnected ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}>
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm font-medium">
              {isConnected ? 'Connecté' : 'Déconnecté'}
            </span>
          </div>
        </div>
      </div>

      {/* Statistiques globales */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="w-8 h-8 text-orange-500" />
              <div>
                <div className="text-2xl font-bold text-gray-800">{totalPending}</div>
                <div className="text-xs text-gray-500">En attente</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Utensils className="w-8 h-8 text-blue-500" />
              <div>
                <div className="text-2xl font-bold text-gray-800">{totalAccepted}</div>
                <div className="text-xs text-gray-500">En cours</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-8 h-8 text-red-500" />
              <div>
                <div className="text-2xl font-bold text-red-600">{totalUrgent}</div>
                <div className="text-xs text-gray-500">Urgentes</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-purple-500" />
              <div>
                <div className="text-2xl font-bold text-gray-800">{servers.length}</div>
                <div className="text-xs text-gray-500">Serveurs actifs</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Alertes critiques */}
      {escalatedRequests.length > 0 && (
        <Card className="mb-6 border-2 border-red-300 bg-red-50 animate-pulse">
          <CardHeader className="pb-2">
            <CardTitle className="text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Alertes Critiques - Intervention Requise ({escalatedRequests.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {escalatedRequests.map((request) => (
                <div
                  key={request.id}
                  className="flex items-center justify-between bg-white p-3 rounded-lg border border-red-200"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{getTypeIcon(request.type)}</span>
                    <div>
                      <div className="font-bold text-gray-800">
                        Table {request.table_number}
                      </div>
                      <div className="text-sm text-gray-500">
                        {request.server_name} • {request.elapsed}s
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">
                      ESCALADÉ
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => markAsResolved(request.id)}
                    >
                      Résolu
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats par serveur */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {servers.map((server) => (
          <Card key={server.id} className="bg-white">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-800">{server.name}</h3>
                {server.urgent_count > 0 && (
                  <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">
                    {server.urgent_count} urgent
                  </span>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="text-center p-2 bg-orange-50 rounded">
                  <div className="text-lg font-bold text-orange-600">{server.pending_count}</div>
                  <div className="text-xs text-orange-700">En attente</div>
                </div>
                <div className="text-center p-2 bg-blue-50 rounded">
                  <div className="text-lg font-bold text-blue-600">{server.accepted_count}</div>
                  <div className="text-xs text-blue-700">En cours</div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Toutes les requêtes */}
      <Card className="bg-white">
        <CardHeader>
          <CardTitle>Toutes les requêtes actives ({allRequests.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {allRequests.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-500" />
              <p>Aucune requête en cours</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-left text-sm text-gray-500">
                    <th className="pb-3 font-medium">Table</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Serveur</th>
                    <th className="pb-3 font-medium">Statut</th>
                    <th className="pb-3 font-medium">Temps</th>
                    <th className="pb-3 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {allRequests.map((request) => (
                    <tr 
                      key={request.id} 
                      className={`border-b last:border-0 ${
                        request.elapsed > 10 ? 'bg-red-50' : ''
                      }`}
                    >
                      <td className="py-3 font-semibold">
                        Table {request.table_number}
                      </td>
                      <td className="py-3">
                        <span className="flex items-center gap-2">
                          {getTypeIcon(request.type)}
                          <span className="capitalize">{request.type}</span>
                        </span>
                      </td>
                      <td className="py-3 text-gray-600">{request.server_name}</td>
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          request.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                          request.status === 'accepted' ? 'bg-blue-100 text-blue-700' :
                          'bg-green-100 text-green-700'
                        }`}>
                          {request.status === 'pending' ? 'En attente' :
                           request.status === 'accepted' ? 'Acceptée' : 'Résolue'}
                        </span>
                      </td>
                      <td className={`py-3 font-mono ${
                        request.elapsed > 10 ? 'text-red-600 font-bold' : ''
                      }`}>
                        {request.elapsed}s
                      </td>
                      <td className="py-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => markAsResolved(request.id)}
                        >
                          Résoudre
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
