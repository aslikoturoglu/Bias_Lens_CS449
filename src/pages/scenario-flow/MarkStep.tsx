import type { Lens, Scenario } from "../../content/scenarios.ts";

export default function MarkStep({
  scenario,
  lens,
  marked,
  onToggleSentence,
  onChangeLens,
  onContinue,
}: {
  scenario: Scenario;
  lens: Lens;
  marked: number[];
  onToggleSentence: (n: number) => void;
  onChangeLens: () => void;
  onContinue: () => void;
}) {
  const isNoIssue = lens.id === "L4";
  const canContinue = isNoIssue || marked.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <span
          style={{
            backgroundColor: lens.color,
            color: lens.textOnColor ?? "#0B1026",
          }}
          className="flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold"
        >
          <span aria-hidden="true">{lens.symbol}</span>
          {lens.name}
        </span>
        <button
          type="button"
          onClick={onChangeLens}
          className="flex min-h-11 items-center text-sm font-semibold text-sky-700 underline underline-offset-2"
        >
          Change lens
        </button>
      </div>

      {isNoIssue ? (
        <p className="text-sm text-slate-700">
          You chose No issue — no sentences to mark.
        </p>
      ) : (
        <>
          <h2 className="text-base font-semibold text-slate-900">
            Tap the problematic sentence(s)
          </h2>
          <div className="flex flex-col gap-2">
            {scenario.aiOutput.map((sentence) => {
              const isMarked = marked.includes(sentence.n);
              return (
                <button
                  key={sentence.n}
                  type="button"
                  aria-pressed={isMarked}
                  onClick={() => onToggleSentence(sentence.n)}
                  style={
                    isMarked
                      ? {
                          backgroundColor: lens.color,
                          color: lens.textOnColor ?? "#0B1026",
                          borderColor: lens.color,
                        }
                      : undefined
                  }
                  className={`flex min-h-11 items-start justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm leading-relaxed ${
                    isMarked ? "" : "border-slate-300 text-slate-800"
                  }`}
                >
                  <span>
                    {sentence.n}. {sentence.text}
                  </span>
                  {isMarked && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold">
                      <span aria-hidden="true">✓</span> Marked
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={onContinue}
        disabled={!canContinue}
        className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Continue
      </button>
    </div>
  );
}
