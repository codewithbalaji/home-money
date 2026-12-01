import { CircleEllipsis } from "lucide-react-native";
import { iconByName } from "../lib/icons";
import { moveCategory } from "../lib/settings-screens/categories-order";
import {
  CATEGORY_ICON_NAMES,
  displayTime,
  minutesToTime,
  timeToMinutes,
} from "../lib/settings-screens/options";

const list = [
  { id: "a", sortOrder: 0 },
  { id: "b", sortOrder: 1 },
  { id: "c", sortOrder: 2 },
];

describe("moveCategory", () => {
  it("swaps with the neighbour below", () => {
    expect(moveCategory(list, "a", "down")).toEqual([
      { id: "b", sortOrder: 0 },
      { id: "a", sortOrder: 1 },
    ]);
  });
  it("swaps with the neighbour above", () => {
    expect(moveCategory(list, "c", "up")).toEqual([
      { id: "c", sortOrder: 1 },
      { id: "b", sortOrder: 2 },
    ]);
  });
  it("does nothing at the edges or for unknown ids", () => {
    expect(moveCategory(list, "a", "up")).toEqual([]);
    expect(moveCategory(list, "c", "down")).toEqual([]);
    expect(moveCategory(list, "zzz", "up")).toEqual([]);
  });
  it("renumbers when stored orders tie", () => {
    const tied = [
      { id: "a", sortOrder: 5 },
      { id: "b", sortOrder: 5 },
      { id: "c", sortOrder: 5 },
    ];
    const updates = moveCategory(tied, "c", "up");
    const order = new Map(tied.map((c) => [c.id, c.sortOrder]));
    for (const u of updates) order.set(u.id, u.sortOrder);
    expect(order.get("c")).toBeLessThan(order.get("b") as number);
  });
});

describe("category icon set", () => {
  it("every curated icon renders (none falls back)", () => {
    for (const name of CATEGORY_ICON_NAMES) expect(iconByName(name)).not.toBe(CircleEllipsis);
  });
});

describe("time helpers", () => {
  it("round-trips Postgres time strings", () => {
    expect(timeToMinutes("21:30:00")).toBe(1290);
    expect(minutesToTime(1290)).toBe("21:30:00");
    expect(timeToMinutes(null)).toBeNull();
  });
  it("formats per 12h / 24h", () => {
    expect(displayTime("21:00:00", "12h")).toBe("9:00 PM");
    expect(displayTime("00:05:00", "12h")).toBe("12:05 AM");
    expect(displayTime("21:00:00", "24h")).toBe("21:00");
  });
});
