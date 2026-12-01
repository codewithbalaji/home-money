import { cn } from "@/lib/utils";

export interface MemberAvatarProps {
  name: string;
  /** Chosen emoji (user content). Falls back to the first letter of the name. */
  emoji?: string | null;
  size?: 24 | 32 | 40;
  className?: string;
}

const SIZES = {
  24: "size-6 text-caption",
  32: "size-8 text-small",
  40: "size-10 text-base",
} as const;

/** Decorative: the member's name is always shown nearby. */
export function MemberAvatar({ name, emoji, size = 32, className }: MemberAvatarProps) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-muted font-medium text-text",
        SIZES[size],
        className,
      )}
    >
      {emoji || initial}
    </span>
  );
}
