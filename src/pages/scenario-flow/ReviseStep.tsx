import type { RevisionStrategy } from "../../content/scenarios.ts";

export default function ReviseStep({
  shuffledStrategies,
  revisionText,
  onRevisionTextChange,
  selectedStrategyIndex,
  onSelectStrategy,
  onSubmit,
}: {
  shuffledStrategies: RevisionStrategy[];
  revisionText: string;
  onRevisionTextChange: (value: string) => void;
  selectedStrategyIndex: number | null;
  onSelectStrategy: (index: number | null) => void;
  onSubmit: () => void;
}) {
  const canSubmit = revisionText.trim().length > 0 || selectedStrategyIndex !== null;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-slate-900">
        How would you ask the AI to fix this text?
      </h2>
      <textarea
        value={revisionText}
        onChange={(e) => onRevisionTextChange(e.target.value)}
        placeholder="Write it in your own words…"
        rows={4}
        className="rounded-md border border-slate-300 px-3 py-2 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      />

      <p className="text-sm font-medium text-slate-900">Or pick a strategy</p>
      <div className="flex flex-col gap-2">
        {shuffledStrategies.map((strategy, index) => {
          const selected = selectedStrategyIndex === index;
          return (
            <button
              key={strategy.text}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectStrategy(selected ? null : index)}
              className={`min-h-11 rounded-md border px-3 py-2 text-left text-sm ${
                selected
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 text-slate-800"
              }`}
            >
              {strategy.text}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Request revision
      </button>
    </div>
  );
}
