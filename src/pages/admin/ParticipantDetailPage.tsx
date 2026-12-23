import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import AdminGate from "../../components/AdminGate.tsx";
import { getLensChallenge } from "../../content/lensChallenges.ts";
import { getLens, getScenario } from "../../content/scenarios.ts";
import { useDataStore } from "../../data/context.tsx";
import { teamApi } from "../../data/teamApi.ts";
import type {
  CardResult,
  LensChallengeResult,
  Participant,
  Session,
} from "../../data/types.ts";
import { distinctIds } from "../../lib/cardProgress.ts";
import { summarizeLensChallenges } from "../../lib/lensProgress.ts";
import { isFinished } from "../../lib/participantSummary.ts";
import { teamDataToView } from "../../lib/teamView.ts";
import { CorrectnessBadge, StatusBadge } from "./badges.tsx";

function resumeHref(participant: Participant): string {
  return participant.condition === "cards"
    ? `/p/${participant.id}/scan`
    : `/p/${participant.id}/sheet`;
}

function formatMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function scenariosDone(results: CardResult[]): number {
  return distinctIds(results.map((r) => r.scenarioId)).length;
}

type SentenceKind = "hit" | "falseAlarm" | "miss";

const SENTENCE_STYLE: Record<
  SentenceKind,
  { border: string; bg: string; kind: "correct" | "incorrect" | "missed"; label: string }
> = {
  hit: {
    border: "border-emerald-400",
    bg: "bg-emerald-50/60",
    kind: "correct",
    label: "Correctly flagged",
  },
  falseAlarm: {
    border: "border-red-400",
    bg: "bg-red-50/60",
    kind: "incorrect",
    label: "Flagged, not an issue",
  },
  miss: {
    border: "border-amber-400",
    bg: "bg-amber-50/60",
    kind: "missed",
    label: "Missed — was an issue",
  },
};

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

      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
        <span>
          Lens chosen:{" "}
          <strong>
            {chosenLens ? `${chosenLens.symbol} ${chosenLens.name}` : result.lensChosen}
          </strong>{" "}
          ({result.lensInputMethod})
        </span>
        <CorrectnessBadge
          kind={result.lensCorrect ? "correct" : "incorrect"}
          label={
            result.lensCorrect
              ? "Correct lens"
              : `Wrong lens — intended ${
                  targetLens ? `${targetLens.symbol} ${targetLens.name}` : "—"
                }`
          }
        />
        <span className="text-slate-500">
          Scenario input: {result.scenarioInputMethod}
        </span>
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
            let kind: SentenceKind | null = null;
            if (wasMarked && wasIntended) kind = "hit";
            else if (wasMarked && !wasIntended) kind = "falseAlarm";
            else if (!wasMarked && wasIntended) kind = "miss";
            if (!kind) return null;
            const style = SENTENCE_STYLE[kind];
            return (
              <div
                key={sentence.n}
                className={`flex flex-wrap items-center gap-2 rounded border-l-4 p-2 text-sm text-slate-700 ${style.border} ${style.bg}`}
              >
                <span className="font-medium">{sentence.n}.</span>
                <span className="flex-1">{sentence.text}</span>
                <CorrectnessBadge kind={style.kind} label={style.label} />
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

function LensResultCard({ result }: { result: LensChallengeResult }) {
  const lens = getLens(result.lensId);
  const challenge = getLensChallenge(result.lensId);
  const chosenOption = challenge?.options.find(
    (o) => o.id === result.chosenOptionId,
  );

  return (
    <div className="flex flex-col gap-2 rounded-md border border-slate-200 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          {result.lensId} — {lens?.name ?? "Unknown lens"}
          {result.isRepeat && (
            <span className="ml-2 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
              Repeat
            </span>
          )}
        </h3>
        <span className="text-xs text-slate-500">
          {new Date(result.completedAt).toLocaleString()}
        </span>
      </div>

      <p className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <CorrectnessBadge kind={result.correct ? "correct" : "incorrect"} />
        chose <strong>{result.chosenCategory}</strong>
        {chosenOption && <>: "{chosenOption.text}"</>} ({result.inputMethod})
      </p>

      <p className="text-xs text-slate-400">
        Option order shown: {result.optionOrder.join(", ")} · Time to answer:{" "}
        {formatMs(result.timeToAnswerMs)}
      </p>
    </div>
  );
}

interface AttemptGroup {
  session: Session;
  attemptNumber: number;
  cardResults: CardResult[];
  lensResults: LensChallengeResult[];
}

function AttemptSection({ group }: { group: AttemptGroup }) {
  const { session, attemptNumber, cardResults, lensResults } = group;
  const lensSummary = summarizeLensChallenges(lensResults);

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-slate-900">
          Attempt {attemptNumber}
        </h3>
        <StatusBadge finished={session.endedAt !== null} />
        <span
          className="font-mono text-xs text-slate-400"
          title="Session id — used for database lookups only"
        >
          {session.id}
        </span>
      </div>
      <div className="flex flex-wrap gap-4 text-sm text-slate-700">
        <span>Started: {formatDate(session.startedAt)}</span>
        <span>
          Ended: {session.endedAt ? formatDate(session.endedAt) : "—"}
        </span>
        <span>{scenariosDone(cardResults)} / 8 scenarios completed</span>
        <span>
          {lensSummary.completed}/4 lens challenges completed,{" "}
          {lensSummary.correct}/4 correct
        </span>
      </div>

      <h4 className="text-sm font-semibold text-slate-900">Scenario cards</h4>
      <div className="flex flex-col gap-3">
        {cardResults.map((r) => (
          <CardResultCard key={r.id} result={r} />
        ))}
        {cardResults.length === 0 && (
          <p className="text-sm text-slate-500">
            No cards completed in this attempt.
          </p>
        )}
      </div>

      <h4 className="text-sm font-semibold text-slate-900">Lens challenges</h4>
      <div className="flex flex-col gap-3">
        {lensResults.map((r) => (
          <LensResultCard key={r.id} result={r} />
        ))}
        {lensResults.length === 0 && (
          <p className="text-sm text-slate-500">
            No lens challenges completed in this attempt.
          </p>
        )}
      </div>
    </div>
  );
}

function ParticipantDetailDashboard() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [results, setResults] = useState<CardResult[]>([]);
  const [lensResults, setLensResults] = useState<LensChallengeResult[]>([]);
  const [onThisPhone, setOnThisPhone] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    (async () => {
      let p = await store.getParticipant(pid);
      let [s, r, lr] = await Promise.all([
        store.listSessionsByParticipant(pid),
        store.listCardResults({ participantId: pid, includeDemo: true }),
        store.listLensChallengeResults({
          participantId: pid,
          includeDemo: true,
        }),
      ]);
      const local = p !== undefined;
      // Registered on another phone: read the team's copy instead.
      if (!local && store.backend === "remote" && teamApi.isSignedIn()) {
        try {
          const view = teamDataToView(await teamApi.loadAll());
          const own = <T extends { participantId: string }>(rows: T[]) =>
            rows.filter((row) => row.participantId === pid);
          p = view.participants.find((row) => row.id === pid);
          s = own(view.sessions);
          r = own(view.cardResults);
          lr = own(view.lensResults);
        } catch {
          // Signed out or offline: show "not found" as before.
        }
      }
      if (!cancelled) {
        setOnThisPhone(local);
        setParticipant(p ?? null);
        setSessions(
          [...s].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1)),
        );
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
          to="/admin"
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to facilitator area
        </Link>
      </main>
    );
  }

  const resumable = onThisPhone && !isFinished(participant.status);
  const lensSummary = summarizeLensChallenges(lensResults);

  const attemptGroups: AttemptGroup[] = sessions.map((session, index) => ({
    session,
    attemptNumber: index + 1,
    cardResults: results.filter((r) => r.sessionId === session.id),
    lensResults: lensResults.filter((r) => r.sessionId === session.id),
  }));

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
        <StatusBadge finished={isFinished(participant.status)} />
        {!onThisPhone && <span>Registered on another phone</span>}
        <span>{attemptGroups.length} attempt{attemptGroups.length === 1 ? "" : "s"}</span>
        <span>{scenariosDone(results)} / 8 scenarios completed overall</span>
        <span>
          {lensSummary.completed}/4 lens challenges completed,{" "}
          {lensSummary.correct}/4 correct overall
        </span>
      </div>

      {resumable && (
        <Link
          to={resumeHref(participant)}
          className="flex min-h-11 w-fit items-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
        >
          Continue session
        </Link>
      )}

      <div className="flex flex-col gap-4">
        {attemptGroups.map((group) => (
          <AttemptSection key={group.session.id} group={group} />
        ))}
        {attemptGroups.length === 0 && (
          <p className="text-sm text-slate-500">
            This participant hasn't started any attempt yet.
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
