import { inAppTests } from "../../lib/inAppTests.ts";

export default function DoneStep({
  onScreen,
  scenariosCompleted,
  lensesCompleted,
  onNextCard,
  onFinishSession,
}: {
  onScreen: boolean;
  scenariosCompleted: number;
  lensesCompleted: number;
  onNextCard: () => void;
  onFinishSession: () => void;
}) {
  const allDone = scenariosCompleted >= 8 && lensesCompleted >= 4;

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div
        aria-hidden="true"
        className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
      >
        ✓
      </div>
      <p className="text-lg font-semibold text-slate-900">
        {onScreen ? "Card completed." : "Put the card in the Done box."}
      </p>
      <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full bg-slate-900 motion-safe:transition-all motion-safe:duration-300"
          style={{
            width: `${Math.min((scenariosCompleted / 8) * 100, 100)}%`,
          }}
        />
      </div>
      <p className="text-sm text-slate-500">
        <span aria-label={`Scenarios completed: ${scenariosCompleted} of 8`}>
          Scenarios: {Math.min(scenariosCompleted, 8)}/8
        </span>
        {" · "}
        <span aria-label={`Bias lenses completed: ${lensesCompleted} of 4`}>
          Bias lenses: {Math.min(lensesCompleted, 4)}/4
        </span>
      </p>

      <div className="flex w-full max-w-xs flex-col gap-2">
        <button
          type="button"
          onClick={onNextCard}
          className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          Next card
        </button>
        {allDone && (
          <button
            type="button"
            onClick={onFinishSession}
            className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            {inAppTests() ? "Finish the cards" : "Finish session"}
          </button>
        )}
      </div>
    </div>
  );
}
