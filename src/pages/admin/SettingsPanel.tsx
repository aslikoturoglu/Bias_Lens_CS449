import { useState } from "react";
import Modal from "../../components/Modal.tsx";
import { useDataStore } from "../../data/context.tsx";
import { vibrate } from "../../lib/feedback.ts";
import {
  getFacilitatorCode,
  isSoundMuted,
  setFacilitatorCode,
  setSoundMuted,
} from "../../lib/settings.ts";
import { useSyncStatus } from "../../hooks/useSyncStatus.ts";
import { TEXT_INPUT } from "../../lib/ui.ts";

export default function SettingsPanel({ onReset }: { onReset: () => void }) {
  const store = useDataStore();
  const { pending } = useSyncStatus();
  const [code, setCode] = useState(getFacilitatorCode);
  const [muted, setMuted] = useState(isSoundMuted);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  function handleToggleMuted() {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  }

  function closeResetModal() {
    setResetOpen(false);
    setConfirmText("");
  }

  async function handleReset() {
    await store.resetAllData();
    closeResetModal();
    onReset();
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-slate-900">Settings</h2>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={!muted}
          onChange={handleToggleMuted}
          className="h-4 w-4"
        />
        Sound on
      </label>
      {store.backend === "remote" && (
        <label className="max-w-sm text-sm font-medium text-slate-900">
          Registration code for this phone
          <input
            type="password"
            autoComplete="off"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setFacilitatorCode(e.target.value);
            }}
            className={`${TEXT_INPUT} mt-1`}
          />
        </label>
      )}
      <button
        type="button"
        onClick={() => vibrate([100, 50, 100])}
        className="min-h-11 w-fit rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Test vibration
      </button>
      <button
        type="button"
        onClick={() => setResetOpen(true)}
        className="min-h-11 w-fit rounded-md border border-red-300 px-3 text-sm font-semibold text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Reset all data
      </button>

      <Modal open={resetOpen} onClose={closeResetModal} title="Reset all data?">
        <p className="text-sm text-slate-700">
          This permanently deletes every participant, contact, session, card
          result, event and QR trial on this device. This cannot be undone.
          {store.backend === "remote" &&
            " Copies already in the study database are kept."}
        </p>
        {pending > 0 && (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {pending} records on this phone are not in the study database yet
            and would be lost.
          </p>
        )}
        <label
          htmlFor="confirmDelete"
          className="mt-3 block text-sm font-medium text-slate-900"
        >
          Type DELETE to confirm
        </label>
        <input
          id="confirmDelete"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-md border border-slate-300 px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={closeResetModal}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={confirmText !== "DELETE"}
            onClick={() => void handleReset()}
            className="min-h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            Delete everything
          </button>
        </div>
      </Modal>
    </div>
  );
}
