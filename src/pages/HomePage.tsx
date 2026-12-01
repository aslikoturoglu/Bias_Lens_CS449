export default function HomePage() {
  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-4 px-4 py-[max(1rem,env(safe-area-inset-top))]"
      style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
    >
      <h1 className="mt-8 text-3xl font-bold text-slate-900">Bias Lens</h1>
      <p className="text-slate-600">
        Scan the card, find the problem, fix it.
      </p>
      <p className="text-sm text-slate-400">
        Scaffold placeholder — registration, card flow and facilitator area
        are built in later phases.
      </p>
      <div className="mt-auto pb-4 text-xs text-slate-400">
        v0.1.0 · Stored on this device
      </div>
    </main>
  );
}
