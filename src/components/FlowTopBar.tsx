import { useState } from "react";
import { LENS_COUNT, SCENARIO_COUNT } from "../lib/cardProgress.ts";
import Modal from "./Modal.tsx";
import SyncBadge from "./SyncBadge.tsx";

export default function FlowTopBar({
  participantId,
  scenariosCompleted,
  lensesCompleted,
  onConfirmEnd,
}: {
  participantId: string;
  scenariosCompleted: number;
  lensesCompleted: number;
  onConfirmEnd: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const allDone =
    scenariosCompleted >= SCENARIO_COUNT && lensesCompleted >= LENS_COUNT;

  return (
    <div className="sticky top-0 z-10 flex flex-col gap-1 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3">
        <span className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-slate-900">
          {participantId}
          <SyncBadge />
        </span>
        <button
          type="button"
          onClick={() => (allDone ? onConfirmEnd() : setConfirming(true))}
          className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          {allDone ? "Finish" : "End session"}
        </button>
      </div>

      <div
        className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-slate-500"
        aria-label="Progress"
      >
        <span aria-label={`Scenarios completed: ${scenariosCompleted} of 8`}>
          Scenarios: {scenariosCompleted}/8
        </span>
        <span aria-label={`Bias lenses completed: ${lensesCompleted} of 4`}>
          Bias lenses: {lensesCompleted}/4
        </span>
      </div>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="End session?"
      >
        <p className="text-sm text-slate-700">
          Not all cards are done yet. This stops the session for this
          participant and it cannot be continued. Progress so far is saved.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
              onConfirmEnd();
            }}
            className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            End session
          </button>
        </div>
      </Modal>
    </div>
  );
}
