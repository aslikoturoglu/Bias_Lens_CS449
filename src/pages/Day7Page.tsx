import { useEffect, useState } from "react";
import { useParams } from "react-router";
import CenterMessage from "../components/CenterMessage.tsx";
import { useDataStore } from "../data/context.tsx";
import type { Day7Access } from "../data/types.ts";
import {
  followUpDate,
  followUpIsOpen,
  ITEMS_PER_TEST,
} from "../lib/studyProgress.ts";
import { PRIMARY_BUTTON } from "../lib/ui.ts";
import { UnsavedNotice } from "./study/StudyDone.tsx";
import StudyLayout from "./study/StudyLayout.tsx";
import TestRunner from "./study/TestRunner.tsx";

/** Day-7 test, opened from the personal link on any phone. */
export default function Day7Page() {
  const { token } = useParams<{ token: string }>();
  const store = useDataStore();
  const [access, setAccess] = useState<Day7Access | null | "loading" | "failed">(
    "loading",
  );
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    store.openDay7(token ?? "").then(
      (result) => {
        if (!cancelled) setAccess(result);
      },
      () => {
        if (!cancelled) setAccess("failed");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [store, token]);

  if (access === "loading") return <CenterMessage>Loading…</CenterMessage>;
  if (access === "failed") {
    return (
      <CenterMessage>
        <p>
          Could not reach the study database. Check your internet connection
          and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={PRIMARY_BUTTON}
        >
          Try again
        </button>
      </CenterMessage>
    );
  }
  if (access === null) {
    return (
      <CenterMessage>
        <p>
          This link is not valid. Please check that you copied all of it, or ask
          the person who invited you.
        </p>
      </CenterMessage>
    );
  }

  const { participant, postTestAt, answeredItemIds } = access;
  if (done || answeredItemIds.length >= ITEMS_PER_TEST) {
    return (
      <CenterMessage done>
        <h1 className="text-xl font-bold text-slate-900">
          Thank you, you are done!
        </h1>
        <UnsavedNotice />
        <p>That was the last part of the study.</p>
      </CenterMessage>
    );
  }
  if (!participant.isDemo) {
    if (!postTestAt) {
      return (
        <CenterMessage>
          <p>This test opens one week after you finish the main session.</p>
        </CenterMessage>
      );
    }
    if (!followUpIsOpen(postTestAt)) {
      return (
        <CenterMessage>
          <h1 className="text-xl font-bold text-slate-900">
            Please come back on{" "}
            {followUpDate(postTestAt).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </h1>
          <p>Keep this link. The short test opens about one week after your session.</p>
        </CenterMessage>
      );
    }
  }

  return (
    <StudyLayout participantId={participant.id} stepLabel="One-week follow-up">
      <TestRunner
        participantId={participant.id}
        testPoint="day7"
        setId="C"
        answeredItemIds={answeredItemIds}
        onDone={() => setDone(true)}
      />
    </StudyLayout>
  );
}
