import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import InfoSheetViewer from "../components/InfoSheetViewer.tsx";
import Modal from "../components/Modal.tsx";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";
import { formatClock } from "../lib/formatClock.ts";
import { SHEET_READING_SECONDS } from "../lib/sheetProgress.ts";
import { inAppTests } from "../lib/inAppTests.ts";
import { UnsavedNotice } from "./study/StudyDone.tsx";

export default function SheetPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const navigate = useNavigate();
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<"reading" | "done">("reading");
  const [remainingSeconds, setRemainingSeconds] = useState(SHEET_READING_SECONDS);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    store.getParticipant(pid).then((p) => {
      if (!cancelled) {
        setParticipant(p ?? null);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  const { session } = useFlowSession(participant?.id, participant?.condition);

  const startRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    startRef.current = Date.now();
  }, []);

  const startedLoggedRef = useRef(false);
  useEffect(() => {
    if (startedLoggedRef.current || !session || !pid) return;
    startedLoggedRef.current = true;
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId: null,
      type: "sheet_started",
      payload: {},
      inputMethod: null,
      msSinceSessionStart: 0,
    });
  }, [session, pid, store]);

  const finishedRef = useRef(false);
  const finish = useCallback(
    (finishedEarly: boolean) => {
      if (finishedRef.current || !pid) return;
      finishedRef.current = true;
      setStep("done");
      const elapsedMs = Date.now() - (startRef.current ?? Date.now());
      if (session) {
        void store.logEvent({
          participantId: pid,
          sessionId: session.id,
          scenarioId: null,
          type: "sheet_ended",
          payload: { finishedEarly, elapsedMs },
          inputMethod: null,
          msSinceSessionStart: elapsedMs,
        });
        void store.endSession(session.id, false);
      }
      if (!inAppTests()) {
        void store.updateParticipant(pid, { status: "completed" });
      }
    },
    [pid, session, store],
  );

  useEffect(() => {
    if (step !== "reading") return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [step]);

  useEffect(() => {
    if (step === "reading" && remainingSeconds === 0) {
      finish(false);
    }
  }, [remainingSeconds, step, finish]);

  if (loading) {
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
      </main>
    );
  }

  if (step === "done") {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-4 px-4 text-center">
        <div
          aria-hidden="true"
          className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
        >
          ✓
        </div>
        <p className="text-lg font-semibold text-slate-900">
          {inAppTests()
            ? "Thank you. Next is a second short reading test."
            : "Please hand the phone back to the facilitator."}
        </p>
        <UnsavedNotice />
        <Link
          to={inAppTests() ? `/p/${pid}/study` : "/"}
          replace
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          {inAppTests() ? "Continue" : "Back to home"}
        </Link>
      </main>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <span className="text-sm font-semibold text-slate-900">
          {participant.id}
        </span>
        <div className="flex items-center gap-3">
          <span
            className="text-sm font-medium text-slate-600"
            aria-label={`Time remaining: ${formatClock(remainingSeconds)}`}
          >
            {formatClock(remainingSeconds)}
          </span>
          <button
            type="button"
            onClick={() => setConfirmLeaveOpen(true)}
            className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Home
          </button>
        </div>
      </div>

      <main className="mx-auto w-full min-h-0 max-w-[720px] flex-1 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <InfoSheetViewer />
      </main>

      <div className="sticky bottom-0 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setConfirmSubmitOpen(true)}
          className="mx-auto flex min-h-11 w-full max-w-[720px] items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          Submit
        </button>
      </div>

      <Modal
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        title="Finished reading?"
      >
        <p className="text-sm text-slate-700">
          You can't come back to the sheet after submitting.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(false)}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900"
          >
            Keep reading
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmSubmitOpen(false);
              finish(true);
            }}
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white"
          >
            Yes, submit
          </button>
        </div>
      </Modal>

      <Modal
        open={confirmLeaveOpen}
        onClose={() => setConfirmLeaveOpen(false)}
        title="Leave without submitting?"
      >
        <p className="text-sm text-slate-700">
          The session stays open and can be resumed from the home screen.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmLeaveOpen(false)}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white"
          >
            Go to home
          </button>
        </div>
      </Modal>
    </div>
  );
}
