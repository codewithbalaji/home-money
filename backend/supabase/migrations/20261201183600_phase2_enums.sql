-- Phase 2/3 enums. Enums only ever grow (alter type ... add value).

create type public.bill_frequency as enum ('monthly', 'bimonthly', 'quarterly', 'yearly', 'once');
create type public.debt_kind as enum ('home_loan', 'gold_loan', 'personal_loan', 'emi', 'friend', 'other');
create type public.debt_status as enum ('active', 'closed');
create type public.asset_kind as enum ('property', 'gold', 'savings', 'investment', 'vehicle', 'other');
create type public.asset_status as enum ('held', 'pledged', 'sold');
create type public.balance_check_resolution as enum ('none', 'adjusted');
create type public.goal_status as enum ('active', 'achieved', 'archived');
create type public.notification_kind as enum (
  'daily_nudge', 'bill_due', 'debt_due', 'auction_warning', 'monthly_summary');
