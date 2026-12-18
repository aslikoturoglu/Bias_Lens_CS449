import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { Participant, Session } from "../data/types.ts";
import { resumeStatusLabel } from "../lib/homeResume.ts";
import { loadStudyStage, type StudyStage } from "../lib/studyProgress.ts";
import SyncBadge from "../components/SyncBadge.tsx";

function resumeHref(participant: Participant): string {
  if (!participant.isDemo) return `/p/${participant.id}/study`;
  return participant.condition === "cards"
    ? `/p/${participant.id}/scan`
    : `/p/${participant.id}/sheet`;
}

interface ResumableParticipant {
  participant: Participant;
  statusLabel: string;
}

export default function HomePage() {
  const store = useDataStore();
  const [loading, setLoading] = useState(true);
  const [resumable, setResumable] = useState<ResumableParticipant[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const participants = (await store.listParticipants()).filter(
        (p) => p.status !== "ended_early",
      );
      const cardResults = await store.listCardResults({ includeDemo: true });
      const cardCountByParticipant = new Map<string, number>();
      for (const r of cardResults) {
        cardCountByParticipant.set(
          r.participantId,
          (cardCountByParticipant.get(r.participantId) ?? 0) + 1,
        );
      }

      const stageByParticipant = new Map<string, StudyStage>(
        await Promise.all(
          participants.map(
            async (p) => [p.id, await loadStudyStage(store, p.id)] as const,
          ),
        ),
      );
      const sheetSessionsByParticipant = new Map<string, Session | undefined>();
      await Promise.all(
        participants
          .filter((p) => p.condition === "sheet" && p.status !== "completed")
          .map(async (p) => {
            const sessions = await store.listSessionsByParticipant(p.id);
            sheetSessionsByParticipant.set(
              p.id,
              sessions.find((s) => s.endedAt === null),
            );
          }),
      );

      if (cancelled) return;
      setResumable(
        participants
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map((p) => ({
            participant: p,
            statusLabel: resumeStatusLabel(
              p,
              cardCountByParticipant.get(p.id) ?? 0,
              sheetSessionsByParticipant.get(p.id),
              Date.now(),
              stageByParticipant.get(p.id),
            ),
          })),
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-4 px-4 py-[max(1rem,env(safe-area-inset-top))]"
      style={{ paddingBottom: "max(1rem,env(safe-area-inset-bottom))" }}
    >
      <h1 className="mt-8 text-3xl font-bold text-slate-900">Bias Lens</h1>
      <p className="text-slate-600">
        Scan the card, find the problem, fix it.
      </p>

      <Link
        to="/register"
        className="flex min-h-11 items-center justify-center rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Start new participant
      </Link>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Continue a participant
        </h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : resumable.length === 0 ? (
          <p className="text-sm text-slate-500">
            No participants on this device yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {resumable.map(({ participant: p, statusLabel }) => (
              <li key={p.id}>
                <Link
                  to={resumeHref(p)}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <span>{p.id}</span>
                  <span className="text-slate-500">{statusLabel}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link
        to="/admin"
        className="flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Facilitator area
      </Link>

      <div className="mt-auto flex flex-col gap-1 pb-4 text-xs text-slate-400">
        {store.backend === "remote" ? (
          <span>
            v0.2.0 · Stored on this device and in the study database ·{" "}
            <SyncBadge />
          </span>
        ) : (
          <span>v0.2.0 · Stored on this device</span>
        )}
        <Link to="/privacy" className="underline underline-offset-2">
          Privacy note
        </Link>
      </div>
    </main>
  );
}
