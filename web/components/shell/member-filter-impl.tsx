"use client";

import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { filterParsers } from "@/lib/search-params";

import type { MemberOption } from "./member-filter";

const ALL = "all";

/** Member filter in `?member=<id>`; absent = everyone. Options come from the page (server-fetched). */
export default function MemberFilterImpl({ members }: { members: MemberOption[] }) {
  const t = useTranslations("webShell");
  const [member, setMember] = useQueryState(
    "member",
    filterParsers.member.withOptions({ shallow: false }),
  );
  return (
    <Select value={member ?? ALL} onValueChange={(v) => setMember(v === ALL ? null : v)}>
      <SelectTrigger aria-label={t("memberFilter")} className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("allMembers")}</SelectItem>
        {members.map((m) => (
          <SelectItem key={m.id} value={m.id}>
            {m.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
