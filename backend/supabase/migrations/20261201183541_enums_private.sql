-- Foundations: private schema, updated_at trigger, enums.
-- Spec: docs/DATA_MODEL.md. Enums only ever grow (alter type ... add value).

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create type public.member_role as enum ('admin', 'member');
create type public.wallet_kind as enum ('cash', 'bank', 'card', 'other');
create type public.category_kind as enum ('income', 'expense');
create type public.txn_kind as enum ('income', 'expense', 'transfer');
create type public.payment_method as enum ('upi', 'cash', 'card', 'bank_transfer', 'other');
create type public.date_format as enum ('DMY_SLASH', 'DMY_DASH', 'D_MON_Y', 'MDY_SLASH', 'YMD_ISO');
create type public.time_format as enum ('h12', 'h24');
create type public.number_system as enum ('indian', 'international');
create type public.theme as enum ('system', 'light', 'dark');
create type public.start_screen as enum ('home', 'add', 'history');
create type public.app_lock as enum ('none', 'biometric', 'pin');
create type public.personal_spend_visibility as enum ('everyone', 'admins', 'self');
create type public.gold_unit as enum ('gram', 'sovereign', 'tola');
