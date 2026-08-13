import { create } from 'zustand';
import { supabase, Database } from './supabase';

type RequestType = 'order' | 'bill' | 'issue';
type RequestStatus = 'pending' | 'accepted' | 'resolved';

interface Request {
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
  table_number?: number;
}

interface RealtimeState {
  requests: Request[];
  isConnected: boolean;
  lastUpdate: Date | null;
  
  // Actions
  setRequests: (requests: Request[]) => void;
  addRequest: (request: Request) => void;
  updateRequest: (requestId: string, updates: Partial<Request>) => void;
  removeRequest: (requestId: string) => void;
  subscribeToRequests: (tableId?: string, serverId?: string) => () => void;
  markConnected: () => void;
  markDisconnected: () => void;
}

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  requests: [],
  isConnected: false,
  lastUpdate: null,

  setRequests: (requests) => set({ requests, lastUpdate: new Date() }),
  
  addRequest: (request) => set((state) => ({ 
    requests: [request, ...state.requests],
    lastUpdate: new Date()
  })),
  
  updateRequest: (requestId, updates) => set((state) => ({
    requests: state.requests.map(r => 
      r.id === requestId ? { ...r, ...updates } : r
    ),
    lastUpdate: new Date()
  })),
  
  removeRequest: (requestId) => set((state) => ({
    requests: state.requests.filter(r => r.id !== requestId),
    lastUpdate: new Date()
  })),

  subscribeToRequests: (tableId?: string, serverId?: string) => {
    let query = supabase
      .channel('requests-channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'requests',
          ...(tableId && { filter: `table_id=eq.${tableId}` }),
        },
        async (payload) => {
          const { eventType, new: newRow, old: oldRow } = payload;
          
          if (eventType === 'INSERT' && newRow) {
            // Récupérer le numéro de table
            const { data: tableData } = await supabase
              .from('tables')
              .select('table_number')
              .eq('id', newRow.table_id)
              .single();
            
            get().addRequest({ 
              ...newRow as Request,
              table_number: tableData?.table_number
            });
            
            // Notification sonore pour nouvelle requête
            if (newRow.status === 'pending') {
              playNotificationSound();
              triggerVibration();
            }
          } else if (eventType === 'UPDATE' && newRow) {
            get().updateRequest(newRow.id, newRow as Partial<Request>);
          } else if (eventType === 'DELETE' && oldRow) {
            get().removeRequest(oldRow.id);
          }
        }
      );

    // S'abonner aux tables pour obtenir les numéros
    if (serverId) {
      query = query.on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'tables',
          filter: `assigned_server_id=eq.${serverId}`,
        },
        () => {
          // Rafraîchir les données si nécessaire
        }
      );
    }

    query.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        get().markConnected();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        get().markDisconnected();
      }
    });

    // Retourner fonction de désabonnement
    return () => {
      supabase.removeChannel(query);
    };
  },

  markConnected: () => set({ isConnected: true, lastUpdate: new Date() }),
  markDisconnected: () => set({ isConnected: false, lastUpdate: new Date() }),
}));

// Notifications sonores et haptiques
function playNotificationSound() {
  if (typeof window !== 'undefined') {
    // Son simple avec Web Audio API
    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 800;
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.5);
    } catch (e) {
      console.log('Audio notification not supported');
    }
  }
}

function triggerVibration() {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate([200, 100, 200]); // Pattern: vibre-pause-vibre
  }
}

// Hook pour le compte à rebours d'escalade
export const useEscalationTimer = (request: Request, onEscalate: () => void) => {
  const { useEffect } = require('react');
  const { useState } = require('react');
  
  const [elapsed, setElapsed] = useState(0);
  const [isEscalated, setIsEscalated] = useState(request.escalated);
  
  useEffect(() => {
    if (request.status !== 'pending' || request.escalated) {
      return;
    }
    
    const interval = setInterval(() => {
      const seconds = Math.floor((Date.now() - new Date(request.created_at).getTime()) / 1000);
      setElapsed(seconds);
      
      if (seconds > 10 && !request.escalated) {
        setIsEscalated(true);
        onEscalate();
      }
    }, 1000);
    
    return () => clearInterval(interval);
  }, [request.created_at, request.status, request.escalated, onEscalate]);
  
  return { elapsed, isEscalated };
};
