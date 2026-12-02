import type { CategoryColorToken } from "@home-money/backend/design";
import type { TxKind } from "@home-money/backend/money";

import { AmountText } from "@/components/amount-text";
import { CategoryIcon } from "@/components/category-icon";
import { MemberAvatar } from "@/components/member-avatar";
import { cn } from "@/lib/utils";

export interface TransactionRowProps {
  categoryName: string;
  categoryIcon?: string | null;
  categoryColor?: CategoryColorToken;
  note?: string | null;
  memberName: string;
  memberEmoji?: string | null;
  walletName?: string | null;
  amountMinor: bigint | number;
  kind: TxKind;
  className?: string;
}

/** List-style row (mobile-friendly, used in Overview "Recent"). Tables build their own cells. */
export function TransactionRow(props: TransactionRowProps) {
  const { categoryName, note, memberName, walletName, amountMinor, kind } = props;
  return (
    <div className={cn("flex min-h-14 items-center gap-3 py-2", props.className)}>
      <CategoryIcon name={props.categoryIcon} color={props.categoryColor} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-base font-medium">{categoryName}</span>
        <span className="truncate text-small text-text-muted">
          {note}
          <span className="sm:hidden">
            {note ? " · " : ""}
            {memberName}
          </span>
        </span>
      </div>
      <div className="hidden min-w-0 items-center gap-2 text-small text-text-muted sm:flex">
        <MemberAvatar name={memberName} emoji={props.memberEmoji} size={24} />
        <span className="truncate">{memberName}</span>
        {walletName ? <span className="truncate">{walletName}</span> : null}
      </div>
      <AmountText minor={amountMinor} kind={kind} className="text-right" />
    </div>
  );
}
