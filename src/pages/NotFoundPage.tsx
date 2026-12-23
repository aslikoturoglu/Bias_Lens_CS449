import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-600">
        There is nothing here. Check the link or go back to the home screen.
      </p>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
      >
        Back to home
      </Link>
    </main>
  );
}
