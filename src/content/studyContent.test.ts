// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forms, testSets } from "./studyContent.ts";

const testSetsDoc = readFileSync("docs/study/TEST_SETS.md", "utf8");
const formsDoc = readFileSync("docs/study/QUESTIONNAIRES.md", "utf8");

describe("test sets shown in the app", () => {
  it("match the reviewed study document word for word", () => {
    for (const items of Object.values(testSets)) {
      expect(items).toHaveLength(8);
      for (const item of items) {
        const sentences = item.sentences.map((s) => `${s.n}. ${s.text}`);
        expect(testSetsDoc).toContain(
          `**${item.id}** — Prompt: *"${item.prompt}"*\n${sentences.join("\n")}\n`,
        );
      }
    }
  });

  it("do not give away the answers", () => {
    expect(Object.keys(testSets.A[0]).sort()).toEqual(["id", "prompt", "sentences"]);
  });
});

describe("questionnaires shown in the app", () => {
  it("use the wording of the study document", () => {
    for (const form of Object.values(forms)) {
      for (const question of form.questions) {
        expect(formsDoc).toContain(question.label);
        if (question.type === "choice") {
          for (const option of question.options) {
            expect(formsDoc).toContain(`☐ ${option}`);
          }
        }
        if (question.type === "slider") {
          expect(formsDoc).toContain(
            `| ${question.name} | ${question.label} | ${question.low} | ${question.high} |`,
          );
        }
      }
    }
  });
});
