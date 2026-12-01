import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";

export default function CardFlowPlaceholderPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pid) return;
    store.getParticipant(pid).then((p) => {
      setParticipant(p ?? null);
      setLoading(false);
    });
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

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm font-medium text-slate-500">{participant.id}</p>
      <h1 className="text-xl font-bold text-slate-900">Card flow</h1>
      <p className="text-sm text-slate-600">
        Registered with condition "cards", set order {participant.setOrder}.
        The scenario/lens scanning flow is built in Phase 4–5.
      </p>
      <Link
        to="/"
        className="min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900"
      >
        Back to home
      </Link>
    </main>
  );
}
