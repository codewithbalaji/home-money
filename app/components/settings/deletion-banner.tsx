import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useSettings } from "../../lib/settings";
import { deletionDate } from "../../lib/settings-screens/account";
import { settingsErrorKey } from "../../lib/settings-screens/errors";
import { useCancelHouseholdDeletion, useMyContext } from "../../lib/settings-screens/hooks";
import { Button } from "../button";
import { useToast } from "../toast";

/** Shown on Home and Settings while the household is scheduled for deletion; admins can cancel. */
export function DeletionBanner() {
  const { t } = useTranslation();
  const context = useMyContext().data;
  const settings = useSettings();
  const toast = useToast();
  const cancel = useCancelHouseholdDeletion();
  const requestedAt = context?.deletionRequestedAt;
  if (!requestedAt) return null;
  const isAdmin = context?.member.role === "admin";
  return (
    <View
      accessibilityRole="alert"
      testID="deletion-banner"
      className="gap-3 rounded-card border border-danger bg-surface p-4"
    >
      <Text className="font-inter-medium text-body text-text">
        {t("mobileP4.householdDeletion.pending", {
          date: settings.date(deletionDate(requestedAt) as never),
        })}
      </Text>
      {isAdmin ? (
        <Button
          variant="secondary"
          label={t("mobileP4.householdDeletion.cancel")}
          loading={cancel.isPending}
          onPress={() =>
            cancel.mutate(undefined, {
              onSuccess: () => toast.show({ message: t("mobileP4.householdDeletion.cancelled") }),
              onError: (e) => toast.show({ message: t(settingsErrorKey(e)) }),
            })
          }
        />
      ) : null}
    </View>
  );
}
