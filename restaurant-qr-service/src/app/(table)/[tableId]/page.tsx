import { supabase } from '@/lib/supabase';
import { ClientInterface } from '@/components/client/ClientInterface';
import { notFound } from 'next/navigation';

interface TablePageProps {
  params: Promise<{ tableId: string }>;
}

export default async function TablePage({ params }: TablePageProps) {
  const { tableId } = await params;
  
  // Récupérer les informations de la table
  const { data: table, error } = await supabase
    .from('tables')
    .select('id, table_number, is_active')
    .eq('id', tableId)
    .single();

  if (error || !table || !table.is_active) {
    notFound();
  }

  return (
    <ClientInterface 
      tableId={table.id} 
      tableNumber={table.table_number} 
    />
  );
}
