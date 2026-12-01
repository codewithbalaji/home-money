import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { minutesToTime, timeToMinutes } from "../../lib/settings-screens/options";
import { Row } from "./list";

function toDate(min: number): Date {
  const d = new Date();
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

/** Row that opens the native time picker; value is a Postgres `time` string ("21:00:00"). */
export function TimeRow({
  label,
  value,
  display,
  onChange,
  last,
  disabled,
  testID,
}: {
  label: string;
  value: string | null;
  /** Pre-formatted value shown on the right (member's time format). */
  display: string;
  onChange: (time: string) => void;
  last?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const minutes = timeToMinutes(value) ?? 21 * 60;
  return (
    <>
      <Row
        label={label}
        value={display}
        onPress={() => setOpen(true)}
        last={last}
        disabled={disabled}
        testID={testID}
      />
      {open ? (
        <DateTimePicker
          mode="time"
          value={toDate(minutes)}
          onChange={(event, date) => {
            setOpen(false);
            if (event.type === "set" && date) {
              onChange(minutesToTime(date.getHours() * 60 + date.getMinutes()));
            }
          }}
        />
      ) : null}
    </>
  );
}
