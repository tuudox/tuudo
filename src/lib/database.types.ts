export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      podcast_episodes: {
        Row: { id: string; episode_number: number; title: string; slug: string; description: string | null; audio_url: string; duration_seconds: number | null; duration_label: string | null; published_at: string; key_points: Json; transcript: string | null; created_at: string };
        Insert: { id?: string; episode_number: number; title: string; slug: string; description?: string | null; audio_url: string; duration_seconds?: number | null; duration_label?: string | null; published_at?: string; key_points?: Json; transcript?: string | null };
        Update: { episode_number?: number; title?: string; slug?: string; description?: string | null; audio_url?: string; duration_seconds?: number | null; duration_label?: string | null; published_at?: string; key_points?: Json; transcript?: string | null };
        Relationships: [];
      };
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
      shift_planner_state: {
        Row: { user_id: string; version: number; state: Json; created_at: string; updated_at: string };
        Insert: { user_id: string; version?: number; state?: Json; updated_at?: string };
        Update: { version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
      english_study: {
        Row: { user_id: string; schema_version: number; state: Json; created_at: string; updated_at: string };
        Insert: { user_id: string; schema_version?: number; state?: Json; updated_at?: string };
        Update: { schema_version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
      category_budgets: {
        Row: { id: string; user_id: string; month: string; currency: string; category: string; limit_cents: number; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; month: string; currency?: string; category: string; limit_cents: number };
        Update: { month?: string; currency?: string; category?: string; limit_cents?: number };
        Relationships: [];
      };
      water_preferences: {
        Row: { user_id:string; enabled:boolean; target_ml:number; interval_minutes:number; start_time:string; end_time:string; updated_at:string };
        Insert: { user_id:string; enabled?:boolean; target_ml?:number; interval_minutes?:number; start_time?:string; end_time?:string };
        Update: { enabled?:boolean; target_ml?:number; interval_minutes?:number; start_time?:string; end_time?:string };
        Relationships: [];
      };
      water_intakes: {
        Row: { id:string; user_id:string; amount_ml:number; consumed_at:string; created_at:string };
        Insert: { id?:string; user_id:string; amount_ml:number; consumed_at?:string };
        Update: { amount_ml?:number; consumed_at?:string };
        Relationships: [];
      };
      water_reminder_deliveries: {
        Row: { user_id:string; local_date:string; slot_number:number; created_at:string };
        Insert: { user_id:string; local_date:string; slot_number:number };
        Update: never;
        Relationships: [];
      };
      telegram_water_preferences: {
        Row: { user_id: string; enabled: boolean; updated_at: string };
        Insert: { user_id: string; enabled?: boolean; updated_at?: string };
        Update: { enabled?: boolean; updated_at?: string };
        Relationships: [];
      };
      telegram_water_reminder_deliveries: {
        Row: { user_id: string; local_date: string; slot_number: number; created_at: string };
        Insert: { user_id: string; local_date: string; slot_number: number };
        Update: never;
        Relationships: [];
      };
      telegram_budget_alert_deliveries: {
        Row: { user_id: string; month: string; currency: string; category: string; created_at: string };
        Insert: { user_id: string; month: string; currency: string; category: string };
        Update: never;
        Relationships: [];
      };
      finance_snapshots: {
        Row: { id: string; user_id: string; schema_version: number; state: Record<string, unknown>; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; schema_version?: number; state: Record<string, unknown> };
        Update: { schema_version?: number; state?: Record<string, unknown> };
        Relationships: [];
      };
      offshore_tracking: {
        Row: { user_id: string; schema_version: number; version: number; state: Json; created_at: string; updated_at: string };
        Insert: { user_id: string; schema_version?: number; version?: number; state?: Json; created_at?: string; updated_at?: string };
        Update: { schema_version?: number; version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
      finance_notification_preferences: {
        Row: { user_id: string; days_ahead: number; excluded_account_ids: string[]; excluded_card_ids: string[]; budget_alerts_enabled: boolean; budget_alert_threshold: number; budget_telegram_enabled: boolean; updated_at: string };
        Insert: { user_id: string; days_ahead?: number; excluded_account_ids?: string[]; excluded_card_ids?: string[]; budget_alerts_enabled?: boolean; budget_alert_threshold?: number; budget_telegram_enabled?: boolean; updated_at?: string };
        Update: { days_ahead?: number; excluded_account_ids?: string[]; excluded_card_ids?: string[]; budget_alerts_enabled?: boolean; budget_alert_threshold?: number; budget_telegram_enabled?: boolean; updated_at?: string };
        Relationships: [];
      };
      training_plans: {
        Row: { id: string; user_id: string; schema_version: number; state: Json; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; schema_version?: number; state: Json; created_at?: string; updated_at?: string };
        Update: { schema_version?: number; state?: Json; updated_at?: string };
        Relationships: [];
      };
      telegram_connections: {
        Row: { user_id: string; chat_id: string; linked_at: string };
        Insert: { user_id: string; chat_id: string; linked_at?: string };
        Update: { chat_id?: string; linked_at?: string };
        Relationships: [];
      };
      telegram_link_codes: {
        Row: { code_hash: string; user_id: string; expires_at: string; used_at: string | null; created_at: string };
        Insert: { code_hash: string; user_id: string; expires_at: string; used_at?: string | null; created_at?: string };
        Update: { expires_at?: string; used_at?: string | null };
        Relationships: [];
      };
      telegram_news_preferences: {
        Row: { user_id: string; enabled: boolean; updated_at: string };
        Insert: { user_id: string; enabled?: boolean; updated_at?: string };
        Update: { enabled?: boolean; updated_at?: string };
        Relationships: [];
      };
      telegram_morning_preferences: {
        Row: { user_id: string; enabled: boolean; weekdays: number[]; delivery_hour: number; delivery_minute: number; updated_at: string };
        Insert: { user_id: string; enabled?: boolean; weekdays?: number[]; delivery_hour?: number; delivery_minute?: number; updated_at?: string };
        Update: { enabled?: boolean; weekdays?: number[]; delivery_hour?: number; delivery_minute?: number; updated_at?: string };
        Relationships: [];
      };
      telegram_news_deliveries: {
        Row: { id: string; user_id: string; week_start: string; send_type: string; status: string; content: string; source_links: Json; started_at: string; sent_at: string | null; error_code: string };
        Insert: { id?: string; user_id: string; week_start: string; send_type: string; status: string; content?: string; source_links?: Json; started_at?: string; sent_at?: string | null; error_code?: string };
        Update: { status?: string; content?: string; source_links?: Json; started_at?: string; sent_at?: string | null; error_code?: string };
        Relationships: [];
      };
      morning_agenda_summary_deliveries: {
        Row: { user_id: string; summary_date: string; status: string; started_at: string; sent_at: string | null; error_code: string };
        Insert: { user_id: string; summary_date: string; status: string; started_at?: string; sent_at?: string | null; error_code?: string };
        Update: { status?: string; started_at?: string; sent_at?: string | null; error_code?: string };
        Relationships: [];
      };
      investment_digest_deliveries: {
        Row: { user_id: string; digest_date: string; status: string; started_at: string; sent_at: string | null; error_code: string };
        Insert: { user_id: string; digest_date: string; status: string; started_at?: string; sent_at?: string | null; error_code?: string };
        Update: { status?: string; started_at?: string; sent_at?: string | null; error_code?: string };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      restore_tuudo_app_backup: { Args: { p_backup: Json; p_budget_alerts_enabled: boolean; p_budget_alert_threshold: number; p_budget_telegram_enabled: boolean }; Returns: Json };
      claim_workout_ai_generation: { Args: Record<PropertyKey, never>; Returns: boolean };
      replace_tuudo_app_backup: { Args: { p_backup: Json }; Returns: Json };
      replace_tuudo_agenda_backup: { Args: { p_events: Json }; Returns: number };
      replace_tuudo_offshore_backup: { Args: { p_state: Json }; Returns: undefined };
      append_telegram_expense: { Args: { p_user_id: string; p_movement: Json }; Returns: undefined };
      allow_telegram_link_attempt: { Args: { p_chat_hash: string }; Returns: boolean };
      claim_telegram_news_delivery: { Args: { p_user_id: string; p_week_start: string; p_send_type: string }; Returns: string | null };
      finish_telegram_news_delivery: { Args: { p_id: string; p_status: string; p_content?: string; p_source_links?: Json; p_error_code?: string }; Returns: undefined };
      replace_tuudo_budget_alert_preferences: { Args: { p_enabled: boolean; p_threshold: number; p_telegram_enabled?: boolean }; Returns: undefined };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
