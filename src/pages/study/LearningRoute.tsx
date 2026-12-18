import { useEffect, useState, type ReactNode } from "react";
import { Navigate, useParams } from "react-router";
import CenterMessage from "../../components/CenterMessage.tsx";
import { useDataStore } from "../../data/context.tsx";
import { loadStudyStage } from "../../lib/studyProgress.ts";

/**
 * Keeps the card and sheet screens closed outside the learning step, so the
 * back button cannot reopen the material during the second test. Demo
 * participants may go anywhere.
 */
export default function LearningRoute({ children }: { children: ReactNode }) {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (!pid) return;
    let cancelled = false;
    void (async () => {
      const participant = await store.getParticipant(pid);
      const ok =
        !participant ||
        participant.isDemo ||
        (await loadStudyStage(store, pid)) === "learn";
      if (!cancelled) setAllowed(ok);
    })();
    return () => {
      cancelled = true;
    };
  }, [store, pid]);

  if (allowed === null) return <CenterMessage>Loading…</CenterMessage>;
  return allowed ? children : <Navigate to={`/p/${pid}/study`} replace />;
}
