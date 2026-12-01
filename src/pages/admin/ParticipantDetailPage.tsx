import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminGate from "../../components/AdminGate.tsx";
import { getLens, getScenario } from "../../content/scenarios.ts";
import { useDataStore } from "../../data/context.tsx";
import type { CardResult, Participant } from "../../data/types.ts";

function resumeHref(participant: Participant): string {
  return participant.condition === "cards"
    ? `/p/${participant.id}/scan`
    : `/p/${participant.id}/sheet`;
}

function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function CardResultCard({ result }: { result: CardResult }) {
  const scenario = getScenario(result.scenarioId);
  const chosenLens = getLens(result.lensChosen);
  const targetLens = scenario ? getLens(scenario.targetLens) : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-md border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          {result.scenarioId} — {scenario?.title ?? "Unknown scenario"}
        </h3>
        <span className="text-xs text-slate-500">
          {new Date(result.completedAt).toLocaleString()}
        </span>
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-slate-700">
        <span>
          Lens chosen:{" "}
          <strong>
            {chosenLens ? `${chosenLens.symbol} ${chosenLens.name}` : result.lensChosen}
          </strong>{" "}
          ({result.lensInputMethod})
        </span>
        <span>
          {result.lensCorrect
            ? "✓ Correct"
            : `✗ Intended: ${targetLens ? `${targetLens.symbol} ${targetLens.name}` : "—"}`}
        </span>
        <span>Scenario input: {result.scenarioInputMethod}</span>
      </div>

      {scenario && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sentences marked (hits {result.hits}, false alarms{" "}
            {result.falseAlarms}, misses {result.misses})
          </p>
          {scenario.aiOutput.map((sentence) => {
            const wasMarked = result.markedSentences.includes(sentence.n);
            const wasIntended = result.intendedSentences.includes(sentence.n);
            if (!wasMarked && !wasIntended) return null;
            return (
              <div key={sentence.n} className="text-sm text-slate-700">
                <span className="font-medium">{sentence.n}.</span>{" "}
                {sentence.text}
                <span className="ml-2 inline-flex gap-1 text-xs">
                  {wasMarked && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      ✓ Participant's mark
                    </span>
                  )}
                  {wasIntended && (
                    <span className="rounded-full border border-slate-400 px-2 py-0.5 font-medium text-slate-700">
                      ◆ Intended
                    </span>
                  )}
                </span>
              </div>
            );
          })}
          {result.markedSentences.length === 0 && (
            <p className="text-sm text-slate-500">No sentences marked.</p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1 rounded-md bg-slate-50 p-2.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Revision request
        </p>
        {result.revisionText.trim() && (
          <p className="text-sm text-slate-800">
            <span className="font-medium">Typed by participant:</span> "
            {result.revisionText}"
          </p>
        )}
        {result.strategyText && (
          <p className="text-sm text-slate-800">
            <span className="font-medium">Selected strategy</span>{" "}
            <span className="text-xs text-slate-500">
              (quality: {result.strategyQuality})
            </span>
            : {result.strategyText}
          </p>
        )}
        {!result.revisionText.trim() && !result.strategyText && (
          <p className="text-sm text-slate-500">
            Nothing recorded for this card.
          </p>
        )}
      </div>

      <p className="text-xs text-slate-400">
        Total time: {formatMs(result.totalMs)}
      </p>
    </div>
  );
}

function ParticipantDetailDashboard() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [results, setResults] = useState<CardResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      const p = await store.getParticipant(pid);
      const r = await store.listCardResults({
        participantId: pid,
        includeDemo: true,
      });
      if (!cancelled) {
        setParticipant(p ?? null);
        setResults(
          [...r].sort((a, b) => (a.completedAt < b.completedAt ? -1 : 1)),
        );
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
          to="/admin"
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to facilitator area
        </Link>
      </main>
    );
  }

  const resumable =
    participant.status === "registered" || participant.status === "in_progress";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-4 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">
          {participant.id}
        </h1>
        <Link
          to="/admin"
          className="text-sm font-semibold text-slate-700 underline underline-offset-2"
        >
          Back to facilitator area
        </Link>
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-slate-700">
        <span>Condition: {participant.condition}</span>
        <span>Set order: {participant.setOrder}</span>
        <span>Status: {participant.status}</span>
        <span>{results.length} / 8 completed</span>
      </div>

      {resumable && (
        <Link
          to={resumeHref(participant)}
          className="flex min-h-11 w-fit items-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
        >
          Continue session
        </Link>
      )}

      <div className="flex flex-col gap-3">
        {results.map((r) => (
          <CardResultCard key={r.id} result={r} />
        ))}
        {results.length === 0 && (
          <p className="text-sm text-slate-500">
            No cards completed by this participant yet.
          </p>
        )}
      </div>
    </main>
  );
}

export default function ParticipantDetailPage() {
  return (
    <AdminGate>
      <ParticipantDetailDashboard />
    </AdminGate>
  );
}
