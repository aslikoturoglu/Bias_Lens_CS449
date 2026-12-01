import { useState } from "react";
import Modal from "../../components/Modal.tsx";
import type { CardResult, LensChallengeResult, Participant } from "../../data/types.ts";
import { summarizeLensChallenges } from "../../lib/lensProgress.ts";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

export default function ParticipantsTable({
  participants,
  cardResults,
  lensResults,
  names,
  showNames,
  onToggleShowNames,
  onOpen,
  onDelete,
}: {
  participants: Participant[];
  cardResults: CardResult[];
  lensResults: LensChallengeResult[];
  names: Map<string, string>;
  showNames: boolean;
  onToggleShowNames: () => void;
  onOpen: (participant: Participant) => void;
  onDelete: (participantId: string) => void;
}) {
  const [pendingDelete, setPendingDelete] = useState<Participant | null>(null);

  const sorted = [...participants].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900">
          Participants
        </h2>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={showNames}
            onChange={onToggleShowNames}
            className="h-4 w-4"
          />
          Show names
        </label>
      </div>

      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full min-w-[840px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th className="px-3 py-2">ID</th>
              {showNames && <th className="px-3 py-2">Name</th>}
              <th className="px-3 py-2">Condition</th>
              <th className="px-3 py-2">Set order</th>
              <th className="px-3 py-2">Created</th>
              <th className="px-3 py-2">Completed</th>
              <th className="px-3 py-2">Accuracy</th>
              <th className="px-3 py-2">Lens challenges</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const results = cardResults.filter(
                (r) => r.participantId === p.id,
              );
              const correct = results.filter((r) => r.lensCorrect).length;
              const accuracy =
                results.length > 0
                  ? `${Math.round((correct / results.length) * 100)}%`
                  : "—";
              const lensSummary = summarizeLensChallenges(
                lensResults.filter((r) => r.participantId === p.id),
              );
              return (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {p.id}
                    {p.isDemo && (
                      <span className="ml-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        Demo
                      </span>
                    )}
                  </td>
                  {showNames && (
                    <td className="px-3 py-2 text-slate-700">
                      {names.get(p.id) ?? "—"}
                    </td>
                  )}
                  <td className="px-3 py-2 text-slate-700">{p.condition}</td>
                  <td className="px-3 py-2 text-slate-700">{p.setOrder}</td>
                  <td className="px-3 py-2 text-slate-500">
                    {formatDate(p.createdAt)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {results.length} / 8
                  </td>
                  <td className="px-3 py-2 text-slate-700">{accuracy}</td>
                  <td className="px-3 py-2 text-slate-700">
                    {lensSummary.completed}/4 completed, {lensSummary.correct}
                    /4 correct
                  </td>
                  <td className="px-3 py-2 text-slate-700">{p.status}</td>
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
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td
                  colSpan={showNames ? 10 : 9}
                  className="px-3 py-6 text-center text-sm text-slate-500"
                >
                  No participants on this device yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        title="Delete participant?"
      >
        <p className="text-sm text-slate-700">
          This permanently deletes participant {pendingDelete?.id}, including
          their contact, sessions, card results, lens challenge results and
          events. This cannot be undone.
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
