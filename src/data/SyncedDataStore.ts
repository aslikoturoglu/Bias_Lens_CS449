import { formatParticipantId } from "../lib/registration.ts";
import { CloudError, type CloudApi } from "./cloudApi.ts";
import { LocalDataStore, type UnsyncedBatch } from "./LocalDataStore.ts";
import type {
  Contact,
  Day7Access,
  NewContactInput,
  Participant,
  RegisterParticipantInput,
  SyncStatus,
} from "./types.ts";

const SYNC_DELAY_MS = 500;
const RETRY_DELAYS_MS = [3_000, 10_000, 30_000, 60_000];
const MAX_RECORDS_PER_PUSH = 100;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Writes to the phone first and copies to the online database in the
 * background, so a session never waits for (or breaks on) the network.
 * Only registration needs a connection: the database hands out IDs, which is
 * what keeps two phones from both creating P001.
 */
export class SyncedDataStore extends LocalDataStore {
  override readonly backend = "remote";
  private readonly cloud: CloudApi;
  private status: SyncStatus = { state: "syncing", pending: 0 };
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private timerDue = Infinity;
  private running: Promise<void> | null = null;
  private changedWhileRunning = false;
  private failures = 0;

  constructor(cloud: CloudApi, dbName?: string) {
    super(dbName);
    this.cloud = cloud;
    window.addEventListener("online", this.syncSoon);
    document.addEventListener("visibilitychange", this.syncSoon);
    this.syncSoon();
  }

  /** Stops background work (tests only; the app keeps one store for life). */
  dispose(): void {
    clearTimeout(this.timer);
    window.removeEventListener("online", this.syncSoon);
    document.removeEventListener("visibilitychange", this.syncSoon);
  }

  override getSyncStatus(): SyncStatus {
    return this.status;
  }

  override subscribeSyncStatus(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  override async registerParticipant(
    input: RegisterParticipantInput,
  ): Promise<Participant> {
    try {
      const assigned = await this.cloud.register(input);
      return await this.createParticipant({
        ...assigned,
        // A demo is for showing the cards, whatever its number would get.
        ...(input.isDemo ? { condition: "cards" as const } : {}),
        consent: input.consent,
        deviceId: input.deviceId,
        token: input.token,
      });
    } catch (error) {
      // A live demo must survive a dead network. It gets an ID the database
      // never hands out (P999 downwards) and no token, so it stays local.
      if (
        input.isDemo &&
        error instanceof CloudError &&
        error.code === "offline"
      ) {
        return this.createOfflineDemo(input);
      }
      throw error;
    }
  }

  /** The name goes to the team's separate contact list right away, so the
   * team sees it on every phone. Names saved before this existed are never
   * sent: those participants were told their name stays on the phone. */
  override async upsertContact(input: NewContactInput): Promise<Contact> {
    const contact = await super.upsertContact(input);
    const participant = await this.getParticipant(input.participantId);
    if (participant?.token) {
      await this.sendContact(participant.token, contact.fullName, 0);
    }
    return contact;
  }

  private async sendContact(
    token: string,
    fullName: string,
    attempt: number,
  ): Promise<void> {
    try {
      await this.cloud.saveContact(token, fullName);
    } catch (error) {
      // The name is safe on the phone either way; only a dead network is
      // worth another try.
      if (
        error instanceof CloudError &&
        error.code === "offline" &&
        attempt < RETRY_DELAYS_MS.length
      ) {
        setTimeout(
          () => void this.sendContact(token, fullName, attempt + 1),
          RETRY_DELAYS_MS[attempt],
        );
      }
    }
  }

  private async createOfflineDemo(
    input: RegisterParticipantInput,
  ): Promise<Participant> {
    const taken = new Set((await this.listParticipants()).map((p) => p.id));
    let number = 999;
    while (taken.has(formatParticipantId(number))) number -= 1;
    return this.createParticipant({
      id: formatParticipantId(number),
      condition: "cards",
      setOrder: "A->B",
      isDemo: true,
      consent: input.consent,
      deviceId: input.deviceId,
      mode: input.mode,
    });
  }

  override async openDay7(token: string): Promise<Day7Access | null> {
    if (!UUID.test(token)) return null;
    const local = await super.openDay7(token);
    try {
      const remote = await this.cloud.day7(token);
      if (!remote) return null;
      const { postTestAt, answeredItemIds, ...assigned } = remote;
      if (!local) {
        const now = new Date().toISOString();
        await this.adoptParticipant({
          ...assigned,
          token,
          status: "completed",
          consent: {
            informed: true,
            risksData: true,
            voluntary: true,
            adult: true,
            at: now,
          },
          deviceId: "day7",
          schemaVersion: 1,
          createdAt: now,
          updatedAt: now,
          syncedAt: now,
        });
      }
      const participant =
        local?.participant ?? (await this.getParticipant(assigned.id));
      if (!participant) return null;
      return {
        participant,
        postTestAt: postTestAt ?? local?.postTestAt ?? null,
        answeredItemIds: [
          ...new Set([...answeredItemIds, ...(local?.answeredItemIds ?? [])]),
        ],
      };
    } catch (error) {
      if (local) return local;
      throw error;
    }
  }

  protected override onWrite(): void {
    if (this.running) this.changedWhileRunning = true;
    // Never show "Saved" while a new answer is still only on the phone.
    if (this.status.pending === 0) {
      this.updateStatus({ state: "syncing", pending: 1 });
    }
    this.syncSoon();
  }

  private readonly syncSoon = (): void => {
    this.schedule(SYNC_DELAY_MS);
  };

  /** Keeps the earliest planned run, so steady writing cannot postpone it. */
  private schedule(delay: number): void {
    const due = Date.now() + delay;
    if (this.timerDue <= due) return;
    clearTimeout(this.timer);
    this.timerDue = due;
    this.timer = setTimeout(() => {
      this.timerDue = Infinity;
      void this.syncNow();
    }, delay);
  }

  /** Sends everything that is waiting. Safe to call at any time. */
  syncNow(): Promise<void> {
    this.running ??= this.sync().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async sync(): Promise<void> {
    let failed = false;
    do {
      this.changedWhileRunning = false;
      const batches = await this.collectUnsynced();
      if (batches.length > 0) this.setStatus("syncing", batches);
      for (const batch of batches) {
        // One participant the database refuses must not block the others.
        try {
          await this.pushBatch(batch);
        } catch (error) {
          failed = true;
          if (error instanceof CloudError && error.code === "offline") break;
        }
      }
    } while (this.changedWhileRunning && !failed);

    const left = await this.collectUnsynced();
    if (left.length === 0 && this.changedWhileRunning) {
      // Something was written during that last look: check again.
      this.schedule(SYNC_DELAY_MS);
      return;
    }
    this.setStatus(left.length > 0 ? "waiting" : "saved", left);
    if (left.length === 0) {
      this.failures = 0;
    } else {
      const step = Math.min(this.failures, RETRY_DELAYS_MS.length - 1);
      this.failures += 1;
      this.schedule(RETRY_DELAYS_MS[step]);
    }
  }

  private async pushBatch(batch: UnsyncedBatch): Promise<void> {
    const { records } = batch;
    for (let i = 0; i === 0 || i < records.length; i += MAX_RECORDS_PER_PUSH) {
      const part: UnsyncedBatch = {
        ...batch,
        status: i === 0 ? batch.status : null,
        records: records.slice(i, i + MAX_RECORDS_PER_PUSH),
      };
      await this.cloud.push(part);
      await this.markSynced(part);
    }
  }

  private setStatus(state: SyncStatus["state"], batches: UnsyncedBatch[]): void {
    const pending = batches.reduce(
      (sum, b) => sum + b.records.length + (b.status ? 1 : 0),
      0,
    );
    this.updateStatus({ state, pending });
  }

  private updateStatus(next: SyncStatus): void {
    const { state, pending } = this.status;
    if (next.state === state && next.pending === pending) return;
    this.status = next;
    for (const listener of this.listeners) listener();
  }
}
