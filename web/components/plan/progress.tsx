import { cn } from "@/lib/utils";

/** Plain-HTML progress bar. Colour is a hint only: the label next to it carries the meaning. */
export function ProgressBar({
  pct,
  label,
  tone = "primary",
}: {
  pct: number;
  label: string;
  tone?: "primary" | "warning" | "danger" | "outflow";
}) {
  const width = Math.min(100, Math.max(pct > 0 ? 2 : 0, Math.round(pct)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, Math.round(pct))}
      className="h-2 rounded-sm bg-muted"
    >
      <div
        className={cn(
          "h-2 rounded-sm",
          tone === "primary" && "bg-primary",
          tone === "warning" && "bg-warning",
          tone === "danger" && "bg-danger",
          tone === "outflow" && "bg-outflow",
        )}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
