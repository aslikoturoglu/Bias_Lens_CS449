import { createContext, useContext, type ReactNode } from "react";
import type { DataStore } from "./DataStore.ts";
import { LocalDataStore } from "./LocalDataStore.ts";
import { SupabaseCloudApi } from "./cloudApi.ts";
import { SyncedDataStore } from "./SyncedDataStore.ts";

let defaultStore: DataStore | null = null;

function getDefaultStore(): DataStore {
  if (!defaultStore) {
    if (import.meta.env.VITE_DATA_BACKEND === "remote") {
      const url = import.meta.env.VITE_SUPABASE_URL;
      const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) {
        throw new Error("The online database address or key is missing.");
      }
      defaultStore = new SyncedDataStore(new SupabaseCloudApi(url, key));
    } else {
      defaultStore = new LocalDataStore();
    }
  }
  return defaultStore;
}

const DataStoreContext = createContext<DataStore | null>(null);

export function DataStoreProvider({
  children,
  store,
}: {
  children: ReactNode;
  /** Inject a store instance (e.g. an isolated LocalDataStore in tests). */
  store?: DataStore;
}) {
  return (
    <DataStoreContext.Provider value={store ?? getDefaultStore()}>
      {children}
    </DataStoreContext.Provider>
  );
}

export function useDataStore(): DataStore {
  const store = useContext(DataStoreContext);
  if (!store) {
    throw new Error("useDataStore must be used within a DataStoreProvider");
  }
  return store;
}
