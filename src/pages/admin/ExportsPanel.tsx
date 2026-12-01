import { useRef, useState, type ChangeEvent } from "react";
import Modal from "../../components/Modal.tsx";
import { useDataStore } from "../../data/context.tsx";
import type { JsonBackup } from "../../data/types.ts";
import { downloadText } from "../../lib/download.ts";

const BUTTON_CLASS =
  "min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600";

export default function ExportsPanel({ onImported }: { onImported: () => void }) {
  const store = useDataStore();
  const [includeDemo, setIncludeDemo] = useState(false);
  const [contactsConfirmOpen, setContactsConfirmOpen] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleExportParticipants() {
    downloadText(
      "participants_study.csv",
      await store.exportParticipantsCsv(includeDemo),
    );
  }

  async function handleExportCardResults() {
    downloadText(
      "card_results.csv",
      await store.exportCardResultsCsv(includeDemo),
    );
  }

  async function handleExportEvents() {
    downloadText("events.csv", await store.exportEventsCsv(includeDemo));
  }

  async function handleExportLensResults() {
    downloadText(
      "lens_results.csv",
      await store.exportLensResultsCsv(includeDemo),
    );
  }

  async function handleExportContacts() {
    downloadText("contacts.csv", await store.exportContactsCsv());
    setContactsConfirmOpen(false);
  }

  async function handleExportJson() {
    const backup = await store.exportJsonBackup();
    downloadText(
      "bias-lens-backup.json",
      JSON.stringify(backup, null, 2),
      "application/json",
    );
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const backup = JSON.parse(text) as JsonBackup;
      const result = await store.importJsonBackup(backup);
      setImportResult(
        `Imported ${result.imported}, skipped ${result.skipped} duplicates.`,
      );
      onImported();
    } catch {
      setImportResult(
        "Could not import this file. Make sure it is a Bias Lens JSON backup.",
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-slate-900">Exports</h2>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={includeDemo}
          onChange={(e) => setIncludeDemo(e.target.checked)}
          className="h-4 w-4"
        />
        Include demo participants
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleExportParticipants()}
          className={BUTTON_CLASS}
        >
          participants_study.csv
        </button>
        <button
          type="button"
          onClick={() => void handleExportCardResults()}
          className={BUTTON_CLASS}
        >
          card_results.csv
        </button>
        <button
          type="button"
          onClick={() => void handleExportEvents()}
          className={BUTTON_CLASS}
        >
          events.csv
        </button>
        <button
          type="button"
          onClick={() => void handleExportLensResults()}
          className={BUTTON_CLASS}
        >
          lens_results.csv
        </button>
        <button
          type="button"
          onClick={() => setContactsConfirmOpen(true)}
          className={BUTTON_CLASS}
        >
          contacts.csv
        </button>
        <button
          type="button"
          onClick={() => void handleExportJson()}
          className={BUTTON_CLASS}
        >
          Full JSON backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={BUTTON_CLASS}
        >
          Import JSON backup
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => void handleImportFile(e)}
        />
      </div>
      {importResult && <p className="text-sm text-slate-700">{importResult}</p>}

      <Modal
        open={contactsConfirmOpen}
        onClose={() => setContactsConfirmOpen(false)}
        title="Export contacts?"
      >
        <p className="text-sm text-slate-700">
          Contains names. Store separately from study data.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setContactsConfirmOpen(false)}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleExportContacts()}
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white"
          >
            Download
          </button>
        </div>
      </Modal>
    </div>
  );
}
