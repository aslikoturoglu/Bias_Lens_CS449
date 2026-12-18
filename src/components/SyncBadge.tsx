import { useSyncStatus } from "../hooks/useSyncStatus.ts";

/** Small "is it online yet?" note. Renders nothing without a database. */
export default function SyncBadge() {
  const { state, pending } = useSyncStatus();
  if (state === "local") return null;
  const waiting = state === "waiting";
  return (
    <span
      role="status"
      className={`text-xs font-medium ${waiting ? "text-amber-800" : "text-slate-500"}`}
    >
      {waiting
        ? `${pending} waiting to sync`
        : state === "syncing"
          ? "Saving…"
          : "Saved"}
    </span>
  );
}
