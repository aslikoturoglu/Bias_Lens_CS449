import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import CenterMessage from "../components/CenterMessage.tsx";
import ConsentChecklist, {
  type ConsentAnswers,
} from "../components/ConsentChecklist.tsx";
import { useDataStore } from "../data/context.tsx";
import { CloudError } from "../data/cloudApi.ts";
import { getDeviceId } from "../data/deviceId.ts";
import type { Condition, Participant } from "../data/types.ts";
import {
  conditionForParticipantNumber,
  formatParticipantId,
  isValidParticipantIdFormat,
  nextParticipantNumber,
  normalizeParticipantIdInput,
  parseParticipantId,
  setOrderForParticipantId,
  validateFullName,
} from "../lib/registration.ts";
import { inAppTests, participantPath } from "../lib/inAppTests.ts";
import { registrationErrorText } from "../lib/registrationError.ts";
import { getFacilitatorCode, setFacilitatorCode } from "../lib/settings.ts";
import { PRIMARY_BUTTON, TEXT_INPUT } from "../lib/ui.ts";
import RegisteredNotice from "./RegisteredNotice.tsx";

const CONDITIONS: { value: Condition; label: string }[] = [
  { value: "cards", label: "Cards (Bias Lens)" },
  { value: "sheet", label: "Information sheet" },
];

/** Online only: the database balances the two groups. */
const AUTOMATIC = { value: null, label: "Automatic" };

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
  // With the online database, the database picks the ID and the condition.
  const online = store.backend === "remote";

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [existingParticipants, setExistingParticipants] = useState<Participant[]>(
    [],
  );
  const [namesByParticipantId, setNamesByParticipantId] = useState<
    Map<string, string>
  >(new Map());

  const [token] = useState(() => crypto.randomUUID());
  const [fullName, setFullName] = useState("");
  const [code, setCode] = useState(getFacilitatorCode);
  const [askCode, setAskCode] = useState(() => getFacilitatorCode() === "");
  const [participantIdInput, setParticipantIdInput] = useState("");
  const [chosenCondition, setChosenCondition] = useState<Condition | null>(null);
  const [consent, setConsent] = useState<ConsentAnswers>({
    informed: false,
    risksData: false,
    voluntary: false,
    adult: false,
  });
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registered, setRegistered] = useState<Participant | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([store.listParticipants(), store.listContacts()])
      .then(([participants, contacts]) => {
        if (cancelled) return;
        setExistingParticipants(participants);
        setNamesByParticipantId(
          new Map(contacts.map((c) => [c.participantId, c.fullName])),
        );
        setParticipantIdInput(
          formatParticipantId(
            nextParticipantNumber(participants.map((p) => p.id)),
          ),
        );
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  const normalizedId = normalizeParticipantIdInput(participantIdInput);
  const idFormatValid = isValidParticipantIdFormat(normalizedId);
  const condition =
    chosenCondition ??
    conditionForParticipantNumber(parseParticipantId(normalizedId) ?? 1);
  const existingParticipant =
    !online && idFormatValid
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
  const idError = online
    ? null
    : !idFormatValid
      ? "Use the format P + 3 digits, e.g. P007."
      : idTakenByOther
        ? "This participant ID is already used by a different name on this device."
        : null;
  const codeError =
    online && code.trim() === "" ? "Enter the registration code." : null;
  const canSubmit =
    !submitting &&
    !nameMatchesExisting &&
    !nameError &&
    !idError &&
    !codeError &&
    Object.values(consent).every(Boolean);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (!canSubmit) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const participant = await store.registerParticipant({
        token,
        mode: "in_person",
        isDemo: false,
        deviceId: getDeviceId(),
        consent: { ...consent, at: new Date().toISOString() },
        ...(online
          ? {
              facilitatorCode: code.trim(),
              condition: chosenCondition ?? undefined,
            }
          : { id: normalizedId, condition }),
      });
      if (online) setFacilitatorCode(code);
      await store.upsertContact({
        participantId: participant.id,
        fullName: trimmedName,
      });
      if (online && !inAppTests()) setRegistered(participant);
      else navigate(participantPath(participant));
    } catch (error) {
      if (error instanceof CloudError && error.code === "invalid_code") {
        setAskCode(true);
      }
      setSubmitError(registrationErrorText(error));
      setSubmitting(false);
    }
  }

  if (registered) return <RegisteredNotice participant={registered} />;
  if (loading) return <CenterMessage>Loading…</CenterMessage>;

  if (loadError) {
    return (
      <CenterMessage>
        <p>Could not load existing participants.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={PRIMARY_BUTTON}
        >
          Reload
        </button>
      </CenterMessage>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-5 px-4 py-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        New participant
      </h1>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-5"
      >
        {online && askCode && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="code" className="text-sm font-medium text-slate-900">
              Registration code (facilitator)
            </label>
            <input
              id="code"
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={TEXT_INPUT}
              autoComplete="off"
            />
            {showErrors && codeError && (
              <p className="text-sm text-red-700">{codeError}</p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="fullName" className="text-sm font-medium text-slate-900">
            Full name
          </label>
          <input
            id="fullName"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={TEXT_INPUT}
            autoComplete="off"
          />
          {online && (
            <p className="text-sm text-slate-500">
              The name goes to a separate contact list that only the project
              team can read. It is never stored with the answers.
            </p>
          )}
          {showErrors && nameError && (
            <p className="text-sm text-red-700">{nameError}</p>
          )}
        </div>

        {online && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-slate-900">
              Participant ID
            </span>
            <p className="text-sm text-slate-500">
              Given automatically when you press Start (like P007). Every
              sign-up gets its own new ID, even with the same name.
            </p>
          </div>
        )}

        {!online && (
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
        )}

        {nameMatchesExisting && existingParticipant ? (
          <div className="flex flex-col gap-3 rounded-md border border-sky-300 bg-sky-50 p-3">
            <p className="text-sm text-sky-900">
              {existingParticipant.id} is already registered with this name.
              You'll continue their session instead of starting a new one.
            </p>
            <button
              type="button"
              onClick={() => navigate(participantPath(existingParticipant))}
              className={PRIMARY_BUTTON}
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
                {(online ? [AUTOMATIC, ...CONDITIONS] : CONDITIONS).map(
                  ({ value, label }) => {
                    const selected = (online ? chosenCondition : condition) === value;
                    return (
                      <label
                        key={label}
                        className={conditionOptionClass(selected)}
                      >
                        <input
                          type="radio"
                          name="condition"
                          checked={selected}
                          onChange={() => setChosenCondition(value)}
                          className="sr-only"
                        />
                        {label}
                      </label>
                    );
                  },
                )}
              </div>
              {online && (
                <p className="text-sm text-slate-500">
                  Keep "Automatic" for real participants so that both groups
                  stay the same size.
                </p>
              )}
            </div>

            <ConsentChecklist
              value={consent}
              onChange={setConsent}
              showError={showErrors}
            />

            {submitError && (
              <p role="alert" className="text-sm text-red-700">
                {submitError}
              </p>
            )}

            <button type="submit" disabled={submitting} className={PRIMARY_BUTTON}>
              {submitting ? "Starting…" : "Start"}
            </button>
          </>
        )}
      </form>
    </main>
  );
}
