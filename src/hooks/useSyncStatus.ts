import { useCallback, useSyncExternalStore } from "react";
import { useDataStore } from "../data/context.tsx";
import type { SyncStatus } from "../data/types.ts";

export function useSyncStatus(): SyncStatus {
  const store = useDataStore();
  return useSyncExternalStore(
    useCallback((listener) => store.subscribeSyncStatus(listener), [store]),
    () => store.getSyncStatus(),
  );
}
