import { useMemo, useState } from "react";
import Modal from "../../components/Modal.tsx";
import type { Condition, Participant } from "../../data/types.ts";
import { LENS_COUNT, SCENARIO_COUNT } from "../../lib/cardProgress.ts";
import { downloadFile } from "../../lib/download.ts";
import { participantSheets } from "../../lib/participantExport.ts";
import type { ParticipantSummary } from "../../lib/participantSummary.ts";
import { SECONDARY_BUTTON } from "../../lib/ui.ts";
import { xlsxFile } from "../../lib/xlsx.ts";
import { ConditionBadge, StatusBadge } from "./badges.tsx";
import { CheckIcon, CrossIcon, HalfCircleIcon } from "./icons.tsx";

const ROWS_PER_PAGE = 15;

type ConditionFilter = "all" | Condition;

const FILTERS: { value: ConditionFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "cards", label: "Cards" },
  { value: "sheet", label: "Sheet" },
];

const STATUS_LEGEND = [
  { finished: false, description: "Registered, or still doing the task." },
  { finished: true, description: "Finished the task, or ended the session." },
];

function DemoTag() {
  return (
    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
      Demo
    </span>
  );
}

/** Only the card group has scores: the other group just reads a sheet. */
function Dash() {
  return <span className="text-slate-400">—</span>;
}

function Scenarios({ summary }: { summary: ParticipantSummary }) {
  if (summary.participant.condition === "sheet") return <Dash />;
  return (
    <>
      {summary.scenarios.done}/{SCENARIO_COUNT}
    </>
  );
}

function Accuracy({ summary }: { summary: ParticipantSummary }) {
  const { done, correct } = summary.scenarios;
  if (done === 0) return <Dash />;
  const Icon = correct === done ? CheckIcon : correct === 0 ? CrossIcon : HalfCircleIcon;
  const colorClass =
    correct === done
      ? "text-emerald-700"
      : correct === 0
        ? "text-red-700"
        : "text-amber-700";
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {correct}/{done}
    </span>
  );
}

function Lenses({ summary }: { summary: ParticipantSummary }) {
  if (summary.participant.condition === "sheet") return <Dash />;
  return (
    <>
      {summary.lenses.done}/{LENS_COUNT} done, {summary.lenses.correct} correct
    </>
  );
}

function RowActions({
  onOpen,
  onDelete,
}: {
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={onOpen}
        className="min-h-11 rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-900"
      >
        Details
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="min-h-11 rounded-md border border-red-300 px-2 text-xs font-semibold text-red-700"
      >
        Delete
      </button>
    </div>
  );
}

export default function ParticipantsTable({
  summaries,
  names,
  allPhones,
  onRefresh,
  onOpen,
  onDelete,
}: {
  summaries: ParticipantSummary[];
  names: Map<string, string>;
  /** True when the list holds every phone's participants from the database. */
  allPhones: boolean;
  onRefresh: () => void;
  onOpen: (participant: Participant) => void;
  onDelete: (participantId: string) => void;
}) {
  const [pendingDelete, setPendingDelete] = useState<Participant | null>(null);
  const [filter, setFilter] = useState<ConditionFilter>("all");
  const [includeDemo, setIncludeDemo] = useState(false);
  const [showNames, setShowNames] = useState(true);
  const [page, setPage] = useState(0);

  const listed = useMemo(
    () => summaries.filter((s) => includeDemo || !s.participant.isDemo),
    [summaries, includeDemo],
  );
  const filtered = useMemo(
    () => listed.filter((s) => filter === "all" || s.participant.condition === filter),
    [listed, filter],
  );
  const completedCount = filtered.filter((s) => s.finished).length;
  const emptyText = allPhones
    ? "No participants yet."
    : "No participants on this device yet.";

  const pageCount = Math.max(Math.ceil(filtered.length / ROWS_PER_PAGE), 1);
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(
    currentPage * ROWS_PER_PAGE,
    (currentPage + 1) * ROWS_PER_PAGE,
  );

  function handleExport() {
    const date = new Date().toLocaleDateString("en-CA");
    downloadFile(
      `bias-lens-participants-${date}.xlsx`,
      xlsxFile(participantSheets(listed, showNames ? names : null)),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {allPhones ? "All participants (all phones)" : "Participants on this device"}
          </h2>
          <p className="text-sm text-slate-500">
            {filtered.length} participant{filtered.length === 1 ? "" : "s"} ·{" "}
            {completedCount} completed
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => {
                setIncludeDemo(e.target.checked);
                setPage(0);
              }}
              className="h-4 w-4"
            />
            Show demo
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={showNames}
              onChange={(e) => setShowNames(e.target.checked)}
              className="h-4 w-4"
            />
            Show names
          </label>
          <button type="button" onClick={onRefresh} className={SECONDARY_BUTTON}>
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={listed.length === 0}
            className={SECONDARY_BUTTON}
          >
            Export all (Excel)
          </button>
        </div>
      </div>

      {!allPhones && (
        <p className="text-sm text-slate-500">
          Only participants registered on this phone are listed. Sign in with
          the team account above to see every phone.
        </p>
      )}

      {allPhones && showNames && filtered.some((s) => !names.has(s.participant.id)) && (
        <p className="text-sm text-slate-500">
          "—" under Name: the name is only on the phone where that person
          registered.
        </p>
      )}

      <div className="flex w-fit gap-1 rounded-md border border-slate-200 bg-slate-50 p-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => {
              setFilter(f.value);
              setPage(0);
            }}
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

      {/* Phone layout: one card per participant, nothing to scroll sideways. */}
      <div className="flex flex-col gap-3 md:hidden">
        {pageRows.map((summary) => {
          const p = summary.participant;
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
                  <StatusBadge finished={summary.finished} />
                </div>
                <RowActions
                  onOpen={() => onOpen(p)}
                  onDelete={() => setPendingDelete(p)}
                />
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-600">
                {showNames && (
                  <span className="col-span-2">Name: {names.get(p.id) ?? "—"}</span>
                )}
                <span>Set order: {p.setOrder}</span>
                <span>
                  Scenarios: <Scenarios summary={summary} />
                </span>
                <span className="flex items-center gap-1">
                  Accuracy: <Accuracy summary={summary} />
                </span>
                <span>
                  Lens: <Lenses summary={summary} />
                </span>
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

      {/* Tablet/desktop layout: one row per participant. */}
      <div className="hidden overflow-x-auto rounded-md border border-slate-200 md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">ID</th>
              {showNames && <th className="px-3 py-2">Name</th>}
              <th className="px-3 py-2">Condition</th>
              <th className="px-3 py-2">Set order</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Scenarios</th>
              <th className="px-3 py-2">Accuracy</th>
              <th className="px-3 py-2">Lens challenges</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((summary, index) => {
              const p = summary.participant;
              return (
                <tr
                  key={p.id}
                  className={`border-b border-slate-200 ${
                    index % 2 === 1 ? "bg-slate-50/60" : ""
                  }`}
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
                    <ConditionBadge condition={p.condition} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                    {p.setOrder}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge finished={summary.finished} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    <Scenarios summary={summary} />
                  </td>
                  <td className="px-3 py-2">
                    <Accuracy summary={summary} />
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    <Lenses summary={summary} />
                  </td>
                  <td className="px-3 py-2">
                    <RowActions
                      onOpen={() => onOpen(p)}
                      onDelete={() => setPendingDelete(p)}
                    />
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={showNames ? 9 : 8}
                  className="px-3 py-6 text-center text-sm text-slate-500"
                >
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPage(currentPage - 1)}
            disabled={currentPage === 0}
            className={SECONDARY_BUTTON}
          >
            Previous
          </button>
          <span className="text-sm text-slate-500">
            Page {currentPage + 1} of {pageCount}
          </span>
          <button
            type="button"
            onClick={() => setPage(currentPage + 1)}
            disabled={currentPage >= pageCount - 1}
            className={SECONDARY_BUTTON}
          >
            Next
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-3">
        {STATUS_LEGEND.map(({ finished, description }) => (
          <div key={description} className="flex items-center gap-2 text-sm">
            <StatusBadge finished={finished} />
            <span className="text-slate-600">{description}</span>
          </div>
        ))}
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
