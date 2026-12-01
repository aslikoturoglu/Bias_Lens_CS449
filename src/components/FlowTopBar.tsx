import { useState } from "react";
import Modal from "./Modal.tsx";

export default function FlowTopBar({
  participantId,
  completed,
  onConfirmEnd,
}: {
  participantId: string;
  completed: number;
  onConfirmEnd: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <span className="text-sm font-semibold text-slate-900">
        {participantId}
      </span>
      <span className="text-sm text-slate-500">{completed} / 8</span>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="flex min-h-11 items-center rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        End session
      </button>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title="End session?"
      >
        <p className="text-sm text-slate-700">
          This will stop the session for this participant. Progress so far
          is saved.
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
