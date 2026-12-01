import en from "@home-money/backend/i18n/en.json";
import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "../lib/i18n";
import Index from "../app/index";

const initialMetrics = {
  frame: { x: 0, y: 0, width: 360, height: 640 },
  insets: { top: 24, left: 0, right: 0, bottom: 0 },
};

describe("hello screen", () => {
  it("renders the translated title and body", async () => {
    await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <Index />
      </SafeAreaProvider>,
    );
    expect(screen.getByText(en.hello.title)).toBeTruthy();
    expect(screen.getByText(en.hello.body)).toBeTruthy();
  });
});
