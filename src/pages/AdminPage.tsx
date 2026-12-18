import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import AdminGate from "../components/AdminGate.tsx";
import { useDataStore } from "../data/context.tsx";
import type {
  CardResult,
  LensChallengeResult,
  Participant,
  Session,
} from "../data/types.ts";
import { getDeviceId } from "../data/deviceId.ts";
import { participantPath } from "../lib/inAppTests.ts";
import { registrationErrorText } from "../lib/registrationError.ts";
import { getFacilitatorCode } from "../lib/settings.ts";
import ExportsPanel from "./admin/ExportsPanel.tsx";
import ParticipantsTable from "./admin/ParticipantsTable.tsx";
import SettingsPanel from "./admin/SettingsPanel.tsx";
import TeamDataPanel from "./admin/TeamDataPanel.tsx";

function AdminDashboard() {
  const store = useDataStore();
  const navigate = useNavigate();
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [cardResults, setCardResults] = useState<CardResult[]>([]);
  const [lensResults, setLensResults] = useState<LensChallengeResult[]>([]);
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [showNames, setShowNames] = useState(false);
  const [loading, setLoading] = useState(true);
  const [demoError, setDemoError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [p, s, r, lr] = await Promise.all([
      store.listParticipants(),
      store.listAllSessions(),
      store.listCardResults({ includeDemo: true }),
      store.listLensChallengeResults({ includeDemo: true }),
    ]);
    setParticipants(p);
    setSessions(s);
    setCardResults(r);
    setLensResults(lr);
    setLoading(false);
  }, [store]);

  useEffect(() => {
    void (async () => {
      await reload();
    })();
  }, [reload]);

  async function handleToggleShowNames() {
    const next = !showNames;
    setShowNames(next);
    if (next && names.size === 0) {
      const contacts = await store.listContacts();
      setNames(new Map(contacts.map((c) => [c.participantId, c.fullName])));
    }
  }

  async function handleDelete(participantId: string) {
    await store.deleteParticipant(participantId);
    await reload();
  }

  async function handleCreateDemo() {
    setDemoError(null);
    try {
      const demo = await store.registerParticipant({
        token: crypto.randomUUID(),
        mode: "in_person",
        isDemo: true,
        condition: "cards",
        facilitatorCode: getFacilitatorCode(),
        deviceId: getDeviceId(),
        consent: {
          informed: true,
          risksData: true,
          voluntary: true,
          adult: true,
          at: new Date().toISOString(),
        },
      });
      await store.upsertContact({
        participantId: demo.id,
        fullName: "Demo participant",
      });
      navigate(participantPath(demo));
    } catch (error) {
      setDemoError(registrationErrorText(error));
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[960px] flex-col gap-8 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Facilitator area</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void handleCreateDemo()}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            Demo participant
          </button>
          <Link
            to="/admin/qr-test"
            className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            QR accuracy test
          </Link>
          <Link
            to="/admin/cards"
            className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            Card print page
          </Link>
          <Link
            to="/"
            className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            Home
          </Link>
        </div>
      </div>

      {demoError && (
        <p role="alert" className="text-sm text-red-700">
          {demoError} You can set the code under Settings below.
        </p>
      )}

      {store.backend === "remote" && <TeamDataPanel />}

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <ParticipantsTable
          participants={participants}
          sessions={sessions}
          cardResults={cardResults}
          lensResults={lensResults}
          names={names}
          showNames={showNames}
          onToggleShowNames={() => void handleToggleShowNames()}
          onOpen={(p) => navigate(`/admin/participant/${p.id}`)}
          onDelete={(id) => void handleDelete(id)}
        />
      )}

      <ExportsPanel onImported={() => void reload()} />
      <SettingsPanel onReset={() => void reload()} />
    </main>
  );
}

export default function AdminPage() {
  return (
    <AdminGate>
      <AdminDashboard />
    </AdminGate>
  );
}
