import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Participant } from "../data/types.ts";
import RegisteredNotice from "./RegisteredNotice.tsx";

function show(participant: Pick<Participant, "id" | "condition" | "setOrder">) {
  render(
    <MemoryRouter>
      <RegisteredNotice
        participant={{ isDemo: false, ...participant } as Participant}
      />
    </MemoryRouter>,
  );
}

describe("RegisteredNotice", () => {
  it("sends a cards participant to the scanner", () => {
    show({ id: "P005", condition: "cards", setOrder: "A->B" });
    expect(screen.getByRole("heading", { name: "P005" })).toBeInTheDocument();
    expect(screen.getByText(/first test \(Set A\)/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the QR scanner" })).toHaveAttribute(
      "href",
      "/p/P005/scan",
    );
  });

  it("sends a sheet participant to the information sheet", () => {
    show({ id: "P006", condition: "sheet", setOrder: "B->A" });
    expect(screen.getByText(/first test \(Set B\)/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open the information sheet" }),
    ).toHaveAttribute("href", "/p/P006/sheet");
  });
});
