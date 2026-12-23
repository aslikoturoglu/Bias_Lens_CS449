import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";
import { resumeStatusLabel } from "../lib/homeResume.ts";
import { inAppTests, participantPath } from "../lib/inAppTests.ts";
import { loadStudyStage, type StudyStage } from "../lib/studyProgress.ts";
import Modal from "../components/Modal.tsx";
import SyncBadge from "../components/SyncBadge.tsx";
import { hideFromHome, isHiddenFromHome } from "../lib/settings.ts";
import { SECONDARY_BUTTON } from "../lib/ui.ts";
import { TrashIcon } from "./admin/icons.tsx";

interface ResumableParticipant {
  participant: Participant;
  statusLabel: string;
}

export default function HomePage() {
  const store = useDataStore();
  const [loading, setLoading] = useState(true);
  const [resumable, setResumable] = useState<ResumableParticipant[]>([]);
  const [pendingRemove, setPendingRemove] = useState<Participant | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const participants = (await store.listParticipants()).filter(
        (p) =>
          p.condition === "cards" &&
          p.status !== "ended_early" &&
          !isHiddenFromHome(p),
      );
      const cardResults = await store.listCardResults({ includeDemo: true });
      const cardsByParticipant = new Map<string, Set<string>>();
      for (const r of cardResults) {
        const done = cardsByParticipant.get(r.participantId) ?? new Set();
        cardsByParticipant.set(r.participantId, done.add(r.scenarioId));
      }

      const stageByParticipant = new Map<string, StudyStage>(
        await Promise.all(
          participants.map(
            async (p) => [p.id, await loadStudyStage(store, p.id)] as const,
          ),
        ),
      );

      if (cancelled) return;
      setResumable(
        participants
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
          .map((p) => ({
            participant: p,
            statusLabel: resumeStatusLabel(
              p,
              cardsByParticipant.get(p.id)?.size ?? 0,
              inAppTests() ? stageByParticipant.get(p.id) : undefined,
            ),
          })),
      );
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [store]);

  function handleRemove() {
    if (!pendingRemove) return;
    hideFromHome(pendingRemove);
    setResumable((list) =>
      list.filter(({ participant }) => participant.id !== pendingRemove.id),
    );
    setPendingRemove(null);
  }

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
            No one to continue on this device.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {resumable.map(({ participant: p, statusLabel }) => (
              <li key={p.id} className="flex gap-2">
                <Link
                  to={participantPath(p)}
                  className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <span>{p.id}</span>
                  <span className="text-slate-500">{statusLabel}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setPendingRemove(p)}
                  aria-label={`Remove ${p.id} from this list`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-500 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <TrashIcon className="h-5 w-5" aria-hidden="true" />
                </button>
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

      <Modal
        open={pendingRemove !== null}
        onClose={() => setPendingRemove(null)}
        title="Remove from this list?"
      >
        <p className="text-sm text-slate-700">
          {pendingRemove?.id} will no longer be listed on this phone's home
          screen. Their answers are kept, and the facilitator area still shows
          them.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingRemove(null)}
            className={SECONDARY_BUTTON}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleRemove}
            className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Remove
          </button>
        </div>
      </Modal>
    </main>
  );
}
