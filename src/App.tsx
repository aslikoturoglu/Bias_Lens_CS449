import { HashRouter, Routes, Route } from "react-router";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import { DataStoreProvider } from "./data/context.tsx";
import AdminPlaceholderPage from "./pages/AdminPlaceholderPage.tsx";
import HomePage from "./pages/HomePage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import PrivacyPage from "./pages/PrivacyPage.tsx";
import RegisterPage from "./pages/RegisterPage.tsx";
import ScanScenarioPage from "./pages/ScanScenarioPage.tsx";
import ScenarioPlaceholderPage from "./pages/ScenarioPlaceholderPage.tsx";
import SheetPlaceholderPage from "./pages/SheetPlaceholderPage.tsx";

export default function App() {
  return (
    <ErrorBoundary>
      <DataStoreProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/admin" element={<AdminPlaceholderPage />} />
            <Route path="/p/:pid/scan" element={<ScanScenarioPage />} />
            <Route
              path="/p/:pid/scenario/:sid"
              element={<ScenarioPlaceholderPage />}
            />
            <Route path="/p/:pid/sheet" element={<SheetPlaceholderPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </HashRouter>
      </DataStoreProvider>
    </ErrorBoundary>
  );
}
