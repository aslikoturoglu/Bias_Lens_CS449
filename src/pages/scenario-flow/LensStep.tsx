import QrScannerView from "../../components/QrScannerView.tsx";
import type { Lens, Scenario } from "../../content/scenarios.ts";
import type { InputMethod } from "../../data/types.ts";
import { parseCardCode } from "../../lib/codes.ts";

export default function LensStep({
  scenario,
  lenses,
  onScreen,
  wrongCardMessage,
  onLensResolved,
  onWrongCardType,
}: {
  scenario: Scenario;
  lenses: Lens[];
  /** Remote participants have no printed cards to scan. */
  onScreen: boolean;
  wrongCardMessage: string | null;
  onLensResolved: (lensId: string, inputMethod: InputMethod) => void;
  onWrongCardType: () => void;
}) {
  function handleDecode(data: string) {
    const parsed = parseCardCode(data);
    if (parsed.kind === "lens") {
      onLensResolved(parsed.id, "qr");
    } else if (parsed.kind === "scenario") {
      onWrongCardType();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md bg-slate-100 p-3 text-sm text-slate-600">
        <span className="font-semibold text-slate-700">Prompt: </span>
        {scenario.prompt}
      </div>
      <div className="rounded-md border border-slate-200 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          AI output
        </p>
        <ol className="flex flex-col gap-2 text-sm leading-relaxed text-slate-800">
          {scenario.aiOutput.map((sentence) => (
            <li key={sentence.n}>
              {sentence.n}. {sentence.text}
            </li>
          ))}
        </ol>
      </div>

      <h2 className="text-base font-semibold text-slate-900">
        {onScreen
          ? "Which lens fits? Tap the matching lens."
          : "Which lens fits? Pick up the matching lens card and scan it."}
      </h2>

      {wrongCardMessage && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {wrongCardMessage}
        </div>
      )}

      {!onScreen && (
        <QrScannerView
          active
          compact
          onDecode={handleDecode}
          instructionText="Or pick the matching lens below."
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        {lenses.map((lens) => (
          <button
            key={lens.id}
            type="button"
            onClick={() => onLensResolved(lens.id, onScreen ? "screen" : "manual")}
            style={{
              backgroundColor: lens.color,
              color: lens.textOnColor ?? "#0B1026",
            }}
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg px-2 py-3 text-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              {lens.symbol}
            </span>
            <span className="text-sm leading-tight">{lens.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
