import type { ReactNode } from "react";

export interface PageHeaderProps {
  title: string;
  /** `<MemberFilter />` */
  memberFilter?: ReactNode;
  /** `<PeriodPicker />` */
  periodPicker?: ReactNode;
  /** Secondary actions, e.g. "Export CSV". */
  actions?: ReactNode;
  /** `<AddButton />` - the one primary action. */
  add?: ReactNode;
}

/** Title left; only the controls a page actually uses on the right (wraps under the title on phones). */
export function PageHeader({ title, memberFilter, periodPicker, actions, add }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <h1 className="text-page font-semibold">{title}</h1>
      <div className="flex flex-wrap items-center gap-2">
        {memberFilter}
        {periodPicker}
        {actions}
        {add}
      </div>
    </div>
  );
}
