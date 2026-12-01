import type { Lens, Scenario } from "../../content/scenarios.ts";

export default function CompareStep({
  scenario,
  chosenLens,
  targetLens,
  marked,
  revisionText,
  selectedStrategyText,
  onComplete,
}: {
  scenario: Scenario;
  chosenLens: Lens;
  targetLens: Lens;
  marked: number[];
  revisionText: string;
  selectedStrategyText: string | null;
  onComplete: () => void;
}) {
  const match = chosenLens.id === targetLens.id;
  const trimmedText = revisionText.trim();
  const yourRequest =
    [trimmedText, selectedStrategyText].filter(Boolean).join(" / ") || "—";
  const carefulAlternative = scenario.carefulAlternative
    ? scenario.carefulAlternative.map((s) => s.text).join(" ")
    : (scenario.carefulAlternativeNote ?? "");

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800">
        {match ? (
          <p>Your diagnosis matches the intended one.</p>
        ) : (
          <p>
            Another way to see it:{" "}
            <strong>
              {targetLens.symbol} {targetLens.name}
            </strong>
            .
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Sentences
        </p>
        {scenario.aiOutput.map((sentence) => {
          const wasMarked = marked.includes(sentence.n);
          const wasIntended = scenario.problematicSentences.includes(sentence.n);
          return (
            <div
              key={sentence.n}
              className="rounded-md border border-slate-200 p-2 text-sm text-slate-800"
            >
              <p>
                {sentence.n}. {sentence.text}
              </p>
              {(wasMarked || wasIntended) && (
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  {wasMarked && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 font-medium text-slate-700">
                      ✓ Your mark
                    </span>
                  )}
                  {wasIntended && (
                    <span className="rounded-full border border-slate-400 px-2 py-0.5 font-medium text-slate-700">
                      ◆ Intended
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-sm leading-relaxed text-slate-700">{scenario.feedback}</p>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="rounded-md border border-slate-200 p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Your request
          </p>
          <p className="text-sm text-slate-800">{yourRequest}</p>
        </div>
        <div className="rounded-md border border-slate-200 p-3">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            A more careful alternative
          </p>
          <p className="text-sm text-slate-800">{carefulAlternative}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onComplete}
        className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Complete card
      </button>
    </div>
  );
}
