import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import ConsentFormViewer from "../components/ConsentFormViewer.tsx";
import Modal from "../components/Modal.tsx";
import { useDataStore } from "../data/context.tsx";
import { getDeviceId } from "../data/deviceId.ts";
import type { Condition, Participant } from "../data/types.ts";
import {
  defaultConditionAfter,
  formatParticipantId,
  isValidParticipantIdFormat,
  nextParticipantNumber,
  normalizeParticipantIdInput,
  setOrderForParticipantId,
  validateFullName,
} from "../lib/registration.ts";

function resumeHref(participant: Participant): string {
  return participant.condition === "cards"
    ? `/p/${participant.id}/scan`
    : `/p/${participant.id}/sheet`;
}

const CONSENT_ITEMS = [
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
      "I confirm that I am at least 18 years old and voluntarily agree to participate in this study.",
  },
] as const;

type ConsentKey = (typeof CONSENT_ITEMS)[number]["key"];

function conditionOptionClass(selected: boolean): string {
  return `flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md border px-3 text-center text-sm font-medium ${
    selected
      ? "border-slate-900 bg-slate-900 text-white"
      : "border-slate-300 text-slate-700"
  }`;
}

export default function RegisterPage() {
  const store = useDataStore();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [existingParticipants, setExistingParticipants] = useState<Participant[]>(
    [],
  );
  const [namesByParticipantId, setNamesByParticipantId] = useState<
    Map<string, string>
  >(new Map());

  const [fullName, setFullName] = useState("");
  const [participantIdInput, setParticipantIdInput] = useState("");
  const [condition, setCondition] = useState<Condition>("cards");
  const [consent, setConsent] = useState<Record<ConsentKey, boolean>>({
    informed: false,
    risksData: false,
    voluntary: false,
    adult: false,
  });
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([store.listParticipants(), store.listContacts()])
      .then(([participants, contacts]) => {
        if (cancelled) return;
        const ids = participants.map((p) => p.id);
        setExistingParticipants(participants);
        setNamesByParticipantId(
          new Map(contacts.map((c) => [c.participantId, c.fullName])),
        );
        setParticipantIdInput(formatParticipantId(nextParticipantNumber(ids)));
        setCondition(defaultConditionAfter(participants));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Could not load existing participants.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const normalizedId = normalizeParticipantIdInput(participantIdInput);
  const idFormatValid = isValidParticipantIdFormat(normalizedId);
  const existingParticipant = idFormatValid
    ? existingParticipants.find((p) => p.id === normalizedId)
    : undefined;
  const trimmedName = fullName.trim();
  const existingName = existingParticipant
    ? namesByParticipantId.get(existingParticipant.id)
    : undefined;
  const nameMatchesExisting =
    !!existingParticipant &&
    !!existingName &&
    trimmedName.length > 0 &&
    existingName.trim().toLowerCase() === trimmedName.toLowerCase();
  const idTakenByOther = !!existingParticipant && !nameMatchesExisting;
  const setOrder = idFormatValid ? setOrderForParticipantId(normalizedId) : null;
  const nameError = validateFullName(fullName);
  const idError = !idFormatValid
    ? "Use the format P + 3 digits, e.g. P007."
    : idTakenByOther
      ? "This participant ID is already used by a different name on this device."
      : null;
  const allConsentChecked = CONSENT_ITEMS.every((item) => consent[item.key]);
  const canSubmit =
    !loading &&
    !submitting &&
    !nameMatchesExisting &&
    !nameError &&
    !idError &&
    allConsentChecked;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (!canSubmit) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const at = new Date().toISOString();
      await store.createParticipant({
        id: normalizedId,
        condition,
        setOrder: setOrder ?? "A->B",
        isDemo: false,
        deviceId: getDeviceId(),
        consent: { ...consent, at },
      });
      await store.upsertContact({
        participantId: normalizedId,
        fullName: fullName.trim(),
      });
      navigate(
        condition === "cards"
          ? `/p/${normalizedId}/scan`
          : `/p/${normalizedId}/sheet`,
      );
    } catch {
      setSubmitError(
        "Could not save this participant. Please try again.",
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading…</p>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700">{loadError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white"
        >
          Reload
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-5 px-4 py-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        New participant
      </h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fullName" className="text-sm font-medium text-slate-900">
            Full name
          </label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            autoComplete="off"
          />
          {showErrors && nameError && (
            <p className="text-sm text-red-700">{nameError}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="participantId"
            className="text-sm font-medium text-slate-900"
          >
            Participant ID
          </label>
          <input
            id="participantId"
            type="text"
            value={participantIdInput}
            onChange={(e) => setParticipantIdInput(e.target.value)}
            className="min-h-11 w-32 rounded-md border border-slate-300 px-3 text-xl font-bold tracking-wide focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            autoComplete="off"
          />
          {showErrors && idError && (
            <p className="text-sm text-red-700">{idError}</p>
          )}
          <p className="text-sm text-slate-500">
            Set order:{" "}
            <span className="font-medium text-slate-700">
              {setOrder ?? "—"}
            </span>
          </p>
        </div>

        {nameMatchesExisting && existingParticipant ? (
          <div className="flex flex-col gap-3 rounded-md border border-sky-300 bg-sky-50 p-3">
            <p className="text-sm text-sky-900">
              {existingParticipant.id} is already registered with this name.
              You'll continue their session instead of starting a new one.
            </p>
            <button
              type="button"
              onClick={() => navigate(resumeHref(existingParticipant))}
              className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Continue {existingParticipant.id}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-slate-900">
                Condition
              </span>
              <div className="flex gap-3">
                <label className={conditionOptionClass(condition === "cards")}>
                  <input
                    type="radio"
                    name="condition"
                    value="cards"
                    checked={condition === "cards"}
                    onChange={() => setCondition("cards")}
                    className="sr-only"
                  />
                  Cards (Bias Lens)
                </label>
                <label className={conditionOptionClass(condition === "sheet")}>
                  <input
                    type="radio"
                    name="condition"
                    value="sheet"
                    checked={condition === "sheet"}
                    onChange={() => setCondition("sheet")}
                    className="sr-only"
                  />
                  Information sheet
                </label>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-slate-900">
                Consent
              </span>
              {CONSENT_ITEMS.map((item) => (
                <div
                  key={item.key}
                  className="flex min-h-11 flex-col gap-1 rounded-md border border-slate-200 p-3"
                >
                  <div className="flex items-start gap-3">
                    <input
                      id={`consent-${item.key}`}
                      type="checkbox"
                      checked={consent[item.key]}
                      onChange={(e) =>
                        setConsent((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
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
                  {"showReadLink" in item && item.showReadLink && (
                    <button
                      type="button"
                      onClick={() => setShowConsentModal(true)}
                      className="ml-8 min-h-11 w-fit text-left text-sm font-semibold text-sky-700 underline underline-offset-2"
                    >
                      Read the full consent form
                    </button>
                  )}
                </div>
              ))}
              {showErrors && !allConsentChecked && (
                <p className="text-sm text-red-700">
                  All four consent items must be checked.
                </p>
              )}
            </div>

            {submitError && (
              <p className="text-sm text-red-700">{submitError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              {submitting ? "Starting…" : "Start"}
            </button>
          </>
        )}
      </form>

      <Modal
        open={showConsentModal}
        onClose={() => setShowConsentModal(false)}
        title="Informed consent form"
      >
        <ConsentFormViewer />
      </Modal>
    </main>
  );
}
