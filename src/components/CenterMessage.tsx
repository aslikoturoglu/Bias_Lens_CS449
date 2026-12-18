import type { ReactNode } from "react";

/** Full-screen centred text for loading, error and end screens. */
export default function CenterMessage({
  done = false,
  children,
}: {
  /** Shows the green check mark used on completion screens. */
  done?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col items-center justify-center gap-4 px-4 py-6 text-center text-sm text-slate-700">
      {done && (
        <div
          aria-hidden="true"
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-4xl text-emerald-600"
        >
          ✓
        </div>
      )}
      {children}
    </main>
  );
}
