import { HashRouter, Routes, Route } from "react-router";
import { DataStoreProvider } from "./data/context.tsx";
import HomePage from "./pages/HomePage.tsx";

export default function App() {
  return (
    <DataStoreProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </HashRouter>
    </DataStoreProvider>
  );
}
