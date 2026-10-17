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
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
