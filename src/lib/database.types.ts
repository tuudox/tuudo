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
      agenda_events: {
        Row: { id: string; user_id: string; title: string; notes: string; starts_at: string; duration_minutes: number; reminder_minutes: number | null; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; title: string; notes?: string; starts_at: string; duration_minutes?: number; reminder_minutes?: number | null };
        Update: { title?: string; notes?: string; starts_at?: string; duration_minutes?: number; reminder_minutes?: number | null };
        Relationships: [];
      };
      category_budgets: {
        Row: { id: string; user_id: string; month: string; currency: string; category: string; limit_cents: number; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; month: string; currency?: string; category: string; limit_cents: number };
        Update: { month?: string; currency?: string; category?: string; limit_cents?: number };
        Relationships: [];
      };
      finance_snapshots: {
        Row: { id: string; user_id: string; schema_version: number; state: Record<string, unknown>; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; schema_version?: number; state: Record<string, unknown> };
        Update: { schema_version?: number; state?: Record<string, unknown> };
        Relationships: [];
      };
      offshore_tracking: {
        Row: { user_id: string; schema_version: number; state: Json; created_at: string; updated_at: string };
        Insert: { user_id: string; schema_version?: number; state?: Json; created_at?: string; updated_at?: string };
        Update: { schema_version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
      finance_notification_preferences: {
        Row: { user_id: string; days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[]; updated_at: string };
        Insert: { user_id: string; days_ahead?: number; excluded_account_ids?: string[]; excluded_card_ids?: string[]; updated_at?: string };
        Update: { days_ahead?: number; excluded_account_ids?: string[]; excluded_card_ids?: string[]; updated_at?: string };
        Relationships: [];
      };
      training_plans: {
        Row: { id: string; user_id: string; schema_version: number; state: Json; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; schema_version?: number; state: Json; created_at?: string; updated_at?: string };
        Update: { schema_version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      replace_tuudo_app_backup: { Args: { p_backup: Json }; Returns: Json };
      replace_tuudo_agenda_backup: { Args: { p_events: Json }; Returns: number };
      replace_tuudo_offshore_backup: { Args: { p_state: Json }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
