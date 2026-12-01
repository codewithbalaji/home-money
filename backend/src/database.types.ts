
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
            "asset_valuations": {
                  Row: {
                    "asset_id": string,"created_at": string,"household_id": string,"id": string,"updated_at": string,"value_minor": number,"valued_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"created_at"?: string,"household_id"?: string,"id"?: string,"updated_at"?: string,"value_minor": number,"valued_on": string
                  }
                  Update: {
                    "asset_id"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"updated_at"?: string,"value_minor"?: number,"valued_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_valuations_household_id_asset_id_fkey"
      columns: ["household_id","asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "asset_valuations_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "created_at": string,"gold_grams": number | null,"gold_purity": number | null,"household_id": string,"id": string,"kind": Database["public"]['Enums']["asset_kind"],"name": string,"rent_category_id": string | null,"status": Database["public"]['Enums']["asset_status"],"updated_at": string,"value_minor": number,"valued_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"gold_grams"?: number | null,"gold_purity"?: number | null,"household_id"?: string,"id"?: string,"kind": Database["public"]['Enums']["asset_kind"],"name": string,"rent_category_id"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string,"value_minor"?: number,"valued_on"?: string
                  }
                  Update: {
                    "created_at"?: string,"gold_grams"?: number | null,"gold_purity"?: number | null,"household_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["asset_kind"],"name"?: string,"rent_category_id"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string,"value_minor"?: number,"valued_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_household_id_rent_category_id_fkey"
      columns: ["household_id","rent_category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"bills": {
                  Row: {
                    "amount_minor": number,"category_id": string,"created_at": string,"debt_id": string | null,"default_wallet_id": string | null,"due_day": number,"frequency": Database["public"]['Enums']["bill_frequency"],"household_id": string,"id": string,"is_active": boolean,"is_amount_variable": boolean,"name": string,"next_due_on": string,"remind_days_before": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_minor": number,"category_id": string,"created_at"?: string,"debt_id"?: string | null,"default_wallet_id"?: string | null,"due_day": number,"frequency": Database["public"]['Enums']["bill_frequency"],"household_id"?: string,"id"?: string,"is_active"?: boolean,"is_amount_variable"?: boolean,"name": string,"next_due_on": string,"remind_days_before"?: number,"updated_at"?: string
                  }
                  Update: {
                    "amount_minor"?: number,"category_id"?: string,"created_at"?: string,"debt_id"?: string | null,"default_wallet_id"?: string | null,"due_day"?: number,"frequency"?: Database["public"]['Enums']["bill_frequency"],"household_id"?: string,"id"?: string,"is_active"?: boolean,"is_amount_variable"?: boolean,"name"?: string,"next_due_on"?: string,"remind_days_before"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bills_household_id_category_id_fkey"
      columns: ["household_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "bills_household_id_debt_id_fkey"
      columns: ["household_id","debt_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "bills_household_id_default_wallet_id_fkey"
      columns: ["household_id","default_wallet_id"]
isOneToOne: false
      referencedRelation: "wallets"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "bills_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "category_id": string,"created_at": string,"household_id": string,"id": string,"limit_minor": number,"month": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"household_id"?: string,"id"?: string,"limit_minor": number,"month": string,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"household_id"?: string,"id"?: string,"limit_minor"?: number,"month"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_household_id_category_id_fkey"
      columns: ["household_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "budgets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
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
                },"debt_payment_splits": {
                  Row: {
                    "created_at": string,"household_id": string,"interest_minor": number,"principal_minor": number,"transaction_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string,"interest_minor": number,"principal_minor": number,"transaction_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string,"interest_minor"?: number,"principal_minor"?: number,"transaction_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debt_payment_splits_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debt_payment_splits_household_id_transaction_id_fkey"
      columns: ["household_id","transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"debts": {
                  Row: {
                    "auction_on": string | null,"created_at": string,"due_on": string | null,"emi_minor": number | null,"household_id": string,"id": string,"interest_rate_bps": number | null,"kind": Database["public"]['Enums']["debt_kind"],"lender": string | null,"name": string,"outstanding_minor": number,"pledged_asset_id": string | null,"principal_minor": number,"start_on": string,"status": Database["public"]['Enums']["debt_status"],"tenure_months": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auction_on"?: string | null,"created_at"?: string,"due_on"?: string | null,"emi_minor"?: number | null,"household_id"?: string,"id"?: string,"interest_rate_bps"?: number | null,"kind": Database["public"]['Enums']["debt_kind"],"lender"?: string | null,"name": string,"outstanding_minor"?: number,"pledged_asset_id"?: string | null,"principal_minor": number,"start_on"?: string,"status"?: Database["public"]['Enums']["debt_status"],"tenure_months"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "auction_on"?: string | null,"created_at"?: string,"due_on"?: string | null,"emi_minor"?: number | null,"household_id"?: string,"id"?: string,"interest_rate_bps"?: number | null,"kind"?: Database["public"]['Enums']["debt_kind"],"lender"?: string | null,"name"?: string,"outstanding_minor"?: number,"pledged_asset_id"?: string | null,"principal_minor"?: number,"start_on"?: string,"status"?: Database["public"]['Enums']["debt_status"],"tenure_months"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "debts_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "debts_household_id_pledged_asset_id_fkey"
      columns: ["household_id","pledged_asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "created_at": string,"debt_id": string | null,"household_id": string,"id": string,"name": string,"saved_minor": number,"status": Database["public"]['Enums']["goal_status"],"target_minor": number,"target_on": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"debt_id"?: string | null,"household_id"?: string,"id"?: string,"name": string,"saved_minor"?: number,"status"?: Database["public"]['Enums']["goal_status"],"target_minor": number,"target_on"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"debt_id"?: string | null,"household_id"?: string,"id"?: string,"name"?: string,"saved_minor"?: number,"status"?: Database["public"]['Enums']["goal_status"],"target_minor"?: number,"target_on"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goals_household_id_debt_id_fkey"
      columns: ["household_id","debt_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "goals_household_id_fkey"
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
                    "country_code": string,"created_at": string,"currency_code": string,"cycle_start_day": number,"deletion_requested_at": string | null,"fy_start_month": number,"id": string,"locale": string,"name": string,"timezone": string,"updated_at": string,"week_start": number
                  }
                  ComputedFields: never
                  Insert: {
                    "country_code"?: string,"created_at"?: string,"currency_code"?: string,"cycle_start_day"?: number,"deletion_requested_at"?: string | null,"fy_start_month"?: number,"id"?: string,"locale"?: string,"name": string,"timezone"?: string,"updated_at"?: string,"week_start"?: number
                  }
                  Update: {
                    "country_code"?: string,"created_at"?: string,"currency_code"?: string,"cycle_start_day"?: number,"deletion_requested_at"?: string | null,"fy_start_month"?: number,"id"?: string,"locale"?: string,"name"?: string,"timezone"?: string,"updated_at"?: string,"week_start"?: number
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
                    "app_lock": Database["public"]['Enums']["app_lock"],"compact_amounts": boolean,"created_at": string,"daily_nudge_time": string | null,"date_format": Database["public"]['Enums']["date_format"] | null,"default_payment_method": Database["public"]['Enums']["payment_method"],"default_wallet_id": string | null,"haptics": boolean,"hide_amounts": boolean,"household_id": string,"locale": string | null,"lock_after_minutes": number,"member_id": string,"notify_bills": boolean,"notify_daily_nudge": boolean,"notify_debt_dates": boolean,"notify_monthly_summary": boolean,"number_system": Database["public"]['Enums']["number_system"] | null,"quiet_hours_end": string | null,"quiet_hours_start": string | null,"start_screen": Database["public"]['Enums']["start_screen"],"theme": Database["public"]['Enums']["theme"],"time_format": Database["public"]['Enums']["time_format"] | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_lock"?: Database["public"]['Enums']["app_lock"],"compact_amounts"?: boolean,"created_at"?: string,"daily_nudge_time"?: string | null,"date_format"?: Database["public"]['Enums']["date_format"] | null,"default_payment_method"?: Database["public"]['Enums']["payment_method"],"default_wallet_id"?: string | null,"haptics"?: boolean,"hide_amounts"?: boolean,"household_id": string,"locale"?: string | null,"lock_after_minutes"?: number,"member_id": string,"notify_bills"?: boolean,"notify_daily_nudge"?: boolean,"notify_debt_dates"?: boolean,"notify_monthly_summary"?: boolean,"number_system"?: Database["public"]['Enums']["number_system"] | null,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"start_screen"?: Database["public"]['Enums']["start_screen"],"theme"?: Database["public"]['Enums']["theme"],"time_format"?: Database["public"]['Enums']["time_format"] | null,"updated_at"?: string
                  }
                  Update: {
                    "app_lock"?: Database["public"]['Enums']["app_lock"],"compact_amounts"?: boolean,"created_at"?: string,"daily_nudge_time"?: string | null,"date_format"?: Database["public"]['Enums']["date_format"] | null,"default_payment_method"?: Database["public"]['Enums']["payment_method"],"default_wallet_id"?: string | null,"haptics"?: boolean,"hide_amounts"?: boolean,"household_id"?: string,"locale"?: string | null,"lock_after_minutes"?: number,"member_id"?: string,"notify_bills"?: boolean,"notify_daily_nudge"?: boolean,"notify_debt_dates"?: boolean,"notify_monthly_summary"?: boolean,"number_system"?: Database["public"]['Enums']["number_system"] | null,"quiet_hours_end"?: string | null,"quiet_hours_start"?: string | null,"start_screen"?: Database["public"]['Enums']["start_screen"],"theme"?: Database["public"]['Enums']["theme"],"time_format"?: Database["public"]['Enums']["time_format"] | null,"updated_at"?: string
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
                },"notification_log": {
                  Row: {
                    "for_date": string,"household_id": string,"id": string,"kind": Database["public"]['Enums']["notification_kind"],"member_id": string,"ref_id": string | null,"sent_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "for_date": string,"household_id": string,"id"?: string,"kind": Database["public"]['Enums']["notification_kind"],"member_id": string,"ref_id"?: string | null,"sent_at"?: string
                  }
                  Update: {
                    "for_date"?: string,"household_id"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["notification_kind"],"member_id"?: string,"ref_id"?: string | null,"sent_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_log_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_log_household_id_member_id_fkey"
      columns: ["household_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    }
                  ]
                },"push_tokens": {
                  Row: {
                    "created_at": string,"expo_token": string,"household_id": string,"id": string,"last_seen_at": string,"member_id": string,"platform": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expo_token": string,"household_id"?: string,"id"?: string,"last_seen_at"?: string,"member_id"?: string,"platform"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"expo_token"?: string,"household_id"?: string,"id"?: string,"last_seen_at"?: string,"member_id"?: string,"platform"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_tokens_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "push_tokens_household_id_member_id_fkey"
      columns: ["household_id","member_id"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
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
      foreignKeyName: "transactions_bill_fkey"
      columns: ["household_id","bill_id"]
isOneToOne: false
      referencedRelation: "bills"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "transactions_debt_fkey"
      columns: ["household_id","debt_id"]
isOneToOne: false
      referencedRelation: "debts"
      referencedColumns: ["household_id","id"]
    },{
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
                },"wallet_balance_checks": {
                  Row: {
                    "actual_minor": number,"adjustment_transaction_id": string | null,"checked_on": string,"created_at": string,"created_by": string,"expected_minor": number,"household_id": string,"id": string,"resolution": Database["public"]['Enums']["balance_check_resolution"],"updated_at": string,"wallet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_minor": number,"adjustment_transaction_id"?: string | null,"checked_on": string,"created_at"?: string,"created_by"?: string,"expected_minor": number,"household_id"?: string,"id"?: string,"resolution"?: Database["public"]['Enums']["balance_check_resolution"],"updated_at"?: string,"wallet_id": string
                  }
                  Update: {
                    "actual_minor"?: number,"adjustment_transaction_id"?: string | null,"checked_on"?: string,"created_at"?: string,"created_by"?: string,"expected_minor"?: number,"household_id"?: string,"id"?: string,"resolution"?: Database["public"]['Enums']["balance_check_resolution"],"updated_at"?: string,"wallet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wallet_balance_checks_household_id_adjustment_transaction__fkey"
      columns: ["household_id","adjustment_transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "wallet_balance_checks_household_id_created_by_fkey"
      columns: ["household_id","created_by"]
isOneToOne: false
      referencedRelation: "members"
      referencedColumns: ["household_id","id"]
    },{
      foreignKeyName: "wallet_balance_checks_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wallet_balance_checks_household_id_wallet_id_fkey"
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
            "account_deletion_blocker":
{ Args: { "p_user_id": string }; Returns: string
                           },
"add_managed_member":
{ Args: { "p_display_name": string }; Returns: string
                           },
"adjust_balance_check":
{ Args: { "p_check_id": string }; Returns: string
                           },
"balance_check_gaps":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "actual_minor": number,"adjustment_transaction_id": string,"check_id": string,"checked_on": string,"expected_minor": number,"gap_minor": number,"member_id": string,"resolution": Database["public"]['Enums']["balance_check_resolution"],"wallet_id": string,"wallet_name": string
            }[]
                           },
"budget_vs_actual":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "actual_minor": number,"category_id": string,"category_name": string,"group_key": string,"icon": string,"limit_minor": number,"pct_used": number,"remaining_minor": number
            }[]
                           },
"cancel_household_deletion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"cashflow_series":
{ Args: { "p_cycle_start_day"?: number,"p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "everyday_expense_minor": number,"expense_minor": number,"fixed_expense_minor": number,"income_minor": number,"month": string,"net_minor": number
            }[]
                           },
"category_breakdown":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "amount_minor": number,"category_id": string,"category_name": string,"group_key": string,"icon": string,"kind": Database["public"]['Enums']["category_kind"],"share_pct": number,"txn_count": number
            }[]
                           },
"category_usage_counts":
{ Args: { "p_member_id"?: string,"p_since"?: string }; Returns: {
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
"debt_outstanding_series":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "debt_id": string,"debt_name": string,"month": string,"outstanding_minor": number
            }[]
                           },
"debt_progress":
{ Args: Record<PropertyKey, never>; Returns: {
              "auction_on": string,"days_to_auction": number,"debt_id": string,"due_on": string,"emi_minor": number,"est_payoff_on": string,"interest_paid_fy_minor": number,"interest_paid_total_minor": number,"interest_rate_bps": number,"kind": Database["public"]['Enums']["debt_kind"],"lender": string,"name": string,"outstanding_minor": number,"paid_minor": number,"paid_pct": number,"pledged_asset_id": string,"pledged_asset_name": string,"principal_minor": number,"remaining_months": number,"start_on": string,"status": Database["public"]['Enums']["debt_status"],"tenure_months": number
            }[]
                           },
"export_household":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"goal_progress":
{ Args: Record<PropertyKey, never>; Returns: {
              "days_left": number,"debt_id": string,"goal_id": string,"is_reached": boolean,"monthly_needed_minor": number,"name": string,"pct": number,"remaining_minor": number,"saved_minor": number,"status": Database["public"]['Enums']["goal_status"],"target_minor": number,"target_on": string
            }[]
                           },
"income_by_source":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "amount_minor": number,"avg_monthly_minor": number,"category_id": string,"category_name": string,"max_monthly_minor": number,"min_monthly_minor": number,"month": string,"txn_count": number
            }[]
                           },
"join_household":
{ Args: { "p_code": string,"p_display_name": string }; Returns: string
                           },
"mark_bill_paid":
{ Args: { "p_amount_minor"?: number,"p_bill_id": string,"p_interest_minor"?: number,"p_note"?: string,"p_occurred_on"?: string,"p_principal_minor"?: number,"p_transaction_id"?: string,"p_wallet_id"?: string }; Returns: {
              "is_active": boolean,"next_due_on": string,"transaction_id": string
            }[]
                           },
"member_breakdown":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "color": string,"display_name": string,"expense_minor": number,"income_minor": number,"member_id": string,"top_category_id": string,"top_category_name": string
            }[]
                           },
"member_category_matrix":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "amount_minor": number,"category_id": string,"category_name": string,"display_name": string,"kind": Database["public"]['Enums']["category_kind"],"member_id": string,"txn_count": number
            }[]
                           },
"my_account_deletion_blocker":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"net_worth_series":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "assets_minor": number,"debts_minor": number,"gold_minor": number,"investment_minor": number,"month": string,"net_minor": number,"other_minor": number,"property_minor": number,"savings_minor": number,"vehicle_minor": number
            }[]
                           },
"period_summary":
{ Args: { "p_from": string,"p_member_ids"?: (string)[],"p_to": string,"p_wallet_ids"?: (string)[] }; Returns: {
              "expense_minor": number,"income_minor": number,"net_minor": number,"transfer_count": number,"transfers_minor": number,"txn_count": number
            }[]
                           },
"pivot_year":
{ Args: { "p_fy_start": string }; Returns: {
              "avg_minor": number,"category_id": string,"category_name": string,"group_key": string,"kind": Database["public"]['Enums']["category_kind"],"month_totals": (number)[],"total_minor": number
            }[]
                           },
"record_balance_check":
{ Args: { "p_actual_minor": number,"p_checked_on": string,"p_wallet_id": string }; Returns: {
              "actual_minor": number,"check_id": string,"expected_minor": number,"gap_minor": number
            }[]
                           },
"record_debt_payment":
{ Args: { "p_amount_minor": number,"p_debt_id": string,"p_interest_minor": number,"p_note"?: string,"p_occurred_on"?: string,"p_principal_minor": number,"p_transaction_id"?: string,"p_wallet_id": string }; Returns: string
                           },
"register_push_token":
{ Args: { "p_expo_token": string,"p_platform"?: string }; Returns: string
                           },
"reminder_month_totals":
{ Args: { "p_from": string,"p_household_id": string,"p_to": string }; Returns: {
              "expense_minor": number,"income_minor": number
            }[]
                           },
"request_household_deletion":
{ Args: { "p_confirm_name": string }; Returns: string
                           },
"upcoming_bills":
{ Args: { "p_days"?: number }; Returns: {
              "amount_minor": number,"category_id": string,"days_left": number,"debt_id": string,"due_on": string,"is_amount_variable": boolean,"item_id": string,"item_kind": string,"name": string,"remind_days_before": number,"wallet_id": string
            }[]
                           },
"update_gold_rate":
{ Args: { "p_rate_22k"?: number,"p_rate_24k"?: number }; Returns: number
                           },
"wallet_balances":
{ Args: { "p_on"?: string }; Returns: {
              "balance_minor": number,"is_archived": boolean,"kind": Database["public"]['Enums']["wallet_kind"],"member_id": string,"name": string,"opening_balance_minor": number,"wallet_id": string
            }[]
                           }
          }
          Enums: {
            "app_lock": "none"|"biometric"|"pin","asset_kind": "property"|"gold"|"savings"|"investment"|"vehicle"|"other","asset_status": "held"|"pledged"|"sold","balance_check_resolution": "none"|"adjusted","bill_frequency": "monthly"|"bimonthly"|"quarterly"|"yearly"|"once","category_kind": "income"|"expense","date_format": "DMY_SLASH"|"DMY_DASH"|"D_MON_Y"|"MDY_SLASH"|"YMD_ISO","debt_kind": "home_loan"|"gold_loan"|"personal_loan"|"emi"|"friend"|"other","debt_status": "active"|"closed","goal_status": "active"|"achieved"|"archived","gold_unit": "gram"|"sovereign"|"tola","member_role": "admin"|"member","notification_kind": "daily_nudge"|"bill_due"|"debt_due"|"auction_warning"|"monthly_summary","number_system": "indian"|"international","payment_method": "upi"|"cash"|"card"|"bank_transfer"|"other","personal_spend_visibility": "everyone"|"admins"|"self","start_screen": "home"|"add"|"history","theme": "system"|"light"|"dark","time_format": "h12"|"h24","txn_kind": "income"|"expense"|"transfer","wallet_kind": "cash"|"bank"|"card"|"other"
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
            "app_lock": ["none", "biometric", "pin"],"asset_kind": ["property", "gold", "savings", "investment", "vehicle", "other"],"asset_status": ["held", "pledged", "sold"],"balance_check_resolution": ["none", "adjusted"],"bill_frequency": ["monthly", "bimonthly", "quarterly", "yearly", "once"],"category_kind": ["income", "expense"],"date_format": ["DMY_SLASH", "DMY_DASH", "D_MON_Y", "MDY_SLASH", "YMD_ISO"],"debt_kind": ["home_loan", "gold_loan", "personal_loan", "emi", "friend", "other"],"debt_status": ["active", "closed"],"goal_status": ["active", "achieved", "archived"],"gold_unit": ["gram", "sovereign", "tola"],"member_role": ["admin", "member"],"notification_kind": ["daily_nudge", "bill_due", "debt_due", "auction_warning", "monthly_summary"],"number_system": ["indian", "international"],"payment_method": ["upi", "cash", "card", "bank_transfer", "other"],"personal_spend_visibility": ["everyone", "admins", "self"],"start_screen": ["home", "add", "history"],"theme": ["system", "light", "dark"],"time_format": ["h12", "h24"],"txn_kind": ["income", "expense", "transfer"],"wallet_kind": ["cash", "bank", "card", "other"]
          }
        }
} as const
