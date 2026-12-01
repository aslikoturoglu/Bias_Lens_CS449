import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import FlowTopBar from "../components/FlowTopBar.tsx";
import Modal from "../components/Modal.tsx";
import ScenarioProgressStrip from "../components/ScenarioProgressStrip.tsx";
import QrScannerView, { type CameraStatus } from "../components/QrScannerView.tsx";
import { getScenario } from "../content/scenarios.ts";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";
import { parseCardCode } from "../lib/codes.ts";
import { playBeep, vibrate } from "../lib/feedback.ts";
import { isSoundMuted } from "../lib/settings.ts";

const ERROR_STATUSES: CameraStatus[] = [
  "denied",
  "not-found",
  "in-use",
  "insecure",
  "error",
];

export default function ScanScenarioPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const navigate = useNavigate();

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [participantLoading, setParticipantLoading] = useState(true);
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>(
    [],
  );

  const { session } = useFlowSession(participant?.id, participant?.condition);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      const p = await store.getParticipant(pid);
      if (cancelled) return;
      setParticipant(p ?? null);
      setParticipantLoading(false);
      if (p) {
        const results = await store.listCardResults({
          participantId: pid,
          includeDemo: true,
        });
        if (!cancelled) setCompletedScenarioIds(results.map((r) => r.scenarioId));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualExpanded, setManualExpanded] = useState(false);
  const [wrongCardMessage, setWrongCardMessage] = useState<string | null>(
    null,
  );
  const [confirmRepeat, setConfirmRepeat] = useState<{
    id: string;
    inputMethod: "qr" | "manual";
  } | null>(null);
  const [flashKey, setFlashKey] = useState<number | undefined>(undefined);
  const [cameraActive, setCameraActive] = useState(true);

  const manualExpandedLoggedRef = useRef(false);

  useEffect(() => {
    if (!wrongCardMessage) return;
    const t = setTimeout(() => setWrongCardMessage(null), 3000);
    return () => clearTimeout(t);
  }, [wrongCardMessage]);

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

  function proceedToScenario(scenarioId: string, inputMethod: "qr" | "manual") {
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

  function handleResolvedCode(raw: string, inputMethod: "qr" | "manual") {
    const parsed = parseCardCode(raw, "scenario");

    if (parsed.kind === "invalid") {
      if (inputMethod === "manual") {
        setManualError("Enter a valid scenario code, e.g. S01.");
      }
      return;
    }

    if (parsed.kind === "lens") {
      setWrongCardMessage(
        "That is a lens card. First scan a scenario card (the card with a prompt on it).",
      );
      if (session && pid) {
        void store.logEvent({
          participantId: pid,
          sessionId: session.id,
          scenarioId: null,
          type: "wrong_card_type",
          payload: { scanned: parsed.id, expected: "scenario" },
          inputMethod,
          msSinceSessionStart:
            Date.now() - new Date(session.startedAt).getTime(),
        });
      }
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

  async function handleEndSession() {
    if (!pid) return;
    if (session) {
      await store.endSession(session.id, true);
      await store.logEvent({
        participantId: pid,
        sessionId: session.id,
        scenarioId: null,
        type: "session_end",
        payload: { endedEarly: true },
        inputMethod: null,
        msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
      });
    }
    await store.updateParticipant(pid, { status: "ended_early" });
    navigate("/");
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

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowTopBar
        participantId={participant.id}
        completed={Math.min(completedScenarioIds.length, 8)}
        onConfirmEnd={() => void handleEndSession()}
      />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-4 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <h1 className="text-xl font-bold text-slate-900">
          Scan the scenario card
        </h1>

        {wrongCardMessage && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {wrongCardMessage}
          </div>
        )}

        <QrScannerView
          active={cameraActive && !confirmRepeat}
          onDecode={(data) => handleResolvedCode(data, "qr")}
          onStatusChange={handleCameraStatus}
          instructionText="Point the camera at the QR code on a scenario card."
          flashKey={flashKey}
        />

        <div className="flex flex-col gap-2">
          {!manualExpanded ? (
            <button
              type="button"
              onClick={() => setManualExpanded(true)}
              className="flex min-h-11 w-fit items-center text-left text-sm font-semibold text-sky-700 underline underline-offset-2"
            >
              Can't scan? Enter the code
            </button>
          ) : (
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
          )}
        </div>
      </main>

      <ScenarioProgressStrip completedIds={completedScenarioIds} />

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
    </div>
  );
}
