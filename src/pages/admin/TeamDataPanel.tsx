import { useMemo, useState, type FormEvent } from "react";
import { teamApi as api, type TeamData } from "../../data/teamApi.ts";
import { downloadFile } from "../../lib/download.ts";
import { inAppTests } from "../../lib/inAppTests.ts";
import { isFinished as isFinishedStatus } from "../../lib/participantSummary.ts";
import { day7Link, followUpDate, STAGE_NAMES } from "../../lib/studyProgress.ts";
import { groupByParticipant, teamCsvFiles, type TeamParticipant } from "../../lib/teamExports.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_INPUT } from "../../lib/ui.ts";

/** Only shown when the tests run in the app. */
function stepLabel({ row, stage }: TeamParticipant): string {
  return row.status === "ended_early"
    ? `Stopped at: ${STAGE_NAMES[stage]}`
    : STAGE_NAMES[stage];
}

function isFinished({ row, stage }: TeamParticipant): boolean {
  return inAppTests() ? stage === "done" : isFinishedStatus(row.status);
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (await api.signIn(email.trim(), password)) onSignedIn();
      else setError("Wrong email or password.");
    } catch {
      setError("Could not reach the study database.");
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex max-w-sm flex-col gap-3"
    >
      <p className="text-sm text-slate-600">
        Sign in with the team account to see the participants from every
        phone in the list below, not only this one.
      </p>
      <label className="text-sm font-medium text-slate-900">
        Email
        <input
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${TEXT_INPUT} mt-1`}
        />
      </label>
      <label className="text-sm font-medium text-slate-900">
        Password
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${TEXT_INPUT} mt-1`}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button type="submit" className={PRIMARY_BUTTON}>
        Sign in
      </button>
    </form>
  );
}

/** Sign-in and the balance count, plus the test files when the tests run in
 * the app. The participant list and its export are in ParticipantsTable. */
export default function TeamDataPanel({
  signedIn,
  data,
  error,
  onSignedIn,
  onSignOut,
}: {
  signedIn: boolean;
  data: TeamData | null;
  error: string | null;
  onSignedIn: () => void;
  onSignOut: () => void;
}) {
  const [includeDemo, setIncludeDemo] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const people = useMemo(
    () =>
      data
        ? groupByParticipant(data).filter((p) => includeDemo || !p.row.is_demo)
        : [],
    [data, includeDemo],
  );

  const cells = new Map<string, number>();
  for (const person of people) {
    const { row } = person;
    if (row.mode !== "in_person" || row.is_demo || !isFinished(person)) continue;
    const cell = `${row.condition} ${row.set_order}`;
    cells.set(cell, (cells.get(cell) ?? 0) + 1);
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">
          Team data (all phones)
        </h2>
        {signedIn && (
          <button type="button" onClick={onSignOut} className={SECONDARY_BUTTON}>
            Sign out
          </button>
        )}
      </div>

      {!signedIn && <SignIn onSignedIn={onSignedIn} />}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {signedIn && !data && !error && (
        <p className="text-sm text-slate-500">Loading…</p>
      )}

      {signedIn && data && (
        <>
          {data.answerKey.length === 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              This account cannot read the answer key. Add it to the
              facilitators table (see supabase/schema.sql).
            </p>
          )}
          <p className="text-sm text-slate-700">
            Finished in person:{" "}
            {["cards A->B", "cards B->A", "sheet A->B", "sheet B->A"]
              .map((c) => `${c} ${cells.get(c) ?? 0}`)
              .join(" · ")}
          </p>
          {inAppTests() && (
            <>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={includeDemo}
                  onChange={(e) => setIncludeDemo(e.target.checked)}
                  className="h-4 w-4"
                />
                Include demo participants in the files
              </label>
              <div className="overflow-x-auto rounded-md border border-slate-200">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-3 py-2">ID</th>
                      <th className="px-3 py-2">Mode</th>
                      <th className="px-3 py-2">Step</th>
                      <th className="px-3 py-2">Day 7</th>
                      <th className="px-3 py-2">Day-7 link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((person) => {
                      const { row, scores } = person;
                      return (
                        <tr key={row.id} className="border-b border-slate-100">
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {row.id}
                            {row.is_demo && " (demo)"}
                          </td>
                          <td className="px-3 py-2">
                            {row.mode === "remote" ? "Online" : "In person"}
                          </td>
                          <td className="px-3 py-2">{stepLabel(person)}</td>
                          <td className="px-3 py-2">
                            {scores.day7
                              ? `${scores.day7.answered}/8 answered`
                              : scores.post
                                ? `due ${followUpDate(scores.post.completedAt).toLocaleDateString("en-GB")}`
                                : "—"}
                          </td>
                          <td className="px-3 py-2">
                            <button
                              type="button"
                              className={`${SECONDARY_BUTTON} px-2 text-xs`}
                              onClick={() =>
                                void navigator.clipboard
                                  .writeText(day7Link(row.token))
                                  .then(() => setCopiedId(row.id))
                              }
                            >
                              {copiedId === row.id ? "Copied" : "Copy day-7 link"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {people.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          No participants yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                {teamCsvFiles(people, data.answerKey).map(({ name, content }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => downloadFile(name, content())}
                    className={SECONDARY_BUTTON}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
