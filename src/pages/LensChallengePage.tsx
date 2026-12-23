import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import FinishCardsButton from "../components/FinishCardsButton.tsx";
import FlowTopBar from "../components/FlowTopBar.tsx";
import ProgressStrips from "../components/ProgressStrips.tsx";
import { getLens } from "../content/scenarios.ts";
import { getLensChallenge, type LensChallengeOption } from "../content/lensChallenges.ts";
import { useDataStore } from "../data/context.tsx";
import type { EventType, InputMethod, Participant } from "../data/types.ts";
import { useEndCards } from "../hooks/useEndCards.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";
import { allCardsDone, distinctIds } from "../lib/cardProgress.ts";
import { playBeep, vibrate } from "../lib/feedback.ts";
import { hasInAppTests } from "../lib/inAppTests.ts";
import { isChallengeCorrect } from "../lib/lensProgress.ts";
import { isSoundMuted } from "../lib/settings.ts";
import { shuffle } from "../lib/shuffle.ts";

type Step = "question" | "result" | "done";
const OPTION_LETTERS = ["A", "B", "C", "D"];

export default function LensChallengePage() {
  const { pid, lensId } = useParams<{ pid: string; lensId: string }>();
  const store = useDataStore();
  const location = useLocation();

  const routerState = location.state as {
    lensInputMethod?: InputMethod;
    isRepeat?: boolean;
  } | null;
  const inputMethod: InputMethod = routerState?.lensInputMethod ?? "manual";
  const isRepeat = routerState?.isRepeat ?? false;

  const [participant, setParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);
  const [completedScenarioIds, setCompletedScenarioIds] = useState<string[]>(
    [],
  );
  const [completedLensIds, setCompletedLensIds] = useState<string[]>([]);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      const p = await store.getParticipant(pid);
      if (cancelled) return;
      setParticipant(p ?? null);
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
        const firstAttempts = lensResults.filter((r) => !r.isRepeat);
        setCompletedLensIds(firstAttempts.map((r) => r.lensId));
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  const { session } = useFlowSession(participant?.id, participant?.condition);
  const allDone = allCardsDone(completedScenarioIds, completedLensIds);
  const endCards = useEndCards(participant, session, allDone);
  const lens = lensId ? getLens(lensId) : undefined;
  const challenge = lensId ? getLensChallenge(lensId) : undefined;

  const [step, setStep] = useState<Step>("question");
  const [shuffledOptions] = useState<LensChallengeOption[]>(() =>
    challenge ? shuffle(challenge.options) : [],
  );
  const [chosenOptionId, setChosenOptionId] = useState<string | null>(null);
  const [answeredCorrect, setAnsweredCorrect] = useState(false);

  const startRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    startRef.current = Date.now();
  }, []);

  const startedLoggedRef = useRef(false);
  useEffect(() => {
    if (
      startedLoggedRef.current ||
      !session ||
      !pid ||
      !lensId ||
      shuffledOptions.length === 0
    ) {
      return;
    }
    startedLoggedRef.current = true;
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId: null,
      type: "lens_challenge_started" as EventType,
      payload: {
        lensId,
        optionOrder: shuffledOptions.map((o) => o.id),
        isRepeat,
      },
      inputMethod,
      msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
    });
  }, [session, pid, lensId, shuffledOptions, isRepeat, inputMethod, store]);

  function logEvent(type: EventType, payload: Record<string, unknown>) {
    if (!session || !pid) return;
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId: null,
      type,
      payload,
      inputMethod,
      msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
    });
  }

  function handleCheck() {
    if (!chosenOptionId || !challenge || !session || !pid || !lensId) return;
    const elapsed = Date.now() - (startRef.current ?? Date.now());
    const chosenOption = challenge.options.find(
      (o) => o.id === chosenOptionId,
    );
    if (!chosenOption) return;
    const correct = isChallengeCorrect(chosenOptionId, challenge.correctOptionId);

    logEvent("lens_challenge_answered", {
      lensId,
      chosenOptionId,
      chosenCategory: chosenOption.category,
      correct,
      timeToAnswerMs: elapsed,
    });

    void store.saveLensChallengeResult({
      participantId: pid,
      sessionId: session.id,
      lensId,
      optionOrder: shuffledOptions.map((o) => o.id),
      chosenOptionId,
      chosenCategory: chosenOption.category,
      correct,
      timeToAnswerMs: elapsed,
      inputMethod,
      isRepeat,
    });

    setAnsweredCorrect(correct);
    setStep("result");
  }

  function handleComplete() {
    if (!lensId) return;
    vibrate([100, 50, 100]);
    playBeep(isSoundMuted());
    logEvent("lens_challenge_completed", { lensId, isRepeat });
    setCompletedLensIds((prev) =>
      prev.includes(lensId) ? prev : [...prev, lensId],
    );
    setStep("done");
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading…</p>
      </main>
    );
  }

  if (!participant || !pid || !lens || !challenge) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700">Nothing to show here.</p>
        <Link
          to="/"
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </main>
    );
  }

  const textOnColor = lens.textOnColor ?? "#0B1026";
  const chosenOption = challenge.options.find((o) => o.id === chosenOptionId);
  const correctOption = challenge.options.find(
    (o) => o.id === challenge.correctOptionId,
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <FlowTopBar
        participantId={participant.id}
        scenariosCompleted={Math.min(completedScenarioIds.length, 8)}
        lensesCompleted={Math.min(completedLensIds.length, 4)}
        onConfirmEnd={() => void endCards()}
      />
      <main className="mx-auto w-full min-h-0 max-w-[720px] flex-1 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {step === "question" && (
          <div className="flex flex-col gap-4">
            <div
              style={{ backgroundColor: lens.color, color: textOnColor }}
              className="rounded-md p-3"
            >
              <div className="flex items-center gap-2 font-semibold">
                <span aria-hidden="true">{lens.symbol}</span>
                {lens.name}
              </div>
              <p className="mt-1 text-sm">{lens.definition}</p>
            </div>

            <h1 className="text-base font-semibold text-slate-900">
              {challenge.question}
            </h1>

            <div className="flex flex-col gap-2">
              {shuffledOptions.map((opt, i) => {
                const selected = chosenOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setChosenOptionId(opt.id)}
                    className={`flex min-h-16 items-start gap-3 rounded-md border px-3 py-3 text-left text-sm ${
                      selected
                        ? "border-slate-900 bg-slate-100"
                        : "border-slate-300 text-slate-800"
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-400 text-xs font-bold">
                      {OPTION_LETTERS[i]}
                    </span>
                    <span>{opt.text}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!chosenOptionId}
              onClick={handleCheck}
              className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Check
            </button>
          </div>
        )}

        {step === "result" && chosenOption && correctOption && (
          <div className="flex flex-col gap-4">
            <div className="rounded-md border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800">
              {answeredCorrect ? (
                <p>Yes — {chosenOption.explanation}</p>
              ) : (
                <>
                  <p>Another way to see it: {correctOption.explanation}</p>
                  <p className="mt-2">{chosenOption.explanation}</p>
                </>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {shuffledOptions.map((opt, i) => {
                const optLens = getLens(opt.category);
                return (
                  <div
                    key={opt.id}
                    className="rounded-md border border-slate-200 p-2 text-sm text-slate-800"
                  >
                    <div className="mb-1 flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-400 text-xs font-bold">
                        {OPTION_LETTERS[i]}
                      </span>
                      {optLens && (
                        <span
                          className="flex items-center gap-1 text-xs font-semibold"
                          style={{ color: optLens.color }}
                        >
                          <span aria-hidden="true">{optLens.symbol}</span>
                          {optLens.name}
                        </span>
                      )}
                    </div>
                    <p>{opt.text}</p>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleComplete}
              className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              Complete lens
            </button>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <div
              aria-hidden="true"
              className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
            >
              ✓
            </div>
            <p className="text-lg font-semibold text-slate-900">
              {allDone
                ? "All cards are done."
                : participant.mode === "remote"
                  ? "Lens completed. You will use this lens again for the scenario cards."
                  : "Put the lens card back on the table — you will use it again for the scenario cards."}
            </p>
            {allDone ? (
              <FinishCardsButton
                testsFollow={hasInAppTests(participant)}
                onClick={() => void endCards()}
              />
            ) : (
              <Link
                to={`/p/${pid}/scan`}
                className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                {participant.mode === "remote" ? "Next card" : "Scan next card"}
              </Link>
            )}
          </div>
        )}
      </main>

      <ProgressStrips
        completedScenarioIds={completedScenarioIds}
        completedLensIds={completedLensIds}
      />
    </div>
  );
}
