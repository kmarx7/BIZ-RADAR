export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json | undefined };
type Profile = {
  id: string;
  display_name: string | null;
  locale: string;
  timezone: string;
  row_version: number;
  access_revision: number;
  created_at: string;
  updated_at: string;
};
type UserRole = {
  id: string;
  user_id: string;
  role: "reviewer" | "admin" | "super_admin";
  granted_by: string | null;
  granted_at: string;
};
type Audit = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string;
  request_id: string;
  details: Json;
  occurred_at: string;
};
type Table<T> = {
  Row: T;
  Insert: Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};
export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile>;
      user_roles: Table<UserRole>;
      audit_logs: Table<Audit>;
    };
    Views: Record<string, never>;
    Functions: {
      admin_list_accounts: {
        Args: { after_id?: string | null; page_limit?: number };
        Returns: Json;
      };
      admin_get_roles: { Args: { target_user_id: string }; Returns: Json };
      admin_set_roles: {
        Args: {
          target_user_id: string;
          new_roles: string[];
          expected_revision: number;
          change_reason: string;
          change_request_id: string;
        };
        Returns: Json;
      };
    };
    Enums: { app_role: "reviewer" | "admin" | "super_admin" };
    CompositeTypes: Record<string, never>;
  };
};
