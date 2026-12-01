import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HelloCard } from "@/components/hello-card";

describe("HelloCard", () => {
  it("renders the title as a level-1 heading with body text", () => {
    render(<HelloCard title="Home Money" body="Setup is working." />);
    expect(screen.getByRole("heading", { level: 1, name: "Home Money" })).toBeInTheDocument();
    expect(screen.getByText("Setup is working.")).toBeInTheDocument();
  });
});
