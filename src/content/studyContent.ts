import questionnairesRaw from "../../content/questionnaires.json";
import testSetsRaw from "../../content/test_sets.json";
import type { FormId, TestSetId } from "../data/types.ts";
import type { AiSentence } from "./scenarios.ts";

export interface TestItem {
  id: string;
  prompt: string;
  sentences: AiSentence[];
}

export type FormQuestion =
  | {
      id: string;
      type: "choice";
      label: string;
      options: string[];
      /** Choosing this option opens a free-text field. */
      textFor?: string;
    }
  | { id: string; type: "text"; label: string }
  | { id: string; type: "likert"; label: string }
  | {
      id: string;
      type: "slider";
      name: string;
      label: string;
      low: string;
      high: string;
    };

export interface FormContent {
  title: string;
  intro: string;
  questions: FormQuestion[];
}

export const testSets = testSetsRaw.sets as Record<TestSetId, TestItem[]>;

export const forms: Record<FormId, FormContent> = {
  info: questionnairesRaw.info as FormContent,
  sus: questionnairesRaw.sus as FormContent,
  tlx: questionnairesRaw.tlx as FormContent,
};
