import { lenses } from "../content/scenarios.ts";

/** Row showing which of the 4 bias lens challenges are done. */
export default function LensProgressStrip({
  completedLensIds,
}: {
  completedLensIds: string[];
}) {
  return (
    <div className="flex justify-center gap-1.5">
      {lenses.map((lens) => {
        const done = completedLensIds.includes(lens.id);
        return (
          <div
            key={lens.id}
            title={done ? `${lens.id} — completed` : `${lens.id} — not done yet`}
            style={!done ? { borderColor: lens.color, color: lens.color } : undefined}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold motion-safe:transition-opacity ${
              done
                ? "border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                : "bg-white"
            }`}
          >
            <span aria-hidden="true">{done ? "✓" : lens.symbol}</span>
          </div>
        );
      })}
    </div>
  );
}
