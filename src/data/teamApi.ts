import type { AnswerKeyItem } from "../lib/studyScoring.ts";
import type { RecordKind } from "./LocalDataStore.ts";
import type {
  Condition,
  ConsentState,
  ParticipantStatus,
  SetOrder,
  StudyMode,
} from "./types.ts";

export interface CloudParticipantRow {
  id: string;
  token: string;
  mode: StudyMode;
  is_demo: boolean;
  condition: Condition;
  set_order: SetOrder;
  consent: ConsentState;
  status: ParticipantStatus;
  created_at: string;
  status_at?: string;
  device_id?: string;
}

export interface CloudRecordRow {
  id: string;
  participant_id: string;
  kind: RecordKind;
  data: object;
}

export interface CloudContactRow {
  participant_id: string;
  full_name: string;
}

export interface TeamData {
  participants: CloudParticipantRow[];
  records: CloudRecordRow[];
  answerKey: AnswerKeyItem[];
  /** Names of in-person participants. Exported only while "Show names" is on. */
  contacts: CloudContactRow[];
}

const PAGE_SIZE = 1000;
const SESSION_KEY = "bl_team_session";

export class SignedOutError extends Error {}

/** Signed-in access for the team. The database itself decides what a signed-in
 * account may read, so nothing here is a security boundary. */
export class TeamApi {
  private readonly url: string;
  private readonly key: string;

  constructor(url: string, publishableKey: string) {
    this.url = url.replace(/\/+$/, "");
    this.key = publishableKey;
  }

  isSignedIn(): boolean {
    return sessionStorage.getItem(SESSION_KEY) !== null;
  }

  signOut(): void {
    sessionStorage.removeItem(SESSION_KEY);
  }

  async signIn(email: string, password: string): Promise<boolean> {
    const response = await fetch(
      `${this.url}/auth/v1/token?grant_type=password`,
      {
        method: "POST",
        headers: { apikey: this.key, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      },
    );
    if (response.status >= 500) throw new Error("unavailable");
    if (!response.ok) return false;
    const { access_token } = (await response.json()) as { access_token: string };
    sessionStorage.setItem(SESSION_KEY, access_token);
    return true;
  }

  async loadAll(): Promise<TeamData> {
    const [participants, records, answerKey, contacts] = await Promise.all([
      this.readTable<CloudParticipantRow>("participants", "number"),
      this.readTable<CloudRecordRow>("records", "id"),
      this.readTable<AnswerKeyItem>("answer_key", "item_id"),
      // A database without the contact list still shows everything else.
      this.readTable<CloudContactRow>("contacts", "participant_id").catch(
        (error: unknown) => {
          if (error instanceof SignedOutError) throw error;
          return [];
        },
      ),
    ]);
    return { participants, records, answerKey, contacts };
  }

  async deleteParticipant(id: string): Promise<void> {
    await this.request(`participants?id=eq.${encodeURIComponent(id)}`, "DELETE");
  }

  private async readTable<T>(table: string, order: string): Promise<T[]> {
    const rows: T[] = [];
    for (;;) {
      const response = await this.request(
        `${table}?select=*&order=${order}&limit=${PAGE_SIZE}&offset=${rows.length}`,
      );
      const page = (await response.json()) as T[];
      rows.push(...page);
      if (page.length === 0 || page.length < PAGE_SIZE) return rows;
    }
  }

  private async request(path: string, method = "GET"): Promise<Response> {
    const response = await fetch(`${this.url}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: this.key,
        Authorization: `Bearer ${sessionStorage.getItem(SESSION_KEY) ?? ""}`,
      },
    });
    if (response.status === 401) {
      this.signOut();
      throw new SignedOutError();
    }
    if (!response.ok) throw new Error(`Database answered ${response.status}`);
    return response;
  }
}

/** The one instance the facilitator pages share, so signing in once is enough. */
export const teamApi = new TeamApi(
  import.meta.env.VITE_SUPABASE_URL ?? "",
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
);
