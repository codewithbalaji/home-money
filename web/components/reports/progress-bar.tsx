import { cn } from "@/lib/utils";

/** Flat horizontal meter. Colour is a token; callers always print the number/state as text too. */
export function ProgressBar({
  pct,
  tone = "primary",
  label,
}: {
  pct: number;
  tone?: "primary" | "warning" | "danger";
  label: string;
}) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(w)}
      className="h-2 w-full min-w-20 overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn(
          "h-full rounded-full",
          tone === "danger" ? "bg-danger" : tone === "warning" ? "bg-warning" : "bg-primary",
        )}
        style={{ width: `${w}%` }}
      />
    </div>
  );
}
