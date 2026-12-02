import { HashRouter, Routes, Route } from "react-router";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import { DataStoreProvider } from "./data/context.tsx";
import AdminCardsPage from "./pages/AdminCardsPage.tsx";
import AdminPage from "./pages/AdminPage.tsx";
import AdminQrTestPage from "./pages/AdminQrTestPage.tsx";
import ParticipantDetailPage from "./pages/admin/ParticipantDetailPage.tsx";
import HomePage from "./pages/HomePage.tsx";
import LensChallengePage from "./pages/LensChallengePage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import PrivacyPage from "./pages/PrivacyPage.tsx";
import RegisterPage from "./pages/RegisterPage.tsx";
import ScanScenarioPage from "./pages/ScanScenarioPage.tsx";
import ScenarioFlowPage from "./pages/ScenarioFlowPage.tsx";
import SheetPage from "./pages/SheetPage.tsx";
import SummaryPage from "./pages/SummaryPage.tsx";

export default function App() {
  return (
    <ErrorBoundary>
      <DataStoreProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/qr-test" element={<AdminQrTestPage />} />
            <Route path="/admin/cards" element={<AdminCardsPage />} />
            <Route
              path="/admin/participant/:pid"
              element={<ParticipantDetailPage />}
            />
            <Route path="/p/:pid/scan" element={<ScanScenarioPage />} />
            <Route path="/p/:pid/lens/:lensId" element={<LensChallengePage />} />
            <Route path="/p/:pid/scenario/:sid" element={<ScenarioFlowPage />} />
            <Route path="/p/:pid/sheet" element={<SheetPage />} />
            <Route path="/p/:pid/summary" element={<SummaryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </HashRouter>
      </DataStoreProvider>
    </ErrorBoundary>
  );
}
