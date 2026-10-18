export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      tasks: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          done: boolean;
          version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: { id?: string; user_id: string; title: string; done?: boolean };
        Update: { title?: string; done?: boolean };
        Relationships: [];
      };
      category_budgets: {
        Row: { id: string; user_id: string; month: string; category: string; limit_cents: number; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; month: string; category: string; limit_cents: number };
        Update: { month?: string; category?: string; limit_cents?: number };
        Relationships: [];
      };
      finance_snapshots: {
        Row: { id: string; user_id: string; schema_version: number; state: Record<string, unknown>; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; schema_version?: number; state: Record<string, unknown> };
        Update: { schema_version?: number; state?: Record<string, unknown> };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      replace_tuudo_app_backup: { Args: { p_backup: Json }; Returns: Json };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
