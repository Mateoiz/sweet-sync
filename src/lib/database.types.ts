export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  sweetbrew: {
    Tables: {
      orders: {
        Row: {
          id: string;
          customer_id: string | null;
          status: string;
          customer_distance_m: number | null;
          inside_arrival_zone: boolean;
          created_at: string;
          items: Json;
          total: number;
          prep_ms: number;
        };
        Insert: {
          id?: string;
          customer_id?: string | null;
          status?: string;
          customer_distance_m?: number | null;
          inside_arrival_zone?: boolean;
          created_at?: string;
          items?: Json;
          total?: number;
          prep_ms?: number;
        };
        Update: {
          id?: string;
          customer_id?: string | null;
          status?: string;
          customer_distance_m?: number | null;
          inside_arrival_zone?: boolean;
          created_at?: string;
          items?: Json;
          total?: number;
          prep_ms?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: Database['sweetbrew']['Enums']['user_role'];
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          role?: Database['sweetbrew']['Enums']['user_role'];
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string | null;
          role?: Database['sweetbrew']['Enums']['user_role'];
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      complete_order: {
        Args: { p_order_id: string };
        Returns: undefined;
      };
      report_arrival: {
        Args: { p_order_id: string; p_distance_m: number; p_inside: boolean };
        Returns: undefined;
      };
    };
    Enums: {
      user_role: 'customer' | 'barista' | 'admin';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};