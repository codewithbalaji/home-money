
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "categories": {
                  Row: {
                    "created_at": string,"group_key": string,"household_id": string,"icon": string,"id": string,"is_archived": boolean,"is_system": boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"group_key"?: string,"household_id"?: string,"icon"?: string,"id"?: string,"is_archived"?: boolean,"is_system"?: boolean,"kind": Database["public"]['Enums']["category_kind"],"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"group_key"?: string,"household_id"?: string,"icon"?: string,"id"?: string,"is_archived"?: boolean,"is_system"?: boolean,"kind"?: Database["public"]['Enums']["category_kind"],"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"household_settings": {
                  Row: {
                    "created_at": string,"default_reminder_time": string,"gold_rate_22k_minor_per_g": number | null,"gold_rate_24k_minor_per_g": number | null,"gold_rate_updated_on": string | null,"gold_unit": Database["public"]['Enums']["gold_unit"],"household_id": string,"personal_spend_visibility": Database["public"]['Enums']["personal_spend_visibility"],"require_note_above_minor": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_reminder_time"?: string,"gold_rate_22k_minor_per_g"?: number | null,"gold_rate_24k_minor_per_g"?: number | null,"gold_rate_updated_on"?: string | null,"gold_unit"?: Database["public"]['Enums']["gold_unit"],"household_id": string,"personal_spend_visibility"?: Database["public"]['Enums']["personal_spend_visibility"],"require_note_above_minor"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"default_reminder_time"?: string,"gold_rate_22k_minor_per_g"?: number | null,"gold_rate_24k_minor_per_g"?: number | null,"gold_rate_updated_on"?: string | null,"gold_unit"?: Database["public"]['Enums']["gold_unit"],"household_id"?: string,"personal_spend_visibility"?: Database["public"]['Enums']["personal_spend_visibility"],"require_note_above_minor"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_settings_household_id_fkey"
      columns: ["household_id"]
isOneToOne: true
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "country_code": string,"created_at": string,"currency_code": string,"cycle_start_day": number,"fy_start_month": number,"id": string,"locale": string,"name": string,"timezone": string,"updated_at": string,"week_start": number
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code"?: string,"created_at"?: string,"currency_code"?: string,"cycle_start_day"?: number,"fy_start_month"?: number,"id"?: string,"locale"?: string,"name": string,"timezone"?: string,"updated_at"?: string,"week_start"?: number
                  }
                  Update: {
                    "country_code"?: string,"created_at"?: string,"currency_code"?: string,"cycle_start_day"?: number,"fy_start_month"?: number,"id"?: string,"locale"?: string,"name"?: string,"timezone"?: string,"updated_at"?: string,"week_start"?: number
                  }
                  Relationships: [
                    
                  ]
                },"invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string,"expires_at": string,"household_id": string,"id": string,"updated_at": string,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by": string,"expires_at"?: string,"household_id": string,"id"?: string,"updated_at"?: string,"used_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"household_id"?: string,"id"?: string,"updated_at"?: string,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_household_id_created_by_fkey"
      columns: ["household_id","created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "invites_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_household_id_used_by_fkey"
      columns: ["household_id","used_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"member_preferences": {
                  Row: {
                    "app_lock": Database["public"]['Enums']["app_lock"],"compact_amounts": boolean,"created_at": string,"daily_nudge_time": string | null,"date_format": Database["public"]['Enums']["date_format"] | null,"default_payment_method": Database["public"]['Enums']["payment_method"],"default_wallet_id": string | null,"haptics": boolean,"hide_amounts": boolean,"household_id": string,"locale": string | null,"member_id": string,"notify_bills": boolean,"notify_daily_nudge": boolean,"notify_debt_dates": boolean,"notify_monthly_summary": boolean,"number_system": Database["public"]['Enums']["number_system"] | null,"quiet_hours_end": string | null,"quiet_hours_start": string | null,"start_screen": Database["public"]['Enums']["start_screen"],"theme": Database["public"]['Enums']["theme"],"time_format": Database["public"]['Enums']["time_format"] | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_lock"?: Database["public"]['Enums']["app_lock"],"compact_amounts"?: boolean,"created_at"?: string,"daily_nudge_time"?: string | null,"date_format"?: Database["public"]['Enums']["date_format"] | null,"default_payment_method"?: Database["public"]['Enums']["payment_method"],"default_wallet_id"?: string | null,"haptics"?: boolean,"hide_amounts"?: boolean,"household_id": string,"locale"?: string | null,"member_id": string,"notify_bills"?: boolean,"notify_daily_nudge"?: boolean,"notify_debt_dates"?: boolean,"notify_monthly_summary"?: boolean,"number_system"?: Database["public"]['Enums']["number_system"] | null,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"start_screen"?: Database["public"]['Enums']["start_screen"],"theme"?: Database["public"]['Enums']["theme"],"time_format"?: Database["public"]['Enums']["time_format"] | null,"updated_at"?: string
                  }
                  Update: {
                    "app_lock"?: Database["public"]['Enums']["app_lock"],"compact_amounts"?: boolean,"created_at"?: string,"daily_nudge_time"?: string | null,"date_format"?: Database["public"]['Enums']["date_format"] | null,"default_payment_method"?: Database["public"]['Enums']["payment_method"],"default_wallet_id"?: string | null,"haptics"?: boolean,"hide_amounts"?: boolean,"household_id"?: string,"locale"?: string | null,"member_id"?: string,"notify_bills"?: boolean,"notify_daily_nudge"?: boolean,"notify_debt_dates"?: boolean,"notify_monthly_summary"?: boolean,"number_system"?: Database["public"]['Enums']["number_system"] | null,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"start_screen"?: Database["public"]['Enums']["start_screen"],"theme"?: Database["public"]['Enums']["theme"],"time_format"?: Database["public"]['Enums']["time_format"] | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_preferences_household_id_default_wallet_id_fkey"
      columns: ["household_id","default_wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "member_preferences_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "member_preferences_household_id_member_id_fkey"
      columns: ["household_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"members": {
                  Row: {
                    "avatar_emoji": string | null,"color": string,"created_at": string,"display_name": string,"household_id": string,"id": string,"is_active": boolean,"role": Database["public"]['Enums']["member_role"],"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_emoji"?: string | null,"color"?: string,"created_at"?: string,"display_name": string,"household_id": string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "avatar_emoji"?: string | null,"color"?: string,"created_at"?: string,"display_name"?: string,"household_id"?: string,"id"?: string,"is_active"?: boolean,"role"?: Database["public"]['Enums']["member_role"],"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount_minor": number,"bill_id": string | null,"category_id": string | null,"created_at": string,"created_by": string,"debt_id": string | null,"deleted_at": string | null,"household_id": string,"id": string,"kind": Database["public"]['Enums']["txn_kind"],"member_id": string,"note": string | null,"occurred_on": string,"payment_method": Database["public"]['Enums']["payment_method"],"to_wallet_id": string | null,"updated_at": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"bill_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"debt_id"?: string | null,"deleted_at"?: string | null,"household_id"?: string,"id"?: string,"kind": Database["public"]['Enums']["txn_kind"],"member_id": string,"note"?: string | null,"occurred_on": string,"payment_method"?: Database["public"]['Enums']["payment_method"],"to_wallet_id"?: string | null,"updated_at"?: string,"wallet_id": string
                  }
                  Update: {
                    "amount_minor"?: number,"bill_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"debt_id"?: string | null,"deleted_at"?: string | null,"household_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["txn_kind"],"member_id"?: string,"note"?: string | null,"occurred_on"?: string,"payment_method"?: Database["public"]['Enums']["payment_method"],"to_wallet_id"?: string | null,"updated_at"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_household_id_category_id_fkey"
      columns: ["household_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "transactions_household_id_created_by_fkey"
      columns: ["household_id","created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "transactions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_household_id_member_id_fkey"
      columns: ["household_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "transactions_household_id_to_wallet_id_fkey"
      columns: ["household_id","to_wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "transactions_household_id_wallet_id_fkey"
      columns: ["household_id","wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"wallets": {
                  Row: {
                    "created_at": string,"household_id": string,"id": string,"is_archived": boolean,"kind": Database["public"]['Enums']["wallet_kind"],"member_id": string | null,"name": string,"opening_balance_minor": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"is_archived"?: boolean,"kind"?: Database["public"]['Enums']["wallet_kind"],"member_id"?: string | null,"name": string,"opening_balance_minor"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"id"?: string,"is_archived"?: boolean,"kind"?: Database["public"]['Enums']["wallet_kind"],"member_id"?: string | null,"name"?: string,"opening_balance_minor"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wallets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wallets_household_id_member_id_fkey"
      columns: ["household_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_managed_member":
{ Args: { "p_display_name": string }; Returns: string
                           },
"cashflow_series":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "everyday_expense_minor": number,"expense_minor": number,"fixed_expense_minor": number,"income_minor": number,"month": string,"net_minor": number
            }[]
                           },
"category_breakdown":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "amount_minor": number,"category_id": string,"category_name": string,"group_key": string,"icon": string,"kind": Database["public"]['Enums']["category_kind"],"share_pct": number,"txn_count": number
            }[]
                           },
"category_usage_counts":
{ Args: { "p_since"?: string }; Returns: {
              "category_id": string,"use_count": number
            }[]
                           },
"create_household":
{ Args: { "p_country_code": string,"p_currency_code": string,"p_display_name": string,"p_fy_start_month": number,"p_locale": string,"p_name": string,"p_timezone": string,"p_week_start": number }; Returns: string
                           },
"create_invite":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"daily_spend":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "day": string,"top_category_id": string,"top_category_name": string,"total_minor": number,"txn_count": number
            }[]
                           },
"join_household":
{ Args: { "p_code": string,"p_display_name": string }; Returns: string
                           },
"member_breakdown":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "color": string,"display_name": string,"expense_minor": number,"income_minor": number,"member_id": string,"top_category_id": string,"top_category_name": string
            }[]
                           },
"my_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"period_summary":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "expense_minor": number,"income_minor": number,"net_minor": number,"transfer_count": number,"transfers_minor": number,"txn_count": number
            }[]
                           },
"wallet_balances":
{ Args: { "p_on"?: string }; Returns: {
              "balance_minor": number,"is_archived": boolean,"kind": Database["public"]['Enums']["wallet_kind"],"member_id": string,"name": string,"opening_balance_minor": number,"wallet_id": string
            }[]
                           }
          }
          Enums: {
            "app_lock": "none"|"biometric"|"pin","category_kind": "income"|"expense","date_format": "DMY_SLASH"|"DMY_DASH"|"D_MON_Y"|"MDY_SLASH"|"YMD_ISO","gold_unit": "gram"|"sovereign"|"tola","member_role": "admin"|"member","number_system": "indian"|"international","payment_method": "upi"|"cash"|"card"|"bank_transfer"|"other","personal_spend_visibility": "everyone"|"admins"|"self","start_screen": "home"|"add"|"history","theme": "system"|"light"|"dark","time_format": "h12"|"h24","txn_kind": "income"|"expense"|"transfer","wallet_kind": "cash"|"bank"|"card"|"other"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_lock": ["none", "biometric", "pin"],"category_kind": ["income", "expense"],"date_format": ["DMY_SLASH", "DMY_DASH", "D_MON_Y", "MDY_SLASH", "YMD_ISO"],"gold_unit": ["gram", "sovereign", "tola"],"member_role": ["admin", "member"],"number_system": ["indian", "international"],"payment_method": ["upi", "cash", "card", "bank_transfer", "other"],"personal_spend_visibility": ["everyone", "admins", "self"],"start_screen": ["home", "add", "history"],"theme": ["system", "light", "dark"],"time_format": ["h12", "h24"],"txn_kind": ["income", "expense", "transfer"],"wallet_kind": ["cash", "bank", "card", "other"]
          }
        }
} as const
