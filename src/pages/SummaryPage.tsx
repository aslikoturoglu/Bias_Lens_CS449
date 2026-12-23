import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { CardResult, LensChallengeResult, Participant } from "../data/types.ts";
import { summarizeLensChallenges } from "../lib/lensProgress.ts";
import { distinctIds } from "../lib/cardProgress.ts";
import { hasInAppTests } from "../lib/inAppTests.ts";
import { PRIMARY_BUTTON } from "../lib/ui.ts";
import { UnsavedNotice } from "./study/StudyDone.tsx";

export default function SummaryPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [results, setResults] = useState<CardResult[]>([]);
  const [lensResults, setLensResults] = useState<LensChallengeResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      const p = await store.getParticipant(pid);
      const [r, lr] = await Promise.all([
        store.listCardResults({ participantId: pid, includeDemo: true }),
        store.listLensChallengeResults({
          participantId: pid,
          includeDemo: true,
        }),
      ]);
      if (!cancelled) {
        setParticipant(p ?? null);
        setResults(r);
        setLensResults(lr);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  if (loading) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] items-center justify-center px-4">
        <p className="text-sm text-slate-500">Loading…</p>
      </main>
    );
  }

  if (!participant) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700">
          No participant found with ID "{pid}".
        </p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </main>
    );
  }

  const totalMs = results.reduce((sum, r) => sum + r.totalMs, 0);
  const minutes = Math.max(1, Math.round(totalMs / 60000));
  const testsFollow = hasInAppTests(participant);
  const scenariosDone = distinctIds(results.map((r) => r.scenarioId)).length;
  const { completed: lensesCompleted } = summarizeLensChallenges(lensResults);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-4 px-4 text-center">
      <div
        aria-hidden="true"
        className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
      >
        ✓
      </div>
      <h1 className="text-xl font-bold text-slate-900">
        {testsFollow ? "Cards completed" : "Thank you!"}
      </h1>
      <p className="text-sm text-slate-700">
        <span aria-label={`Scenarios completed: ${scenariosDone} of 8`}>
          Scenarios: {scenariosDone}/8
        </span>
        {" · "}
        <span aria-label={`Bias lenses completed: ${lensesCompleted} of 4`}>
          Bias lenses: {lensesCompleted}/4
        </span>
      </p>
      {scenariosDone > 0 && (
        <p className="text-sm text-slate-700">
          About {minutes} minute{minutes === 1 ? "" : "s"} spent on the
          scenario cards.
        </p>
      )}
      <UnsavedNotice />
      <p className="text-sm text-slate-600">
        {testsFollow
          ? "Next is a second short reading test."
          : "Please hand the phone back to the facilitator."}
      </p>
      <Link
        to={testsFollow ? `/p/${participant.id}/study` : "/"}
        replace
        className={PRIMARY_BUTTON}
      >
        {testsFollow ? "Continue" : "Back to home"}
      </Link>
    </main>
  );
}
