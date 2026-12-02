"use client";

import { useEffect, useId, useState } from "react";

import { controlClass, NativeSelect } from "./form-bits";

function supported(key: "timeZone" | "currency"): string[] {
  try {
    return Intl.supportedValuesOf(key);
  } catch {
    return [];
  }
}

/** Searchable timezone input (native datalist, options filled after mount to avoid hydration drift). */
export function TimezoneInput({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const listId = useId();
  const [zones, setZones] = useState<string[]>([]);
  useEffect(() => setZones(supported("timeZone")), []);
  return (
    <>
      <input
        id={id}
        list={listId}
        value={value}
        disabled={disabled}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value)}
        className={controlClass}
      />
      <datalist id={listId}>
        {zones.map((z) => (
          <option key={z} value={z} />
        ))}
      </datalist>
    </>
  );
}

export function CurrencySelect({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const [codes, setCodes] = useState<string[]>([]);
  useEffect(() => setCodes(supported("currency")), []);
  const all = Array.from(new Set([value, ...codes])).sort();
  return (
    <NativeSelect
      id={id}
      value={value}
      onChange={onChange}
      disabled={disabled}
      describedBy={describedBy}
      invalid={invalid}
      options={all.map((c) => ({ value: c, label: c }))}
    />
  );
}

export function isKnownTimezone(tz: string): boolean {
  const zones = supported("timeZone");
  if (zones.length === 0) return tz.length > 0;
  if (zones.includes(tz)) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
