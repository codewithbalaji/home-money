import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, Text } from "react-native";

export interface MemberOption {
  id: string;
  name: string;
}

/** "All" + one chip per member; the selected id filters every Report tab. */
export function MemberChips({
  members,
  value,
  onChange,
}: {
  members: MemberOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const options = [{ id: "all", name: t("mobileReports.member.all") }, ...members];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t("mobileReports.member.filter")}
      contentContainerClassName="gap-2"
    >
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <Pressable
            key={o.id}
            testID={`member-chip-${o.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(o.id)}
            className={`min-h-10 justify-center rounded-full border px-4 ${
              selected ? "border-primary bg-primary-soft" : "border-border bg-surface"
            }`}
          >
            <Text
              className={`text-small ${selected ? "font-inter-semibold text-text" : "font-inter-medium text-text-muted"}`}
            >
              {o.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
