import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";

function resumeHref(participant: Participant): string {
  return participant.condition === "cards"
    ? `/p/${participant.id}/scan`
    : `/p/${participant.id}/sheet`;
}

export default function HomePage() {
  const store = useDataStore();
  const [loading, setLoading] = useState(true);
  const [unfinished, setUnfinished] = useState<Participant[]>([]);

  useEffect(() => {
    store.listParticipants().then((participants) => {
      setUnfinished(
        participants
          .filter((p) => p.status === "registered" || p.status === "in_progress")
          .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      );
      setLoading(false);
    });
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
        ) : unfinished.length === 0 ? (
          <p className="text-sm text-slate-500">
            No unfinished participants on this device.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {unfinished.map((p) => (
              <li key={p.id}>
                <Link
                  to={resumeHref(p)}
                  className="flex min-h-11 items-center justify-between rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                >
                  <span>{p.id}</span>
                  <span className="text-slate-500">
                    {p.condition === "cards" ? "Cards" : "Information sheet"}
                  </span>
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
        <span>v0.1.0 · Stored on this device</span>
        <Link to="/privacy" className="underline underline-offset-2">
          Privacy note
        </Link>
      </div>
    </main>
  );
}
