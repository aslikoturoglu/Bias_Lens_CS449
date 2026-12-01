import { useEffect, useState } from "react";
import { useDataStore } from "../data/context.tsx";
import type { Condition, Session } from "../data/types.ts";

/**
 * Reuses the participant's open session (endedAt === null) if one exists,
 * otherwise creates one. Lets a participant resume a flow screen after a
 * reload without starting a new session each time.
 */
export function useFlowSession(
  participantId: string | undefined,
  condition: Condition | undefined,
) {
  const store = useDataStore();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    if (!participantId || !condition) return;
    let cancelled = false;
    (async () => {
      const sessions = await store.listSessionsByParticipant(participantId);
      const open = sessions.find((s) => s.endedAt === null);
      if (open) {
        if (!cancelled) setSession(open);
        return;
      }
      const created = await store.createSession({ participantId, condition });
      await store.logEvent({
        participantId,
        sessionId: created.id,
        scenarioId: null,
        type: "session_start",
        payload: {},
        inputMethod: null,
        msSinceSessionStart: 0,
      });
      if (!cancelled) setSession(created);
    })();
    return () => {
      cancelled = true;
    };
  }, [store, participantId, condition]);

  return { session, loading: session === null };
}
