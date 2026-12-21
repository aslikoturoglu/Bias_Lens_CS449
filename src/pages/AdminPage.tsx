import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import AdminGate from "../components/AdminGate.tsx";
import { useDataStore } from "../data/context.tsx";
import { getDeviceId } from "../data/deviceId.ts";
import { SignedOutError, teamApi, type TeamData } from "../data/teamApi.ts";
import { participantPath } from "../lib/inAppTests.ts";
import { registrationErrorText } from "../lib/registrationError.ts";
import { getFacilitatorCode } from "../lib/settings.ts";
import { mergeViews, teamDataToView, type ParticipantView } from "../lib/teamView.ts";
import ExportsPanel from "./admin/ExportsPanel.tsx";
import ParticipantsTable from "./admin/ParticipantsTable.tsx";
import SettingsPanel from "./admin/SettingsPanel.tsx";
import TeamDataPanel from "./admin/TeamDataPanel.tsx";

function AdminDashboard() {
  const store = useDataStore();
  const navigate = useNavigate();
  const [local, setLocal] = useState<ParticipantView>({
    participants: [],
    sessions: [],
    cardResults: [],
    lensResults: [],
  });
  const [localNames, setLocalNames] = useState<Map<string, string> | null>(null);
  const [showNames, setShowNames] = useState(false);
  const [loading, setLoading] = useState(true);
  const [demoError, setDemoError] = useState<string | null>(null);
  const remote = store.backend === "remote";
  const [signedIn, setSignedIn] = useState(() => remote && teamApi.isSignedIn());
  const [teamData, setTeamData] = useState<TeamData | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [participants, sessions, cardResults, lensResults] = await Promise.all([
      store.listParticipants(),
      store.listAllSessions(),
      store.listCardResults({ includeDemo: true }),
      store.listLensChallengeResults({ includeDemo: true }),
    ]);
    setLocal({ participants, sessions, cardResults, lensResults });
    if (signedIn) {
      try {
        setTeamData(await teamApi.loadAll());
        setTeamError(null);
      } catch (e) {
        if (e instanceof SignedOutError) {
          setSignedIn(false);
          setTeamData(null);
        } else {
          setTeamError(
            "Could not load the study database, so only this phone is listed. Try Refresh in a moment.",
          );
        }
      }
    }
    setLoading(false);
  }, [store, signedIn]);

  useEffect(() => {
    void (async () => {
      await reload();
    })();
  }, [reload]);

  const shown = useMemo(
    () => (teamData ? mergeViews(teamDataToView(teamData), local) : local),
    [teamData, local],
  );
  // The team's contact list, corrected by whatever this phone holds.
  const names = useMemo(
    () =>
      new Map([
        ...(teamData?.contacts ?? []).map(
          (c) => [c.participant_id, c.full_name] as const,
        ),
        ...(localNames ?? []),
      ]),
    [teamData, localNames],
  );

  async function handleToggleShowNames() {
    const next = !showNames;
    setShowNames(next);
    if (next && localNames === null) {
      const contacts = await store.listContacts();
      setLocalNames(new Map(contacts.map((c) => [c.participantId, c.fullName])));
    }
  }

  async function handleDelete(participantId: string) {
    if (teamData) {
      try {
        await teamApi.deleteParticipant(participantId);
      } catch (e) {
        if (e instanceof SignedOutError) {
          setSignedIn(false);
          setTeamData(null);
        }
        setTeamError(`Could not delete ${participantId} from the study database.`);
        return;
      }
    }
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

      {remote && (
        <TeamDataPanel
          signedIn={signedIn}
          data={teamData}
          error={teamError}
          onSignedIn={() => setSignedIn(true)}
          onSignOut={() => {
            teamApi.signOut();
            setSignedIn(false);
            setTeamData(null);
            setTeamError(null);
          }}
        />
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : (
        <ParticipantsTable
          participants={shown.participants}
          sessions={shown.sessions}
          cardResults={shown.cardResults}
          lensResults={shown.lensResults}
          names={names}
          showNames={showNames}
          allPhones={teamData !== null}
          onToggleShowNames={() => void handleToggleShowNames()}
          onRefresh={() => void reload()}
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
