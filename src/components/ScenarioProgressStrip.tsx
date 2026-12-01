import { scenarios } from "../content/scenarios.ts";

/** Row showing which of the 8 scenario cards are done. */
export default function ScenarioProgressStrip({
  completedIds,
}: {
  completedIds: string[];
}) {
  return (
    <div className="flex justify-center gap-1.5">
      {scenarios.map((s) => {
        const done = completedIds.includes(s.id);
        return (
          <div
            key={s.id}
            title={done ? `${s.id} — completed` : `${s.id} — not done yet`}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold motion-safe:transition-opacity ${
              done
                ? "border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                : "border-slate-400 bg-white text-slate-700"
            }`}
          >
            {done ? "✓" : Number(s.id.slice(1))}
          </div>
        );
      })}
    </div>
  );
}
