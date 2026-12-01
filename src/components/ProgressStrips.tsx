import LensProgressStrip from "./LensProgressStrip.tsx";
import ScenarioProgressStrip from "./ScenarioProgressStrip.tsx";

/** Persistent bottom strips showing scenario and lens-challenge progress. */
export default function ProgressStrips({
  completedScenarioIds,
  completedLensIds,
}: {
  completedScenarioIds: string[];
  completedLensIds: string[];
}) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-col gap-1.5 border-t border-slate-200 bg-white px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <ScenarioProgressStrip completedIds={completedScenarioIds} />
      <LensProgressStrip completedLensIds={completedLensIds} />
    </div>
  );
}
