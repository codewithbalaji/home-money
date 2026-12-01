import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";
import { Sheet } from "../../components/sheet";
import { PinPad } from "./lock-screen";
import { isValidPin } from "./state";

/** Choose a PIN: enter it, then enter it again. `onDone` gets the confirmed PIN. */
export function PinSetupSheet({
  visible,
  onClose,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  onDone: (pin: string) => void;
}) {
  const { t } = useTranslation();
  const [first, setFirst] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [mismatch, setMismatch] = useState(false);

  useEffect(() => {
    if (!visible) {
      setFirst(null);
      setValue("");
      setMismatch(false);
    }
  }, [visible]);

  const submit = () => {
    if (!isValidPin(value)) return;
    if (first === null) {
      setFirst(value);
      setValue("");
      setMismatch(false);
    } else if (first === value) {
      onDone(value);
    } else {
      setFirst(null);
      setValue("");
      setMismatch(true);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={
        first === null ? t("mobileNotify.lock.setPinTitle") : t("mobileNotify.lock.confirmPinTitle")
      }
    >
      <Text className="mb-4 font-sans text-small text-text-muted">
        {first === null ? t("mobileNotify.lock.setPinHint") : t("mobileNotify.lock.confirmPinHint")}
      </Text>
      <PinPad value={value} onChange={setValue} onSubmit={submit} />
      {mismatch ? (
        <Text accessibilityRole="alert" className="mt-3 font-sans text-small text-danger">
          {t("mobileNotify.lock.pinMismatch")}
        </Text>
      ) : null}
    </Sheet>
  );
}
