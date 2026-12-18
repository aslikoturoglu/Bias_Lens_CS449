import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import FlowTopBar from "../components/FlowTopBar.tsx";
import ProgressStrips from "../components/ProgressStrips.tsx";
import { getLens, getScenario, lenses } from "../content/scenarios.ts";
import { useDataStore } from "../data/context.tsx";
import type { EventType, InputMethod, Participant } from "../data/types.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";
import { inAppTests } from "../lib/inAppTests.ts";
import { playBeep, vibrate } from "../lib/feedback.ts";
import { isLensCorrect, scoreMarking } from "../lib/scoring.ts";
import { isSoundMuted } from "../lib/settings.ts";
import { shuffle } from "../lib/shuffle.ts";
import CompareStep from "./scenario-flow/CompareStep.tsx";
import DoneStep from "./scenario-flow/DoneStep.tsx";
import LensStep from "./scenario-flow/LensStep.tsx";
import MarkStep from "./scenario-flow/MarkStep.tsx";
import ReviseStep from "./scenario-flow/ReviseStep.tsx";

type Step = "lens" | "mark" | "revise" | "compare" | "done";

export default function ScenarioFlowPage() {
  const { pid, sid } = useParams<{ pid: string; sid: string }>();
  const store = useDataStore();
  const navigate = useNavigate();
  const location = useLocation();

  const scenarioInputMethod: InputMethod =
    (location.state as { scenarioInputMethod?: InputMethod } | null)
      ?.scenarioInputMethod ?? "manual";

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
        setCompletedScenarioIds(cardResults.map((r) => r.scenarioId));
        setCompletedLensIds(
          lensResults.filter((r) => !r.isRepeat).map((r) => r.lensId),
        );
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  const { session } = useFlowSession(participant?.id, participant?.condition);
  const scenario = sid ? getScenario(sid) : undefined;

  const [step, setStep] = useState<Step>("lens");
  const [wrongCardMessage, setWrongCardMessage] = useState<string | null>(
    null,
  );
  const [lensChosenId, setLensChosenId] = useState<string | null>(null);
  const [lensInputMethod, setLensInputMethod] = useState<InputMethod | null>(
    null,
  );
  const [marked, setMarked] = useState<number[]>([]);
  const [revisionText, setRevisionText] = useState("");
  const [selectedStrategyIndex, setSelectedStrategyIndex] = useState<
    number | null
  >(null);
  const [shuffledStrategies] = useState(() =>
    scenario ? shuffle(scenario.revisionStrategies) : [],
  );

  const pageStartRef = useRef<number | null>(null);
  const stepStartRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    pageStartRef.current = Date.now();
    stepStartRef.current = Date.now();
  }, []);
  const [stepTimesMs, setStepTimesMs] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!wrongCardMessage) return;
    const t = setTimeout(() => setWrongCardMessage(null), 3000);
    return () => clearTimeout(t);
  }, [wrongCardMessage]);

  function recordStepTime(currentStep: Step): number {
    const now = Date.now();
    const elapsed = now - stepStartRef.current!;
    setStepTimesMs((prev) => ({
      ...prev,
      [currentStep]: (prev[currentStep] ?? 0) + elapsed,
    }));
    stepStartRef.current = now;
    return elapsed;
  }

  function advance(next: Step) {
    recordStepTime(step);
    setStep(next);
  }

  function logFlowEvent(
    type: EventType,
    payload: Record<string, unknown>,
    inputMethod: InputMethod | null = null,
  ) {
    if (!session || !pid) return;
    void store.logEvent({
      participantId: pid,
      sessionId: session.id,
      scenarioId: sid ?? null,
      type,
      payload,
      inputMethod,
      msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
    });
  }

  function handleLensResolved(lensId: string, inputMethod: InputMethod) {
    if (!scenario) return;
    const elapsed = recordStepTime("lens");
    setLensChosenId(lensId);
    setLensInputMethod(inputMethod);
    logFlowEvent(
      "lens_selected",
      {
        lensId,
        correct: isLensCorrect(lensId, scenario.targetLens),
        timeMs: elapsed,
      },
      inputMethod,
    );
    setStep("mark");
  }

  function handleWrongCardType() {
    setWrongCardMessage(
      "That is a scenario card. Scan one of the four lens cards.",
    );
    logFlowEvent("wrong_card_type", { expected: "lens" }, "qr");
  }

  function handleChangeLens() {
    setLensChosenId(null);
    setLensInputMethod(null);
    setMarked([]);
    logFlowEvent("lens_changed", {});
    advance("lens");
  }

  function handleToggleSentence(n: number) {
    setMarked((prev) => {
      const willMark = !prev.includes(n);
      logFlowEvent("sentence_toggled", { sentence: n, marked: willMark });
      return willMark ? [...prev, n] : prev.filter((x) => x !== n);
    });
  }

  function handleRevisionSubmit() {
    logFlowEvent("revision_requested", {
      hasText: revisionText.trim().length > 0,
      strategyIndex: selectedStrategyIndex,
    });
    advance("compare");
  }

  async function handleComplete() {
    if (!scenario || !session || !pid || !lensChosenId) return;
    const elapsed = Date.now() - stepStartRef.current!;
    const finalStepTimes = {
      ...stepTimesMs,
      compare: (stepTimesMs.compare ?? 0) + elapsed,
    };
    const totalMs = Date.now() - pageStartRef.current!;
    const { hits, falseAlarms, misses } = scoreMarking(
      marked,
      scenario.problematicSentences,
    );
    const strategy =
      selectedStrategyIndex !== null
        ? shuffledStrategies[selectedStrategyIndex]
        : null;
    const lensCorrect = isLensCorrect(lensChosenId, scenario.targetLens);

    await store.saveCardResult({
      participantId: pid,
      sessionId: session.id,
      scenarioId: scenario.id,
      lensChosen: lensChosenId,
      lensCorrect,
      scenarioInputMethod,
      lensInputMethod: lensInputMethod ?? "manual",
      markedSentences: marked,
      intendedSentences: scenario.problematicSentences,
      hits,
      falseAlarms,
      misses,
      revisionText,
      strategyText: strategy?.text ?? null,
      strategyQuality: strategy?.quality ?? null,
      stepTimesMs: finalStepTimes,
      totalMs,
    });

    logFlowEvent("card_completed", { lensCorrect, hits, falseAlarms, misses });

    vibrate([100, 50, 100]);
    playBeep(isSoundMuted());
    setCompletedScenarioIds((prev) => [...prev, scenario.id]);
    setStep("done");
  }

  async function handleEndSession() {
    if (!pid) return;
    if (session) {
      await store.endSession(session.id, true);
      logFlowEvent("session_end", { endedEarly: true });
    }
    await store.updateParticipant(pid, { status: "ended_early" });
    navigate(participant?.mode === "remote" ? "/ended" : "/");
  }

  async function handleFinishSession() {
    if (!pid) return;
    if (session) {
      await store.endSession(session.id, false);
      logFlowEvent("session_end", { endedEarly: false });
    }
    if (!inAppTests()) {
      await store.updateParticipant(pid, { status: "completed" });
    }
    navigate(`/p/${pid}/summary`, { replace: true });
  }

  if (loading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading…</p>
      </main>
    );
  }

  if (!participant || !pid || !scenario) {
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

  const chosenLens = lensChosenId ? getLens(lensChosenId) : undefined;
  const targetLens = getLens(scenario.targetLens);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <FlowTopBar
        participantId={participant.id}
        scenariosCompleted={Math.min(completedScenarioIds.length, 8)}
        lensesCompleted={Math.min(completedLensIds.length, 4)}
        onConfirmEnd={() => void handleEndSession()}
      />
      <main className="mx-auto w-full min-h-0 max-w-[720px] flex-1 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <h1 className="mb-4 text-xl font-bold text-slate-900">
          {scenario.title}
        </h1>

        {step === "lens" && (
          <LensStep
            scenario={scenario}
            lenses={lenses}
            onScreen={participant.mode === "remote"}
            wrongCardMessage={wrongCardMessage}
            onLensResolved={handleLensResolved}
            onWrongCardType={handleWrongCardType}
          />
        )}

        {step === "mark" && chosenLens && (
          <MarkStep
            scenario={scenario}
            lens={chosenLens}
            marked={marked}
            onToggleSentence={handleToggleSentence}
            onChangeLens={handleChangeLens}
            onContinue={() => advance("revise")}
          />
        )}

        {step === "revise" && (
          <ReviseStep
            shuffledStrategies={shuffledStrategies}
            revisionText={revisionText}
            onRevisionTextChange={setRevisionText}
            selectedStrategyIndex={selectedStrategyIndex}
            onSelectStrategy={setSelectedStrategyIndex}
            onSubmit={handleRevisionSubmit}
          />
        )}

        {step === "compare" && chosenLens && targetLens && (
          <CompareStep
            scenario={scenario}
            chosenLens={chosenLens}
            targetLens={targetLens}
            marked={marked}
            revisionText={revisionText}
            selectedStrategyText={
              selectedStrategyIndex !== null
                ? shuffledStrategies[selectedStrategyIndex].text
                : null
            }
            onComplete={() => void handleComplete()}
          />
        )}

        {step === "done" && (
          <DoneStep
            onScreen={participant.mode === "remote"}
            scenariosCompleted={completedScenarioIds.length}
            lensesCompleted={completedLensIds.length}
            onNextCard={() => navigate(`/p/${pid}/scan`)}
            onFinishSession={() => void handleFinishSession()}
          />
        )}
      </main>

      <ProgressStrips
        completedScenarioIds={completedScenarioIds}
        completedLensIds={completedLensIds}
      />
    </div>
  );
}
