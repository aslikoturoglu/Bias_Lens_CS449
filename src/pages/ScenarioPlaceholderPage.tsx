import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import FlowTopBar from "../components/FlowTopBar.tsx";
import { getScenario } from "../content/scenarios.ts";
import { useDataStore } from "../data/context.tsx";
import type { Participant } from "../data/types.ts";
import { useFlowSession } from "../hooks/useFlowSession.ts";

export default function ScenarioPlaceholderPage() {
  const { pid, sid } = useParams<{ pid: string; sid: string }>();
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

  const { session } = useFlowSession(participant?.id, participant?.condition);
  const scenario = sid ? getScenario(sid) : undefined;

  async function handleEndSession() {
    if (!pid) return;
    if (session) await store.endSession(session.id, true);
    await store.updateParticipant(pid, { status: "ended_early" });
    window.location.hash = "#/";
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

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowTopBar
        participantId={participant.id}
        completed={0}
        onConfirmEnd={() => void handleEndSession()}
      />
      <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <h1 className="text-xl font-bold text-slate-900">{scenario.title}</h1>
        <p className="text-sm text-slate-600">
          Scenario {scenario.id} loaded successfully. Reading the AI output,
          scanning a lens card and the rest of the flow are built in Phase 5.
        </p>
        <Link
          to={`/p/${pid}/scan`}
          className="min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900"
        >
          Back to scan
        </Link>
      </main>
    </div>
  );
}
