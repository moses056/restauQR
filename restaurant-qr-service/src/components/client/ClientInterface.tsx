'use client';

import { Bell, Utensils, Receipt, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/lib/supabase';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface ClientInterfaceProps {
  tableId: string;
  tableNumber: number;
}

type RequestType = 'order' | 'bill' | 'issue';
type RequestStatus = 'pending' | 'accepted' | 'resolved';

interface RequestState {
  status: RequestStatus | null;
  type: RequestType | null;
  elapsed: number;
}

export function ClientInterface({ tableId, tableNumber }: ClientInterfaceProps) {
  const router = useRouter();
  const [requestState, setRequestState] = useState<RequestState>({
    status: null,
    type: null,
    elapsed: 0,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Timer pour afficher le temps d'attente
  useEffect(() => {
    if (!requestState.status || requestState.status === 'resolved') return;

    const interval = setInterval(() => {
      setRequestState(prev => ({
        ...prev,
        elapsed: prev.elapsed + 1,
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, [requestState.status]);

  const createRequest = async (type: RequestType) => {
    if (isSubmitting) return;
    
    setIsSubmitting(true);
    
    try {
      const { error } = await supabase
        .from('requests')
        .insert({
          table_id: tableId,
          type,
          status: 'pending',
        });

      if (error) throw error;

      setRequestState({
        status: 'pending',
        type,
        elapsed: 0,
      });

      // Demander la permission pour les notifications
      if ('Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
      }

      // Envoyer une notification locale
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Demande envoyée', {
          body: 'Le serveur a été notifié. Il arrivera bientôt.',
          icon: '/icon.png',
        });
      }
    } catch (error) {
      console.error('Erreur lors de la création de la demande:', error);
      alert('Une erreur est survenue. Veuillez réessayer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRequestMessage = () => {
    if (!requestState.status) return null;

    const messages = {
      order: {
        pending: "Votre demande de commande a été envoyée",
        accepted: "Le serveur arrive pour prendre votre commande",
        resolved: "Votre commande a été prise en charge",
      },
      bill: {
        pending: "Demande d'addition envoyée",
        accepted: "L'addition arrive dans un instant",
        resolved: "L'addition a été apportée",
      },
      issue: {
        pending: "Problème signalé au personnel",
        accepted: "Un membre du personnel arrive",
        resolved: "Votre problème a été résolu",
      },
    };

    return messages[requestState.type!][requestState.status!];
  };

  const getStatusColor = () => {
    if (!requestState.status) return 'bg-gray-200';
    
    switch (requestState.status) {
      case 'pending':
        return requestState.elapsed > 10 ? 'bg-red-500 animate-pulse' : 'bg-yellow-500';
      case 'accepted':
        return 'bg-blue-500';
      case 'resolved':
        return 'bg-green-500';
      default:
        return 'bg-gray-200';
    }
  };

  const getButtonText = (type: RequestType) => {
    const labels = {
      order: 'Appeler pour commander',
      bill: "Demander l'addition",
      issue: 'Signaler un problème',
    };
    return labels[type];
  };

  const getButtonIcon = (type: RequestType) => {
    const icons = {
      order: Utensils,
      bill: Receipt,
      issue: AlertTriangle,
    };
    return icons[type];
  };

  const resetRequest = () => {
    setRequestState({
      status: null,
      type: null,
      elapsed: 0,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-white flex flex-col items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center">
            <Bell className="w-8 h-8 text-orange-500" />
          </div>
          <CardTitle className="text-3xl font-bold text-gray-800">
            Table {tableNumber}
          </CardTitle>
          <p className="text-gray-500 mt-2">
            Comment pouvons-nous vous aider?
          </p>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* État de la demande */}
          {requestState.status && (
            <div className={`rounded-lg p-4 mb-6 transition-all ${getStatusColor()} bg-opacity-20`}>
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-700">
                  {getRequestMessage()}
                </span>
                {requestState.status === 'pending' && (
                  <span className="text-sm text-gray-500">
                    {requestState.elapsed}s
                  </span>
                )}
              </div>
              
              {requestState.status === 'pending' && (
                <div className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-1000 ${
                      requestState.elapsed > 10 ? 'bg-red-500' : 'bg-yellow-500'
                    }`}
                    style={{ width: `${Math.min((requestState.elapsed / 30) * 100, 100)}%` }}
                  />
                </div>
              )}

              {requestState.status === 'resolved' && (
                <Button 
                  onClick={resetRequest}
                  variant="outline"
                  className="mt-4 w-full"
                >
                  Nouvelle demande
                </Button>
              )}
            </div>
          )}

          {/* Boutons d'action */}
          {!requestState.status || requestState.status === 'resolved' ? (
            <>
              <Button
                onClick={() => createRequest('order')}
                disabled={isSubmitting}
                variant="default"
                size="lg"
                className="w-full h-20 text-lg bg-orange-500 hover:bg-orange-600"
              >
                <Utensils className="mr-3 h-6 w-6" />
                Commander
              </Button>

              <Button
                onClick={() => createRequest('bill')}
                disabled={isSubmitting}
                variant="outline"
                size="lg"
                className="w-full h-20 text-lg"
              >
                <Receipt className="mr-3 h-6 w-6" />
                Addition
              </Button>

              <Button
                onClick={() => createRequest('issue')}
                disabled={isSubmitting}
                variant="destructive"
                size="lg"
                className="w-full h-20 text-lg"
              >
                <AlertTriangle className="mr-3 h-6 w-6" />
                Problème
              </Button>
            </>
          ) : null}

          {/* Indicateur de connexion */}
          <div className="flex items-center justify-center mt-6 text-xs text-gray-400">
            <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse" />
            Connecté au service
          </div>
        </CardContent>
      </Card>

      <p className="mt-6 text-sm text-gray-400 text-center">
        Scannez le QR code à tout moment pour accéder à cette page
      </p>
    </div>
  );
}
