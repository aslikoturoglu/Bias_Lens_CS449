import type { CloudParticipantRow, TeamData } from "../data/teamApi.ts";
import type {
  CardResult,
  LensChallengeResult,
  Participant,
  Session,
} from "../data/types.ts";

/** What the facilitator list and detail page show. */
export interface ParticipantView {
  participants: Participant[];
  sessions: Session[];
  cardResults: CardResult[];
  lensResults: LensChallengeResult[];
}

function toParticipant(row: CloudParticipantRow): Participant {
  return {
    schemaVersion: 1,
    id: row.id,
    condition: row.condition,
    setOrder: row.set_order,
    isDemo: row.is_demo,
    consent: row.consent,
    status: row.status,
    deviceId: row.device_id ?? "",
    mode: row.mode,
    createdAt: row.created_at,
    updatedAt: row.status_at ?? row.created_at,
    syncedAt: row.created_at,
  };
}

/** The online copy holds every record exactly as a phone stored it. */
export function teamDataToView(data: TeamData): ParticipantView {
  const pick = <T extends { updatedAt: string }>(kind: string): T[] =>
    data.records
      .filter((r) => r.kind === kind)
      .map((r) => {
        const row = r.data as T;
        return { ...row, syncedAt: row.updatedAt };
      });
  return {
    participants: data.participants.map(toParticipant),
    sessions: pick<Session>("session"),
    cardResults: pick<CardResult>("card_result"),
    lensResults: pick<LensChallengeResult>("lens_result"),
  };
}

function union<T extends { id: string; updatedAt: string }>(
  online: T[],
  local: T[],
  localWins: boolean,
): T[] {
  const byId = new Map(online.map((row) => [row.id, row]));
  for (const row of local) {
    const other = byId.get(row.id);
    if (!other || localWins || row.updatedAt >= other.updatedAt) {
      byId.set(row.id, row);
    }
  }
  return [...byId.values()];
}

/** Everyone in the database plus what this phone has not sent yet. This
 * phone's own participant rows win: they also hold the token and offline
 * demos that never reach the database. */
export function mergeViews(
  online: ParticipantView,
  local: ParticipantView,
): ParticipantView {
  return {
    participants: union(online.participants, local.participants, true),
    sessions: union(online.sessions, local.sessions, false),
    cardResults: union(online.cardResults, local.cardResults, false),
    lensResults: union(online.lensResults, local.lensResults, false),
  };
}
