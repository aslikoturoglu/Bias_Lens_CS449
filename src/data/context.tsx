import { createContext, useContext, type ReactNode } from "react";
import type { DataStore } from "./DataStore.ts";
import { LocalDataStore } from "./LocalDataStore.ts";
import { RemoteDataStore } from "./RemoteDataStore.ts";

let defaultStore: DataStore | null = null;

function getDefaultStore(): DataStore {
  if (!defaultStore) {
    const backend = import.meta.env.VITE_DATA_BACKEND || "local";
    defaultStore =
      backend === "remote" ? new RemoteDataStore() : new LocalDataStore();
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
