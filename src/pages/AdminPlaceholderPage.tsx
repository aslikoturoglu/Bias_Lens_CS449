import { Link } from "react-router";

export default function AdminPlaceholderPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">Facilitator area</h1>
      <p className="text-sm text-slate-600">
        The participants table, CSV/JSON exports, demo participant and QR
        accuracy test are built in Phase 6.
      </p>
      <Link
        to="/"
        className="min-h-11 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-900"
      >
        Back to home
      </Link>
    </main>
  );
}
