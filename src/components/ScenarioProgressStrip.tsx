import { scenarios } from "../content/scenarios.ts";

/** Persistent bottom strip showing which of the 8 scenario cards are done. */
export default function ScenarioProgressStrip({
  completedIds,
}: {
  completedIds: string[];
}) {
  return (
    <div className="sticky bottom-0 z-10 flex justify-center gap-1.5 border-t border-slate-200 bg-white px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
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
