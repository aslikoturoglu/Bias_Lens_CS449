import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import FinishCardsButton from "../components/FinishCardsButton.tsx";
import FlowTopBar from "../components/FlowTopBar.tsx";
import Modal from "../components/Modal.tsx";
import ProgressStrips from "../components/ProgressStrips.tsx";
import QrScannerView, { type CameraStatus } from "../components/QrScannerView.tsx";
import { getScenario, lenses, scenarios } from "../content/scenarios.ts";
import { useDataStore } from "../data/context.tsx";
import type { InputMethod, Participant } from "../data/types.ts";
import { useEndCards } from "../hooks/useEndCards.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";
import { allCardsDone, distinctIds } from "../lib/cardProgress.ts";
import { parseCardCode } from "../lib/codes.ts";
import { playBeep, vibrate } from "../lib/feedback.ts";
import { hasInAppTests } from "../lib/inAppTests.ts";
import { isSoundMuted } from "../lib/settings.ts";

const ERROR_STATUSES: CameraStatus[] = [
  "denied",
  "not-found",
  "in-use",
  "insecure",
  "error",
];

function LensButtons({
  completedIds,
  onPick,
}: {
  completedIds: string[];
  onPick: (lensId: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {lenses.map((lens) => (
        <button
          key={lens.id}
          type="button"
          onClick={() => onPick(lens.id)}
          style={{
            backgroundColor: lens.color,
            color: lens.textOnColor ?? "#0B1026",
          }}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-semibold"
        >
          <span aria-hidden="true">{lens.symbol}</span>
          {lens.name}
          {completedIds.includes(lens.id) && <span aria-label="done">✓</span>}
        </button>
      ))}
    </div>
  );
}

export default function ScanScenarioPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const navigate = useNavigate();

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [participantLoading, setParticipantLoading] = useState(true);
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>(
    [],
  );
  const [completedLensIds, setCompletedLensIds] = useState<string[]>([]);

  const { session } = useFlowSession(participant?.id, participant?.condition);
  const allDone = allCardsDone(completedScenarioIds, completedLensIds);
  const endCards = useEndCards(participant, session, allDone);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      const p = await store.getParticipant(pid);
      if (cancelled) return;
      setParticipant(p ?? null);
      setParticipantLoading(false);
      if (p) {
        const [cardResults, lensResults] = await Promise.all([
          store.listCardResults({ participantId: pid, includeDemo: true }),
          store.listLensChallengeResults({
            participantId: pid,
            includeDemo: true,
          }),
        ]);
        if (!cancelled) {
          setCompletedScenarioIds(
            distinctIds(cardResults.map((r) => r.scenarioId)),
          );
          setCompletedLensIds(
            lensResults.filter((r) => !r.isRepeat).map((r) => r.lensId),
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualExpanded, setManualExpanded] = useState(false);
  const [confirmRepeat, setConfirmRepeat] = useState<{
    id: string;
    inputMethod: InputMethod;
  } | null>(null);
  const [confirmLensRepeat, setConfirmLensRepeat] = useState<{
    id: string;
    inputMethod: InputMethod;
  } | null>(null);
  const [flashKey, setFlashKey] = useState<number | undefined>(undefined);
  const [cameraActive, setCameraActive] = useState(true);

  const manualExpandedLoggedRef = useRef(false);

  useEffect(() => {
    if (!manualExpanded || manualExpandedLoggedRef.current || !session || !pid) {
      return;
    }
    manualExpandedLoggedRef.current = true;
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId: null,
      type: "manual_entry_used",
      payload: {},
      inputMethod: "manual",
      msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
    });
  }, [manualExpanded, session, store, pid]);

  function handleCameraStatus(status: CameraStatus) {
    if (ERROR_STATUSES.includes(status)) {
      setManualExpanded(true);
      if (session && pid) {
        void store.logEvent({
          participantId: pid,
          sessionId: session.id,
          scenarioId: null,
          type: "camera_error",
          payload: { status },
          inputMethod: null,
          msSinceSessionStart:
            Date.now() - new Date(session.startedAt).getTime(),
        });
      }
    }
  }

  function proceedToScenario(scenarioId: string, inputMethod: InputMethod) {
    if (!pid || !session) return;
    vibrate(60);
    playBeep(isSoundMuted());
    setFlashKey(Date.now());
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId,
      type: "scenario_scanned",
      payload: { repeat: completedScenarioIds.includes(scenarioId) },
      inputMethod,
      msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
    });
    setCameraActive(false);
    window.setTimeout(
      () =>
        navigate(`/p/${pid}/scenario/${scenarioId}`, {
          state: { scenarioInputMethod: inputMethod },
        }),
      250,
    );
  }

  function proceedToLens(
    lensId: string,
    inputMethod: InputMethod,
    isRepeat: boolean,
  ) {
    if (!pid) return;
    vibrate(60);
    playBeep(isSoundMuted());
    setFlashKey(Date.now());
    setCameraActive(false);
    window.setTimeout(
      () =>
        navigate(`/p/${pid}/lens/${lensId}`, {
          state: { lensInputMethod: inputMethod, isRepeat },
        }),
      250,
    );
  }

  function handleResolvedCode(raw: string, inputMethod: InputMethod) {
    const parsed = parseCardCode(raw, "scenario");

    if (parsed.kind === "invalid") {
      if (inputMethod === "manual") {
        setManualError("Enter a valid scenario or lens code, e.g. S01 or L1.");
      }
      return;
    }

    if (parsed.kind === "lens") {
      if (inputMethod === "manual") setManualError(null);
      if (completedLensIds.includes(parsed.id)) {
        setConfirmLensRepeat({ id: parsed.id, inputMethod });
        return;
      }
      proceedToLens(parsed.id, inputMethod, false);
      return;
    }

    const scenario = getScenario(parsed.id);
    if (!scenario) {
      if (inputMethod === "manual") setManualError("Unknown scenario code.");
      return;
    }

    if (inputMethod === "manual") setManualError(null);

    if (completedScenarioIds.includes(parsed.id)) {
      setConfirmRepeat({ id: parsed.id, inputMethod });
      return;
    }

    proceedToScenario(parsed.id, inputMethod);
  }

  function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    handleResolvedCode(manualCode, "manual");
  }

  if (participantLoading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading…</p>
      </main>
    );
  }

  if (!participant || !pid) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700">
          No participant found with ID "{pid}".
        </p>
        <Link
          to="/"
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </main>
    );
  }

  const onScreen = participant.mode === "remote";
  const finishPanel = allDone && (
    <section className="flex flex-col gap-3 rounded-md border border-emerald-300 bg-emerald-50 p-3">
      <p className="text-sm font-semibold text-emerald-900">
        ✓ All cards are done.
      </p>
      <FinishCardsButton
        testsFollow={hasInAppTests(participant)}
        onClick={() => void endCards()}
      />
    </section>
  );
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <FlowTopBar
        participantId={participant.id}
        scenariosCompleted={Math.min(completedScenarioIds.length, 8)}
        lensesCompleted={Math.min(completedLensIds.length, 4)}
        onConfirmEnd={() => void endCards()}
      />
      {onScreen ? (
        <main className="mx-auto flex w-full min-h-0 max-w-[720px] flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {finishPanel}
          <h1 className="text-xl font-bold text-slate-900">Pick a card</h1>
          <p className="text-sm text-slate-700">
            Complete all 4 lens cards and all 8 scenario cards, in any order.
            Starting with the lens cards makes the scenarios easier.
          </p>
          <h2 className="text-sm font-semibold text-slate-900">Lens cards</h2>
          <LensButtons
            completedIds={completedLensIds}
            onPick={(id) => handleResolvedCode(id, "screen")}
          />
          <h2 className="text-sm font-semibold text-slate-900">
            Scenario cards
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {scenarios.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => handleResolvedCode(s.id, "screen")}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-slate-300 px-3 py-2 text-left text-sm font-medium text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <span>
                    {s.id} · {s.title}
                  </span>
                  {completedScenarioIds.includes(s.id) && (
                    <span className="text-emerald-700">✓ Done</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </main>
      ) : (
      <main className="mx-auto flex w-full min-h-0 max-w-[720px] flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {finishPanel}
        <h1 className="text-xl font-bold text-slate-900">
          Scan a scenario card or a lens card
        </h1>

        <QrScannerView
          active={cameraActive && !confirmRepeat && !confirmLensRepeat}
          onDecode={(data) => handleResolvedCode(data, "qr")}
          onStatusChange={handleCameraStatus}
          instructionText="Scan a scenario card or a lens card."
          flashKey={flashKey}
        />

        <div className="flex flex-col gap-3">
          {!manualExpanded ? (
            <button
              type="button"
              onClick={() => setManualExpanded(true)}
              className="flex min-h-11 w-fit items-center text-left text-sm font-semibold text-sky-700 underline underline-offset-2"
            >
              Can't scan? Enter the code
            </button>
          ) : (
            <>
              <form onSubmit={handleManualSubmit} className="flex flex-col gap-2">
                <label
                  htmlFor="manualCode"
                  className="text-sm font-medium text-slate-900"
                >
                  Scenario code
                </label>
                <div className="flex gap-2">
                  <input
                    id="manualCode"
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="S01"
                    className="min-h-11 flex-1 rounded-md border border-slate-300 px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  >
                    Go
                  </button>
                </div>
                {manualError && (
                  <p className="text-sm text-red-700">{manualError}</p>
                )}
              </form>

              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium text-slate-900">
                  Or start a lens challenge
                </p>
                <LensButtons
                  completedIds={[]}
                  onPick={(id) => handleResolvedCode(id, "manual")}
                />
              </div>
            </>
          )}
        </div>
      </main>
      )}

      <ProgressStrips
        completedScenarioIds={completedScenarioIds}
        completedLensIds={completedLensIds}
      />

      <Modal
        open={confirmRepeat !== null}
        onClose={() => setConfirmRepeat(null)}
        title="Already completed"
      >
        <p className="text-sm text-slate-700">
          You already completed this card. Do it again?
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmRepeat(null)}
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            No
          </button>
          <button
            type="button"
            onClick={() => {
              const pending = confirmRepeat;
              setConfirmRepeat(null);
              if (pending) proceedToScenario(pending.id, pending.inputMethod);
            }}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Yes, do it again
          </button>
        </div>
      </Modal>

      <Modal
        open={confirmLensRepeat !== null}
        onClose={() => setConfirmLensRepeat(null)}
        title="Already completed"
      >
        <p className="text-sm text-slate-700">
          You already completed this lens. Do it again?
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmLensRepeat(null)}
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            No
          </button>
          <button
            type="button"
            onClick={() => {
              const pending = confirmLensRepeat;
              setConfirmLensRepeat(null);
              if (pending) proceedToLens(pending.id, pending.inputMethod, true);
            }}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Yes, do it again
          </button>
        </div>
      </Modal>
    </div>
  );
}
