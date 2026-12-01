import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { CardResult, Participant } from "../data/types.ts";

export default function SummaryPage() {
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
        setResults(r);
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
          className="min-h-11 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </main>
    );
  }

  const totalMs = results.reduce((sum, r) => sum + r.totalMs, 0);
  const minutes = Math.max(1, Math.round(totalMs / 60000));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-4 px-4 text-center">
      <div
        aria-hidden="true"
        className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
      >
        ✓
      </div>
      <h1 className="text-xl font-bold text-slate-900">Thank you!</h1>
      <p className="text-sm text-slate-700">
        You completed {results.length} / 8 cards in about {minutes} minute
        {minutes === 1 ? "" : "s"}.
      </p>
      <p className="text-sm text-slate-600">
        Please hand the phone back to the facilitator.
      </p>
    </main>
  );
}
