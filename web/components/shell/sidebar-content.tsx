import { getTranslations } from "next-intl/server";

import { MAIN_NAV, SETTINGS_NAV } from "./nav-items";
import { NavLink } from "./nav-link";
import { UserMenuLazy } from "./user-menu-lazy";

/** Shared by the desktop sidebar and the mobile drawer. */
export async function SidebarContent({ userLabel }: { userLabel: string }) {
  const [app, nav] = await Promise.all([getTranslations("app"), getTranslations("webNav")]);
  return (
    <div className="flex h-full flex-col gap-4">
      <p className="px-3 pt-1 text-section font-semibold text-primary">{app("name")}</p>
      <nav aria-label={nav("main")} className="flex flex-1 flex-col gap-1">
        {MAIN_NAV.map((item) => (
          <NavLink key={item.key} navKey={item.key} />
        ))}
      </nav>
      <div className="flex flex-col gap-1">
        <NavLink navKey={SETTINGS_NAV.key} />
        <UserMenuLazy label={userLabel} />
      </div>
    </div>
  );
}
