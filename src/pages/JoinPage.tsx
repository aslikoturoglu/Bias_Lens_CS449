import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import ConsentChecklist, {
  type ConsentAnswers,
} from "../components/ConsentChecklist.tsx";
import { useDataStore } from "../data/context.tsx";
import { getDeviceId } from "../data/deviceId.ts";
import type { Participant } from "../data/types.ts";
import { participantPath } from "../lib/inAppTests.ts";
import { registrationErrorText } from "../lib/registrationError.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../lib/ui.ts";

/** Sign-up for people who take part alone through a shared link. No name, no
 * condition choice and no way into the facilitator screens. */
export default function JoinPage() {
  const store = useDataStore();
  const navigate = useNavigate();
  const [token] = useState(() => crypto.randomUUID());
  const [resume, setResume] = useState<Participant | null>(null);
  const [consent, setConsent] = useState<ConsentAnswers>({
    informed: false,
    risksData: false,
    voluntary: false,
    adult: false,
  });
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void store.listParticipants().then((participants) => {
      const open = participants.find(
        (p) => p.mode === "remote" && p.status !== "ended_early" && !p.isDemo,
      );
      if (!cancelled && open) setResume(open);
    });
    return () => {
      cancelled = true;
    };
  }, [store]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setShowErrors(true);
    if (!Object.values(consent).every(Boolean)) return;
    setSubmitting(true);
    setError(null);
    try {
      const participant = await store.registerParticipant({
        token,
        mode: "remote",
        isDemo: false,
        deviceId: getDeviceId(),
        consent: { ...consent, at: new Date().toISOString() },
      });
      navigate(participantPath(participant), { replace: true });
    } catch (err) {
      setError(registrationErrorText(err));
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col gap-5 px-4 py-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      <h1 className="mt-4 text-3xl font-bold text-slate-900">Bias Lens</h1>
      <p className="text-sm leading-relaxed text-slate-700">
        This is a student study about how people evaluate AI-generated texts
        (CS 449/549 Group 13, Sabancı University). You will answer a short
        test, do a learning activity and answer a second test. It takes about
        35 minutes, and there is a short follow-up one week later. Please do it
        alone and without help from AI tools.
      </p>

      {resume ? (
        <Link to={participantPath(resume)} className={SECONDARY_BUTTON}>
          Continue where you left off ({resume.id})
        </Link>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-5"
        >
          <ConsentChecklist
            value={consent}
            onChange={setConsent}
            showError={showErrors}
          />
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting} className={PRIMARY_BUTTON}>
            {submitting ? "Starting…" : "I agree, start"}
          </button>
        </form>
      )}
      <Link
        to="/privacy"
        className="text-xs text-slate-500 underline underline-offset-2"
      >
        Privacy note
      </Link>
    </main>
  );
}
