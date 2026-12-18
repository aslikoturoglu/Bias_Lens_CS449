import { useState, type ReactNode } from "react";
import Modal from "../../components/Modal.tsx";
import SyncBadge from "../../components/SyncBadge.tsx";
import { SECONDARY_BUTTON } from "../../lib/ui.ts";

/** Top bar plus a scrolling body, shared by every test and form screen. */
export default function StudyLayout({
  participantId,
  stepLabel,
  onStop,
  children,
}: {
  participantId: string;
  stepLabel: string;
  /** Omitted where there is no running session to stop (day 7). */
  onStop?: () => void;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex min-w-0 flex-col">
          <span className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-slate-900">
            {participantId}
            <SyncBadge />
          </span>
          <span className="text-sm text-slate-500">{stepLabel}</span>
        </div>
        {onStop && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={`${SECONDARY_BUTTON} shrink-0 px-3 font-medium`}
          >
            End session
          </button>
        )}
      </header>
      {children}
      {onStop && (
        <Modal
          open={confirming}
          onClose={() => setConfirming(false)}
          title="End session?"
        >
          <p className="text-sm text-slate-700">
            This will stop the session. Answers so far are saved. You do not
            need to give a reason.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={SECONDARY_BUTTON}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onStop}
              className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            >
              End session
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Scroll container. Give it a key per screen so each one starts at the top. */
export function StudyBody({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex w-full min-h-0 max-w-[720px] flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {children}
    </main>
  );
}
