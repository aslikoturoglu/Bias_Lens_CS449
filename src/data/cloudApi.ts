import type { UnsyncedBatch } from "./LocalDataStore.ts";
import type {
  Condition,
  RegisterParticipantInput,
  SetOrder,
  StudyMode,
} from "./types.ts";

export interface CloudParticipant {
  id: string;
  mode: StudyMode;
  isDemo: boolean;
  condition: Condition;
  setOrder: SetOrder;
}

export interface CloudDay7 extends CloudParticipant {
  postTestAt: string | null;
  answeredItemIds: string[];
}

/**
 * The only four things the public website can ask the online database to do
 * (see supabase/schema.sql).
 */
export interface CloudApi {
  register(input: RegisterParticipantInput): Promise<CloudParticipant>;
  push(batch: UnsyncedBatch): Promise<void>;
  /** Into the separate contact list, never next to the answers. */
  saveContact(token: string, fullName: string): Promise<void>;
  day7(token: string): Promise<CloudDay7 | null>;
}

/**
 * code is the database's own error name (e.g. "invalid_code"), or "offline"
 * when no usable answer arrived and trying again later makes sense.
 */
export class CloudError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = "CloudError";
    this.code = code;
  }
}

const TIMEOUT_MS = 15_000;

export class SupabaseCloudApi implements CloudApi {
  private readonly url: string;
  private readonly key: string;

  constructor(url: string, publishableKey: string) {
    this.url = url.replace(/\/+$/, "");
    this.key = publishableKey;
  }

  register(input: RegisterParticipantInput): Promise<CloudParticipant> {
    return this.rpc("register_participant", {
      p_token: input.token,
      p_mode: input.mode,
      p_is_demo: input.isDemo,
      p_consent: input.consent,
      p_device_id: input.deviceId,
      p_code: input.facilitatorCode ?? null,
      ...(input.condition && !input.isDemo
        ? { p_condition: input.condition }
        : {}),
    });
  }

  async push(batch: UnsyncedBatch): Promise<void> {
    await this.rpc("push_records", {
      p_token: batch.token,
      p_records: batch.records.map(({ id, kind, updatedAt, data }) => ({
        id,
        kind,
        updatedAt,
        data,
      })),
      p_status: batch.status?.value ?? null,
      p_status_at: batch.status?.updatedAt ?? null,
    });
  }

  async saveContact(token: string, fullName: string): Promise<void> {
    await this.rpc("save_contact", { p_token: token, p_full_name: fullName });
  }

  day7(token: string): Promise<CloudDay7 | null> {
    return this.rpc("day7_lookup", { p_token: token });
  }

  private async rpc<T>(name: string, args: object): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.url}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { apikey: this.key, "Content-Type": "application/json" },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new CloudError("offline");
    }
    if (response.ok) return (await response.json()) as T;
    if (response.status >= 500 || response.status === 429) {
      throw new CloudError("offline");
    }
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new CloudError(body?.message ?? `http_${response.status}`);
  }
}
