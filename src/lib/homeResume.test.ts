import { describe, expect, it } from "vitest";
import { resumeStatusLabel } from "./homeResume.ts";

describe("resumeStatusLabel", () => {
  it("shows scenario progress", () => {
    expect(resumeStatusLabel({ isDemo: false }, 3)).toBe("Scenarios: 3/8");
  });

  it("shows the current step outside the learning activity", () => {
    expect(resumeStatusLabel({ isDemo: false }, 0, "pre")).toBe("First reading test");
    expect(resumeStatusLabel({ isDemo: false }, 0, "done")).toBe("Finished");
  });

  it("always shows card progress for a demo participant", () => {
    expect(resumeStatusLabel({ isDemo: true }, 2, "info")).toBe("Scenarios: 2/8");
  });
});
