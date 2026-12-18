import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import CenterMessage from "../../components/CenterMessage.tsx";
import type { Participant } from "../../data/types.ts";
import { useSyncStatus } from "../../hooks/useSyncStatus.ts";
import { day7Link, followUpDate } from "../../lib/studyProgress.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../../lib/ui.ts";

/** Asks people not to close the page while answers are still on the phone. */
export function UnsavedNotice() {
  const { state, pending } = useSyncStatus();
  if (state === "local" || pending === 0) return null;
  return (
    <p
      role="status"
      className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
    >
      Please keep this page open with an internet connection until your answers
      are saved ({pending} left).
    </p>
  );
}

export default function StudyDone({
  participant,
  postTestAt,
}: {
  participant: Participant;
  postTestAt: string;
}) {
  const { token } = participant;
  const link = token ? day7Link(token) : null;
  const remote = participant.mode === "remote";
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  useEffect(() => {
    if (!link || remote) return;
    let cancelled = false;
    void QRCode.toDataURL(link, { margin: 1, width: 480 }).then((url) => {
      if (!cancelled) setQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [link, remote]);

  const date = followUpDate(postTestAt).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <CenterMessage done>
      <h1 className="text-xl font-bold text-slate-900">Thank you!</h1>
      <UnsavedNotice />
      {link && (
        <section className="flex w-full max-w-sm flex-col items-center gap-3 rounded-md border border-slate-200 p-4">
          <h2 className="text-base font-semibold text-slate-900">
            One more short test on {date}
          </h2>
          <p>
            {remote
              ? "It takes about 8 minutes. Save your personal link now; you will need it that day."
              : "It takes about 8 minutes, in person on campus. Scan this code with your own phone and keep the page; you will open it that day."}
          </p>
          {qr && (
            <img
              src={qr}
              alt="QR code of your personal day-7 link"
              className="h-48 w-48"
            />
          )}
          <button
            type="button"
            className={remote ? PRIMARY_BUTTON : SECONDARY_BUTTON}
            onClick={() =>
              navigator.clipboard.writeText(link).then(
                () => setCopied("yes"),
                () => setCopied("failed"),
              )
            }
          >
            {copied === "yes" ? "Copied" : "Copy link"}
          </button>
          {(remote || copied === "failed") && (
            <a
              href={link}
              className="break-all text-xs text-sky-700 underline underline-offset-2"
            >
              {link}
            </a>
          )}
        </section>
      )}
      {!remote && (
        <>
          <p>Please hand the phone back to the facilitator.</p>
          <Link to="/" className={SECONDARY_BUTTON}>
            Home
          </Link>
        </>
      )}
    </CenterMessage>
  );
}
