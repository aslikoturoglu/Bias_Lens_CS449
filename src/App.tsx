import type { ReactNode } from "react";
import { HashRouter, Routes, Route } from "react-router";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import { DataStoreProvider } from "./data/context.tsx";
import AdminCardsPage from "./pages/AdminCardsPage.tsx";
import AdminPage from "./pages/AdminPage.tsx";
import AdminQrTestPage from "./pages/AdminQrTestPage.tsx";
import ParticipantDetailPage from "./pages/admin/ParticipantDetailPage.tsx";
import Day7Page from "./pages/Day7Page.tsx";
import EndedPage from "./pages/EndedPage.tsx";
import HomePage from "./pages/HomePage.tsx";
import JoinPage from "./pages/JoinPage.tsx";
import LensChallengePage from "./pages/LensChallengePage.tsx";
import NotFoundPage from "./pages/NotFoundPage.tsx";
import PrivacyPage from "./pages/PrivacyPage.tsx";
import RegisterPage from "./pages/RegisterPage.tsx";
import ScanScenarioPage from "./pages/ScanScenarioPage.tsx";
import ScenarioFlowPage from "./pages/ScenarioFlowPage.tsx";
import SheetPage from "./pages/SheetPage.tsx";
import LearningRoute from "./pages/study/LearningRoute.tsx";
import StudyPage from "./pages/study/StudyPage.tsx";
import SummaryPage from "./pages/SummaryPage.tsx";

function learning(page: ReactNode) {
  return <LearningRoute>{page}</LearningRoute>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <DataStoreProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/join" element={<JoinPage />} />
            <Route path="/ended" element={<EndedPage />} />
            <Route path="/day7/:token" element={<Day7Page />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/qr-test" element={<AdminQrTestPage />} />
            <Route path="/admin/cards" element={<AdminCardsPage />} />
            <Route
              path="/admin/participant/:pid"
              element={<ParticipantDetailPage />}
            />
            <Route path="/p/:pid/study" element={<StudyPage />} />
            <Route path="/p/:pid/scan" element={learning(<ScanScenarioPage />)} />
            <Route path="/p/:pid/lens/:lensId" element={learning(<LensChallengePage />)} />
            <Route path="/p/:pid/scenario/:sid" element={learning(<ScenarioFlowPage />)} />
            <Route path="/p/:pid/sheet" element={learning(<SheetPage />)} />
            <Route path="/p/:pid/summary" element={<SummaryPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </HashRouter>
      </DataStoreProvider>
    </ErrorBoundary>
  );
}
