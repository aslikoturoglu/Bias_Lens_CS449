import { useState } from "react";
import type { ConsentState } from "../data/types.ts";
import ConsentFormViewer from "./ConsentFormViewer.tsx";
import Modal from "./Modal.tsx";

export type ConsentKey = Exclude<keyof ConsentState, "at">;
export type ConsentAnswers = Record<ConsentKey, boolean>;

const CONSENT_ITEMS: { key: ConsentKey; label: string; showReadLink?: boolean }[] = [
  {
    key: "informed",
    label:
      "I have read or had explained to me the information above and had the opportunity to ask questions.",
    showReadLink: true,
  },
  {
    key: "risksData",
    label:
      "I understand the tasks, foreseeable risks, data collection and intended use of my information.",
  },
  {
    key: "voluntary",
    label:
      "I understand that my participation is voluntary and I may stop without penalty.",
  },
  {
    key: "adult",
    label:
      "I confirm that I am at least 18 years old and voluntarily agree to participate in this course project evaluation.",
  },
];

/** The four consent boxes plus the full form, shared by both sign-up pages. */
export default function ConsentChecklist({
  value,
  onChange,
  showError,
}: {
  value: ConsentAnswers;
  onChange: (value: ConsentAnswers) => void;
  showError: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const complete = CONSENT_ITEMS.every((item) => value[item.key]);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-slate-900">Consent</span>
      {CONSENT_ITEMS.map((item) => (
        <div
          key={item.key}
          className="flex min-h-11 flex-col gap-1 rounded-md border border-slate-200 p-3"
        >
          <div className="flex items-start gap-3">
            <input
              id={`consent-${item.key}`}
              type="checkbox"
              checked={value[item.key]}
              onChange={(e) =>
                onChange({ ...value, [item.key]: e.target.checked })
              }
              className="mt-0.5 h-5 w-5 shrink-0"
            />
            <label
              htmlFor={`consent-${item.key}`}
              className="text-sm text-slate-700"
            >
              {item.label}
            </label>
          </div>
          {item.showReadLink && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="ml-8 min-h-11 w-fit text-left text-sm font-semibold text-sky-700 underline underline-offset-2"
            >
              Read the full consent form
            </button>
          )}
        </div>
      ))}
      {showError && !complete && (
        <p className="text-sm text-red-700">
          All four consent items must be checked.
        </p>
      )}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Informed consent form"
      >
        <ConsentFormViewer />
      </Modal>
    </div>
  );
}
