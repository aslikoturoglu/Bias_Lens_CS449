import { useNavigate } from "react-router";
import { useDataStore } from "../data/context.tsx";
import type { Participant, Session } from "../data/types.ts";
import { hasInAppTests } from "../lib/inAppTests.ts";

/**
 * Closes the card activity from any card screen. With every card done it
 * counts as finished, whichever button was used and whichever card came last;
 * otherwise the participant stopped early.
 */
export function useEndCards(
  participant: Participant | null,
  session: Session | null,
  allDone: boolean,
) {
  const store = useDataStore();
  const navigate = useNavigate();

  return async function endCards() {
    if (!participant) return;
    const { id, mode } = participant;
    if (session) {
      await store.endSession(session.id, !allDone);
      await store.logEvent({
        participantId: id,
        sessionId: session.id,
        scenarioId: null,
        type: "session_end",
        payload: { endedEarly: !allDone },
        inputMethod: null,
        msSinceSessionStart: Date.now() - new Date(session.startedAt).getTime(),
      });
    }
    if (!allDone) {
      await store.updateParticipant(id, { status: "ended_early" });
      navigate(mode === "remote" ? "/ended" : "/");
      return;
    }
    if (!hasInAppTests(participant)) {
      await store.updateParticipant(id, { status: "completed" });
    }
    navigate(`/p/${id}/summary`, { replace: true });
  };
}
