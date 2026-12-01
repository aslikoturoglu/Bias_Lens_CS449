import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import type { DataStore } from "../data/DataStore.ts";
import { DataStoreProvider } from "../data/context.tsx";
import { LocalDataStore } from "../data/LocalDataStore.ts";

export function createTestStore(): DataStore {
  return new LocalDataStore(`bias-lens-test-${crypto.randomUUID()}`);
}

export function renderWithProviders(
  ui: ReactElement,
  options: { route?: string; store?: DataStore } & RenderOptions = {},
) {
  const { route = "/", store = createTestStore(), ...renderOptions } = options;
  return {
    store,
    ...render(
      <DataStoreProvider store={store}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </DataStoreProvider>,
      renderOptions,
    ),
  };
}
