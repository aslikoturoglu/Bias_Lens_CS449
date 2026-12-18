import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";

const ADMIN_UNLOCKED_KEY = "bl_admin_unlocked";

function isUnlocked(): boolean {
  return sessionStorage.getItem(ADMIN_UNLOCKED_KEY) === "1";
}

/**
 * PIN gate for the facilitator area. Not real security — only prevents
 * accidental access. Real auth comes with the database backend
 * (see docs/DATABASE_PLAN.md).
 */
export default function AdminGate({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(isUnlocked);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const expected = import.meta.env.VITE_ADMIN_PIN || "1313";
    if (pin === expected) {
      sessionStorage.setItem(ADMIN_UNLOCKED_KEY, "1");
      setUnlocked(true);
    } else {
      setError(true);
    }
  }

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-4 px-4">
        <h1 className="text-xl font-bold text-slate-900">Facilitator area</h1>
        <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3">
          <label htmlFor="pin" className="text-sm font-medium text-slate-900">
            Enter PIN
          </label>
          <input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError(false);
            }}
            className="min-h-11 rounded-md border border-slate-300 px-3 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          />
          {error && <p className="text-sm text-red-700">Incorrect PIN.</p>}
          <button
            type="submit"
            className="min-h-11 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            Unlock
          </button>
        </form>
        <p className="text-center text-sm text-slate-600">
          To register a participant you do not need this PIN. Go back to home
          and choose "Start new participant".
        </p>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-sm text-slate-600 underline underline-offset-2"
        >
          Back to home
        </Link>
      </main>
    );
  }

  return <>{children}</>;
}
