import { Link } from "react-router";
import { useDataStore } from "../data/context.tsx";

export default function PrivacyPage() {
  const store = useDataStore();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-4 px-4 py-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <h1 className="mt-4 text-2xl font-bold text-slate-900">Privacy note</h1>
      <div className="space-y-3 text-sm leading-relaxed text-slate-700">
        <p>
          If you take part in person, your name is recorded only in a separate
          contact list, on the phone used for the session and in the
          access-restricted study database that only the project team can
          read. It is kept apart from your answers, is used only for the
          one-week follow-up, is never shared with an AI service, and is
          deleted after the follow-up. If you take part online, we do not ask
          for your name. Your answers are stored under a participant code (like
          "P001"), never with your name.
        </p>
        <p>
          The phone camera is used only to read the QR code on each card. No
          photo, video or audio is ever stored or sent anywhere.
        </p>
        <p>
          {store.backend === "remote"
            ? "Your answers are stored on this device and in an access-restricted online database that only the project team can read. The database is hosted by Supabase in the European Union (Ireland) and this website by Vercel; they may process technical data such as your IP address to deliver the service."
            : "All data for this study is stored on this device until a facilitator exports it."}{" "}
          Study results are shared only in aggregate (e.g. averages), never per
          person.
        </p>
        <p>
          For the full informed consent text, see the "Read the full consent
          form" link during registration, or ask the facilitator for a paper
          copy.
        </p>
      </div>
      <Link
        to="/"
        className="mt-2 inline-flex min-h-11 w-fit items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
      >
        Back to home
      </Link>
    </main>
  );
}
