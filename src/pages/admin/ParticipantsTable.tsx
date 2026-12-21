import { useMemo, useState } from "react";
import Modal from "../../components/Modal.tsx";
import type {
  CardResult,
  Condition,
  LensChallengeResult,
  Participant,
  ParticipantStatus,
  Session,
} from "../../data/types.ts";
import { summarizeLensChallenges } from "../../lib/lensProgress.ts";
import {
  AttemptStatusBadge,
  ConditionBadge,
  deriveSessionStatus,
  STATUS_LEGEND,
} from "./badges.tsx";
import { CheckIcon, CrossIcon, HalfCircleIcon } from "./icons.tsx";

const MAX_ROWS_PER_PAGE = 15;

type ConditionFilter = "all" | Condition;

const FILTERS: { value: ConditionFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "cards", label: "Cards" },
  { value: "sheet", label: "Sheet" },
];

interface AttemptRow {
  key: string;
  attemptNumber: number | null;
  session: Session | null;
  status: ParticipantStatus;
  startedAt: string | null;
  scenarioCount: number;
  accuracy: { correct: number; total: number } | null;
  lensSummary: { completed: number; correct: number };
}

interface ParticipantGroup {
  participant: Participant;
  rows: AttemptRow[];
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function buildGroups(
  participants: Participant[],
  sessions: Session[],
  cardResults: CardResult[],
  lensResults: LensChallengeResult[],
): ParticipantGroup[] {
  return participants.map((participant) => {
    const ownSessions = sessions
      .filter((s) => s.participantId === participant.id)
      .sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));

    // The information-sheet group has no card attempts, so its own status
    // (finished, stopped early...) is the only progress there is.
    if (ownSessions.length === 0) {
      return {
        participant,
        rows: [
          {
            key: `${participant.id}-not-started`,
            attemptNumber: null,
            session: null,
            status: participant.status,
            startedAt: null,
            scenarioCount: 0,
            accuracy: null,
            lensSummary: { completed: 0, correct: 0 },
          },
        ],
      };
    }

    const rows = ownSessions.map((session, index) => {
      const results = cardResults.filter((r) => r.sessionId === session.id);
      const correct = results.filter((r) => r.lensCorrect).length;
      const lensForSession = lensResults.filter(
        (r) => r.sessionId === session.id,
      );
      return {
        key: session.id,
        attemptNumber: index + 1,
        session,
        status: deriveSessionStatus(session),
        startedAt: session.startedAt,
        scenarioCount: results.length,
        accuracy: results.length > 0 ? { correct, total: results.length } : null,
        lensSummary: summarizeLensChallenges(lensForSession),
      };
    });
    return { participant, rows };
  });
}

/** Paginates whole participant groups so a single participant's attempts
 * are never split across two pages; a page may exceed maxRows only if one
 * participant alone has more attempts than that. */
function paginateGroups(
  groups: ParticipantGroup[],
  maxRows: number,
): ParticipantGroup[][] {
  const pages: ParticipantGroup[][] = [];
  let current: ParticipantGroup[] = [];
  let currentRows = 0;
  for (const group of groups) {
    if (currentRows > 0 && currentRows + group.rows.length > maxRows) {
      pages.push(current);
      current = [];
      currentRows = 0;
    }
    current.push(group);
    currentRows += group.rows.length;
  }
  if (current.length > 0) pages.push(current);
  return pages;
}

function DemoTag() {
  return (
    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
      Demo
    </span>
  );
}

function AttemptAccuracy({
  accuracy,
}: {
  accuracy: { correct: number; total: number } | null;
}) {
  if (!accuracy) return <span className="text-slate-400">—</span>;
  const { correct, total } = accuracy;
  const Icon = correct === total ? CheckIcon : correct === 0 ? CrossIcon : HalfCircleIcon;
  const colorClass =
    correct === total
      ? "text-emerald-700"
      : correct === 0
        ? "text-red-700"
        : "text-amber-700";
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {correct}/{total}
    </span>
  );
}

function AttemptLabel({ row }: { row: AttemptRow }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-semibold text-slate-900">
        {row.attemptNumber ? `#${row.attemptNumber}` : "—"}
      </span>
      {row.session && (
        <span
          className="font-mono text-[10px] text-slate-400"
          title={row.session.id}
        >
          {row.session.id.slice(0, 8)}
        </span>
      )}
    </div>
  );
}

export default function ParticipantsTable({
  participants,
  sessions,
  cardResults,
  lensResults,
  names,
  showNames,
  allPhones,
  onToggleShowNames,
  onRefresh,
  onOpen,
  onDelete,
}: {
  participants: Participant[];
  sessions: Session[];
  cardResults: CardResult[];
  lensResults: LensChallengeResult[];
  names: Map<string, string>;
  showNames: boolean;
  /** True when the list holds every phone's participants from the database. */
  allPhones: boolean;
  onToggleShowNames: () => void;
  onRefresh: () => void;
  onOpen: (participant: Participant) => void;
  onDelete: (participantId: string) => void;
}) {
  const [pendingDelete, setPendingDelete] = useState<Participant | null>(null);
  const [filter, setFilter] = useState<ConditionFilter>("all");
  const [includeDemo, setIncludeDemo] = useState(false);
  const [page, setPage] = useState(0);
  const [pageResetFor, setPageResetFor] = useState(`${filter} ${includeDemo}`);
  if (`${filter} ${includeDemo}` !== pageResetFor) {
    setPageResetFor(`${filter} ${includeDemo}`);
    setPage(0);
  }

  const filtered = useMemo(
    () =>
      [...participants]
        .filter((p) => filter === "all" || p.condition === filter)
        .filter((p) => includeDemo || !p.isDemo)
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    [participants, filter, includeDemo],
  );
  const emptyText = allPhones
    ? "No participants yet."
    : "No participants on this device yet.";

  const groups = useMemo(
    () => buildGroups(filtered, sessions, cardResults, lensResults),
    [filtered, sessions, cardResults, lensResults],
  );

  const pages = useMemo(
    () => paginateGroups(groups, MAX_ROWS_PER_PAGE),
    [groups],
  );

  const pageCount = Math.max(pages.length, 1);
  const currentPage = Math.min(page, pageCount - 1);
  const pageGroups = pages[currentPage] ?? [];

  const totalAttempts = groups.reduce(
    (sum, g) => sum + g.rows.filter((r) => r.session !== null).length,
    0,
  );

  const columnCount = showNames ? 11 : 10;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {allPhones ? "All participants (all phones)" : "Participants on this device"}
          </h2>
          <p className="text-sm text-slate-500">
            {filtered.length} participant{filtered.length === 1 ? "" : "s"} ·{" "}
            {totalAttempts} attempt{totalAttempts === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="h-4 w-4"
            />
            Show demo
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={showNames}
              onChange={onToggleShowNames}
              className="h-4 w-4"
            />
            Show names
          </label>
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900"
          >
            Refresh
          </button>
        </div>
      </div>

      {!allPhones && (
        <p className="text-sm text-slate-500">
          Only participants registered on this phone are listed. Sign in with
          the team account above to see every phone.
        </p>
      )}
      {allPhones && showNames && (
        <p className="text-sm text-slate-500">
          Names of people registered on another phone before 22 December 2026
          stay on that phone only, so they show no name here.
        </p>
      )}

      <div className="flex w-fit gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className={`min-h-9 rounded px-3 text-sm font-semibold transition-colors ${
              filter === f.value
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Phone layout: one self-contained card per participant, their
          condition/details always visible (no rowSpan to scroll past). */}
      <div className="flex flex-col gap-3 md:hidden">
        {pageGroups.map((group) => {
          const p = group.participant;
          return (
            <div
              key={p.id}
              className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">{p.id}</span>
                  {p.isDemo && <DemoTag />}
                  <ConditionBadge condition={p.condition} />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onOpen(p)}
                    className="min-h-9 rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-900"
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(p)}
                    className="min-h-9 rounded-md border border-red-300 px-2 text-xs font-semibold text-red-700"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Set order: {p.setOrder}</span>
                {showNames && <span>Name: {names.get(p.id) ?? "—"}</span>}
              </div>

              <div className="flex flex-col gap-2">
                {group.rows.map((row) => (
                  <div
                    key={row.key}
                    className="flex flex-col gap-2 rounded-md bg-slate-50 p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {row.attemptNumber
                          ? `Attempt ${row.attemptNumber}`
                          : p.condition === "sheet"
                            ? "Information sheet"
                            : "Not started"}
                      </span>
                      <AttemptStatusBadge status={row.status} />
                    </div>
                    {row.session && (
                      <span
                        className="font-mono text-[10px] text-slate-400"
                        title={row.session.id}
                      >
                        {row.session.id}
                      </span>
                    )}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>
                        Started:{" "}
                        {row.startedAt ? formatDate(row.startedAt) : "—"}
                      </span>
                      <span>
                        Scenarios:{" "}
                        {row.session ? `${row.scenarioCount} / 8` : "—"}
                      </span>
                      <span className="flex items-center gap-1">
                        Accuracy: <AttemptAccuracy accuracy={row.accuracy} />
                      </span>
                      <span>
                        Lens:{" "}
                        {row.session
                          ? `${row.lensSummary.completed}/4 · ${row.lensSummary.correct}/4 ok`
                          : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="px-1 py-6 text-center text-sm text-slate-500">
            {emptyText}
          </p>
        )}
      </div>

      {/* Tablet/desktop layout: dense table, one row per attempt. */}
      <div className="hidden overflow-x-auto rounded-md border border-slate-200 md:block">
        <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">ID</th>
              {showNames && <th className="px-3 py-2">Name</th>}
              <th className="px-3 py-2">Attempt</th>
              <th className="px-3 py-2">Condition</th>
              <th className="px-3 py-2">Set order</th>
              <th className="px-3 py-2">Started</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Scenarios</th>
              <th className="px-3 py-2">Accuracy</th>
              <th className="px-3 py-2">Lens challenges</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageGroups.map((group, groupIndex) => {
              const p = group.participant;
              return group.rows.map((row, rowIndex) => (
                <tr
                  key={row.key}
                  className={`border-b border-slate-100 ${
                    groupIndex % 2 === 1 ? "bg-slate-50/60" : ""
                  } ${rowIndex === 0 ? "border-t-2 border-t-slate-300" : ""}`}
                >
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {p.id} {p.isDemo && <DemoTag />}
                  </td>
                  {showNames && (
                    <td className="px-3 py-2 text-slate-700">
                      {names.get(p.id) ?? "—"}
                    </td>
                  )}
                  <td className="px-3 py-2">
                    <AttemptLabel row={row} />
                  </td>
                  <td className="px-3 py-2">
                    <ConditionBadge condition={p.condition} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">{p.setOrder}</td>
                  <td className="px-3 py-2 text-slate-500">
                    {row.startedAt ? formatDate(row.startedAt) : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <AttemptStatusBadge status={row.status} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {row.session ? `${row.scenarioCount} / 8` : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <AttemptAccuracy accuracy={row.accuracy} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {row.session
                      ? `${row.lensSummary.completed}/4 completed, ${row.lensSummary.correct}/4 correct`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onOpen(p)}
                        className="min-h-11 rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-900"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(p)}
                        className="min-h-11 rounded-md border border-red-300 px-2 text-xs font-semibold text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ));
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={columnCount}
                  className="px-3 py-6 text-center text-sm text-slate-500"
                >
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages.length > 1 && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPage((n) => Math.max(0, n - 1))}
            disabled={currentPage === 0}
            className="min-h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {currentPage + 1} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage((n) => Math.min(pageCount - 1, n + 1))}
            disabled={currentPage >= pageCount - 1}
            className="min-h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Status meanings
        </p>
        <div className="flex flex-col gap-1.5">
          {STATUS_LEGEND.map(({ status, description }) => (
            <div key={status} className="flex items-center gap-2 text-sm">
              <AttemptStatusBadge status={status} />
              <span className="text-slate-600">{description}</span>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title={allPhones ? "Delete for the whole team?" : "Delete participant?"}
      >
        <p className="text-sm text-slate-700">
          {allPhones
            ? `This permanently deletes ${pendingDelete?.id ?? ""} and all their answers from the study database, and from this phone if it is here, for example when someone withdraws. Their copy on another phone stays until it is deleted there. This cannot be undone.`
            : `This permanently deletes participant ${pendingDelete?.id ?? ""} from this phone, including their contact, sessions, card results, lens challenge results and events. This cannot be undone.`}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingDelete) onDelete(pendingDelete.id);
              setPendingDelete(null);
            }}
            className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white"
          >
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}
