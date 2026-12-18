import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders.tsx";
import RegisterPage from "./RegisterPage.tsx";

describe("RegisterPage", () => {
  it("auto-fills the first participant id and derives the set order", async () => {
    renderWithProviders(<RegisterPage />);
    await waitFor(() =>
      expect(screen.getByLabelText("Participant ID")).toHaveValue("P001"),
    );
    expect(screen.getByText("A->B")).toBeInTheDocument();
  });

  it("blocks submission and shows an error when consent is incomplete", async () => {
    const { store } = renderWithProviders(<RegisterPage />);
    await waitFor(() =>
      expect(screen.getByLabelText("Participant ID")).toHaveValue("P001"),
    );

    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Jane Doe" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    expect(
      await screen.findByText("All four consent items must be checked."),
    ).toBeInTheDocument();
    expect(await store.listParticipants()).toHaveLength(0);
  });

  it("creates a participant and a separate contact on successful submission", async () => {
    const { store } = renderWithProviders(<RegisterPage />);
    await waitFor(() =>
      expect(screen.getByLabelText("Participant ID")).toHaveValue("P001"),
    );

    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Jane Doe" },
    });
    for (const label of [
      "I understand the tasks, foreseeable risks, data collection and intended use of my information.",
      "I understand that my participation is voluntary and I may stop without penalty.",
      "I confirm that I am at least 18 years old and voluntarily agree to participate in this course project evaluation.",
    ]) {
      fireEvent.click(screen.getByLabelText(label, { exact: false }));
    }
    fireEvent.click(
      screen.getByLabelText(
        /I have read or had explained to me the information/,
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Start" }));

    await waitFor(async () => {
      const participant = await store.getParticipant("P001");
      expect(participant).toBeTruthy();
      expect(participant?.condition).toBe("cards");
      expect(participant?.setOrder).toBe("A->B");
    });

    const contact = await store.getContact("P001");
    expect(contact?.fullName).toBe("Jane Doe");
  });
});
