import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { KeyboardTypeOptions } from "react-native";
import { View } from "react-native";
import { Button } from "../button";
import { Sheet } from "../sheet";
import { TextField } from "../text-field";
import { Row } from "./list";

/** Sheet with one text field and a Save button. `validate` returns an error message or null. */
export function EditSheet({
  visible,
  title,
  label,
  initial,
  onSave,
  onClose,
  keyboardType,
  validate,
  allowEmpty,
  placeholder,
}: {
  visible: boolean;
  title: string;
  label: string;
  initial: string;
  onSave: (value: string) => void;
  onClose: () => void;
  keyboardType?: KeyboardTypeOptions;
  validate?: (value: string) => string | null;
  allowEmpty?: boolean;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (visible) {
      setValue(initial);
      setError(null);
    }
  }, [visible, initial]);

  const submit = () => {
    const v = value.trim();
    if (!v && !allowEmpty) return setError(t("mobileSettings.common.required"));
    const problem = validate ? validate(v) : null;
    if (problem) return setError(problem);
    onSave(v);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View className="gap-4">
        <TextField
          label={label}
          value={value}
          onChangeText={(v) => {
            setValue(v);
            setError(null);
          }}
          error={error ?? undefined}
          keyboardType={keyboardType ?? "default"}
          placeholder={placeholder}
          autoFocus
          onSubmitEditing={submit}
        />
        <Button label={t("mobile.common.save")} onPress={submit} />
      </View>
    </Sheet>
  );
}

/** Settings row that edits a single text/number value in a sheet. */
export function EditRow({
  label,
  value,
  display,
  onSave,
  keyboardType,
  validate,
  allowEmpty,
  disabled,
  hint,
  last,
  testID,
}: {
  label: string;
  value: string;
  display?: string;
  onSave: (v: string) => void;
  keyboardType?: KeyboardTypeOptions;
  validate?: (v: string) => string | null;
  allowEmpty?: boolean;
  disabled?: boolean;
  hint?: string;
  last?: boolean;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row
        label={label}
        value={display ?? value}
        hint={hint}
        disabled={disabled}
        onPress={() => setOpen(true)}
        last={last}
        testID={testID}
      />
      <EditSheet
        visible={open}
        title={label}
        label={label}
        initial={value}
        onSave={onSave}
        onClose={() => setOpen(false)}
        {...(keyboardType ? { keyboardType } : {})}
        {...(validate ? { validate } : {})}
        {...(allowEmpty ? { allowEmpty } : {})}
      />
    </>
  );
}
