import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Client côté serveur avec clé de service
export const createServerClient = () => {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

// Types pour la base de données
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          name: string;
          email: string;
          role: 'admin_reception' | 'server';
          phone_token: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          email: string;
          role: 'admin_reception' | 'server';
          phone_token?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string;
          role?: 'admin_reception' | 'server';
          phone_token?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      tables: {
        Row: {
          id: string;
          table_number: number;
          assigned_server_id: string | null;
          qr_code_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          table_number: number;
          assigned_server_id?: string | null;
          qr_code_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          table_number?: number;
          assigned_server_id?: string | null;
          qr_code_url?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      requests: {
        Row: {
          id: string;
          table_id: string;
          type: 'order' | 'bill' | 'issue';
          status: 'pending' | 'accepted' | 'resolved';
          created_at: string;
          updated_at: string;
          accepted_at: string | null;
          accepted_by: string | null;
          resolved_at: string | null;
          escalated: boolean;
          escalation_time: string | null;
        };
        Insert: {
          id?: string;
          table_id: string;
          type: 'order' | 'bill' | 'issue';
          status?: 'pending' | 'accepted' | 'resolved';
          created_at?: string;
          updated_at?: string;
          accepted_at?: string | null;
          accepted_by?: string | null;
          resolved_at?: string | null;
          escalated?: boolean;
          escalation_time?: string | null;
        };
        Update: {
          id?: string;
          table_id?: string;
          type?: 'order' | 'bill' | 'issue';
          status?: 'pending' | 'accepted' | 'resolved';
          created_at?: string;
          updated_at?: string;
          accepted_at?: string | null;
          accepted_by?: string | null;
          resolved_at?: string | null;
          escalated?: boolean;
          escalation_time?: string | null;
        };
      };
    };
    Views: {};
    Functions: {
      check_escalations: {
        Args: {};
        Returns: {
          request_id: string;
          table_id: string;
          table_number: number;
          server_id: string;
          elapsed_seconds: number;
        }[];
      };
    };
    Enums: {
      request_type: 'order' | 'bill' | 'issue';
      request_status: 'pending' | 'accepted' | 'resolved';
    };
  };
}
