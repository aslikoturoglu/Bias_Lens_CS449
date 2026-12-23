import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import CenterMessage from "../../components/CenterMessage.tsx";
import { useDataStore } from "../../data/context.tsx";
import type {
  FormResponse,
  Participant,
  Session,
  TestPoint,
  TestResponse,
} from "../../data/types.ts";
import { inAppTests, participantPath } from "../../lib/inAppTests.ts";
import {
  currentStage,
  setForTestPoint,
  STAGE_NAMES,
  STUDY_STAGES,
} from "../../lib/studyProgress.ts";
import { PRIMARY_BUTTON } from "../../lib/ui.ts";
import QuestionForm from "./QuestionForm.tsx";
import StudyDone from "./StudyDone.tsx";
import StudyLayout, { StudyBody } from "./StudyLayout.tsx";
import TestRunner from "./TestRunner.tsx";

interface Loaded {
  participant: Participant;
  forms: FormResponse[];
  tests: TestResponse[];
  sessions: Session[];
}

function LearnIntro({ participant }: { participant: Participant }) {
  const cards = participant.condition === "cards";
  const remote = participant.mode === "remote";
  return (
    <StudyBody>
      <h1 className="text-xl font-bold text-slate-900">Learning activity</h1>
      {cards ? (
        <p className="text-sm leading-relaxed text-slate-700">
          You will work through 8 scenario cards and 4 lens cards.{" "}
          {remote
            ? "The cards are shown on your screen."
            : "The facilitator will put the printed cards in front of you. Scan them with this phone."}{" "}
          This takes about 10 minutes.
        </p>
      ) : (
        <p className="text-sm leading-relaxed text-slate-700">
          You will read a short information sheet. You have up to 10 minutes,
          and you can finish earlier.
        </p>
      )}
      <Link
        to={`/p/${participant.id}/${cards ? "scan" : "sheet"}`}
        className={PRIMARY_BUTTON}
      >
        {cards ? "Start with the cards" : "Start reading"}
      </Link>
    </StudyBody>
  );
}

/** The whole session, one step at a time. The step is always worked out from
 * what is already saved, so a reload continues where the person stopped. */
export default function StudyPage() {
  const { pid } = useParams<{ pid: string }>();
  const store = useDataStore();
  const navigate = useNavigate();
  const [data, setData] = useState<Loaded | null | undefined>(undefined);

  const load = useCallback(async (): Promise<Loaded | null> => {
    const participant = pid ? await store.getParticipant(pid) : undefined;
    if (!participant) return null;
    const [forms, tests, sessions] = await Promise.all([
      store.listFormResponses(participant.id),
      store.listTestResponses(participant.id),
      store.listSessionsByParticipant(participant.id),
    ]);
    return { participant, forms, tests, sessions };
  }, [store, pid]);

  useEffect(() => {
    let cancelled = false;
    void load().then((loaded) => {
      if (!cancelled) setData(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (data === undefined) return <CenterMessage>Loading…</CenterMessage>;
  if (data === null) {
    return (
      <CenterMessage>
        <p>No participant found with ID "{pid}" on this phone.</p>
        <Link to="/" className={PRIMARY_BUTTON}>
          Back to home
        </Link>
      </CenterMessage>
    );
  }

  const { participant, tests } = data;
  if (!inAppTests()) return <Navigate to={participantPath(participant)} replace />;
  const stage = currentStage(data);

  async function handleStepDone() {
    const loaded = await load();
    if (!loaded) return;
    const next = currentStage(loaded);
    const status = next === "done" ? "completed" : "in_progress";
    if (loaded.participant.status !== status) {
      await store.updateParticipant(participant.id, { status });
    }
    setData(loaded);
  }

  async function handleStop() {
    await store.updateParticipant(participant.id, { status: "ended_early" });
    navigate(participant.mode === "remote" ? "/ended" : "/", { replace: true });
  }

  if (stage === "untested") {
    return (
      <CenterMessage>
        <p>
          {participant.id} did the learning activity before the tests were part
          of the app, so the tests cannot be started for this participant.
        </p>
        <Link to="/" className={PRIMARY_BUTTON}>
          Back to home
        </Link>
      </CenterMessage>
    );
  }

  if (stage === "done") {
    const postTimes = tests
      .filter((t) => t.testPoint === "post")
      .map((t) => t.completedAt)
      .sort();
    return (
      <StudyDone
        participant={participant}
        postTestAt={postTimes[postTimes.length - 1]}
      />
    );
  }

  const test = (testPoint: TestPoint) => (
    <TestRunner
      key={testPoint}
      participantId={participant.id}
      testPoint={testPoint}
      setId={setForTestPoint(participant.setOrder, testPoint)}
      answeredItemIds={tests
        .filter((t) => t.testPoint === testPoint)
        .map((t) => t.itemId)}
      onDone={() => void handleStepDone()}
    />
  );

  return (
    <StudyLayout
      participantId={participant.id}
      stepLabel={`Step ${STUDY_STAGES.indexOf(stage) + 1} of ${STUDY_STAGES.length}: ${STAGE_NAMES[stage]}`}
      onStop={() => void handleStop()}
    >
      {stage === "pre" || stage === "post" ? (
        test(stage)
      ) : stage === "learn" ? (
        <LearnIntro participant={participant} />
      ) : (
        <QuestionForm
          key={stage}
          participantId={participant.id}
          form={stage}
          onDone={() => void handleStepDone()}
        />
      )}
    </StudyLayout>
  );
}
