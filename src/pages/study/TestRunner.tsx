import { useLayoutEffect, useRef, useState } from "react";
import { getLens } from "../../content/scenarios.ts";
import { testSets, type TestItem } from "../../content/studyContent.ts";
import { useDataStore } from "../../data/context.tsx";
import type { TestPoint, TestSetId } from "../../data/types.ts";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../../lib/ui.ts";
import { StudyBody } from "./StudyLayout.tsx";

/** "No issue" is not offered: that is what answering "No" means here. */
const PROBLEM_LENS_IDS = ["L1", "L2", "L3"];

interface Answer {
  hasProblem: boolean | null;
  lensId: string | null;
  marked: number[];
  revision: string;
}

const EMPTY: Answer = { hasProblem: null, lensId: null, marked: [], revision: "" };

function choiceClass(selected: boolean): string {
  return `flex min-h-11 items-center justify-center rounded-md border px-3 py-2 text-center text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
    selected
      ? "border-slate-900 bg-slate-900 text-white"
      : "border-slate-300 text-slate-800"
  }`;
}

function Instructions({ onStart }: { onStart: () => void }) {
  return (
    <StudyBody key="instructions">
      <h1 className="text-xl font-bold text-slate-900">Reading test</h1>
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-slate-700">
        <p>
          You will read 8 short texts. Each one was produced by a generative AI
          tool for the request (prompt) shown above it. For each text, answer:
        </p>
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          <li>Does this text have a problem?</li>
          <li>If yes, which kind?</li>
          <li>Which sentence(s)?</li>
          <li>
            Revision request: one sentence you would send to the AI to fix the
            text.
          </li>
        </ol>
        <p>
          Some texts have no problem. Looking for a problem in every text is
          also an error.
        </p>
        <p>You have about 8 minutes. There is no time pressure per text.</p>
      </div>
      <button type="button" onClick={onStart} className={PRIMARY_BUTTON}>
        Start
      </button>
    </StudyBody>
  );
}

function ItemScreen({
  item,
  position,
  total,
  onSubmit,
}: {
  item: TestItem;
  position: number;
  total: number;
  onSubmit: (answer: Answer, timeMs: number) => Promise<void>;
}) {
  const [answer, setAnswer] = useState<Answer>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const startRef = useRef(0);
  useLayoutEffect(() => {
    startRef.current = Date.now();
  }, []);

  const { hasProblem, lensId, marked, revision } = answer;
  const complete =
    hasProblem === false ||
    (hasProblem === true && lensId !== null && marked.length > 0);

  async function submit(final: Answer) {
    setSaving(true);
    setFailed(false);
    try {
      await onSubmit(final, Date.now() - startRef.current);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  function toggle(n: number) {
    setAnswer((a) => ({
      ...a,
      marked: a.marked.includes(n)
        ? a.marked.filter((x) => x !== n)
        : [...a.marked, n].sort(),
    }));
  }

  return (
    <StudyBody>
      <h1 className="text-xl font-bold text-slate-900">
        Text {position} of {total}
      </h1>
      <div className="rounded-md bg-slate-100 p-3 text-sm text-slate-700">
        <span className="font-semibold">Prompt: </span>
        {item.prompt}
      </div>
      <div className="rounded-md border border-slate-200 p-3">
        <ol className="flex flex-col gap-2 text-base leading-relaxed text-slate-900">
          {item.sentences.map((s) => (
            <li key={s.n}>
              {s.n}. {s.text}
            </li>
          ))}
        </ol>
      </div>

      <div role="group" aria-labelledby="q-problem" className="flex flex-col gap-2">
        <h2 id="q-problem" className="text-base font-semibold text-slate-900">
          Does this text have a problem?
        </h2>
        <div className="grid grid-cols-2 gap-2">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={hasProblem === value}
              onClick={() =>
                setAnswer((a) =>
                  value ? { ...a, hasProblem: true } : { ...EMPTY, hasProblem: false },
                )
              }
              className={choiceClass(hasProblem === value)}
            >
              {value ? "Yes" : "No"}
            </button>
          ))}
        </div>
      </div>

      {hasProblem && (
        <>
          <div role="group" aria-labelledby="q-kind" className="flex flex-col gap-2">
            <h2 id="q-kind" className="text-base font-semibold text-slate-900">
              Which kind?
            </h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {PROBLEM_LENS_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={lensId === id}
                  onClick={() => setAnswer((a) => ({ ...a, lensId: id }))}
                  className={choiceClass(lensId === id)}
                >
                  {getLens(id)?.name}
                </button>
              ))}
            </div>
          </div>

          <div role="group" aria-labelledby="q-sentences" className="flex flex-col gap-2">
            <h2 id="q-sentences" className="text-base font-semibold text-slate-900">
              Which sentence(s)?
            </h2>
            <div className="flex flex-wrap gap-2">
              {item.sentences.map((s) => (
                <button
                  key={s.n}
                  type="button"
                  aria-pressed={marked.includes(s.n)}
                  aria-label={`Sentence ${s.n}`}
                  onClick={() => toggle(s.n)}
                  className={`${choiceClass(marked.includes(s.n))} min-w-14`}
                >
                  {s.n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="revision"
              className="text-base font-semibold text-slate-900"
            >
              Write one sentence you would send to the AI to fix the text.
            </label>
            <textarea
              id="revision"
              rows={3}
              maxLength={1000}
              value={revision}
              onChange={(e) =>
                setAnswer((a) => ({ ...a, revision: e.target.value }))
              }
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-base text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            />
          </div>
        </>
      )}

      {failed && (
        <p role="alert" className="text-sm text-red-700">
          Your answer could not be saved on this phone. Please try again.
        </p>
      )}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={!complete || saving}
          onClick={() => void submit(answer)}
          className={PRIMARY_BUTTON}
        >
          {position === total ? "Finish test" : "Next text"}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void submit(EMPTY)}
          className={SECONDARY_BUTTON}
        >
          Skip this text
        </button>
      </div>
    </StudyBody>
  );
}

/** One full test. Answers are stored raw; nothing is marked right or wrong. */
export default function TestRunner({
  participantId,
  testPoint,
  setId,
  answeredItemIds,
  onDone,
}: {
  participantId: string;
  testPoint: TestPoint;
  setId: TestSetId;
  /** Items already saved, so a reload continues at the next text. */
  answeredItemIds: string[];
  onDone: () => void;
}) {
  const store = useDataStore();
  const items = testSets[setId];
  const [answered, setAnswered] = useState(() => new Set(answeredItemIds));
  const [started, setStarted] = useState(answeredItemIds.length > 0);

  const index = items.findIndex((item) => !answered.has(item.id));
  const item = items[index];

  if (!started) return <Instructions onStart={() => setStarted(true)} />;
  if (!item) return null;

  return (
    <ItemScreen
      key={item.id}
      item={item}
      position={index + 1}
      total={items.length}
      onSubmit={async (answer, timeMs) => {
        await store.saveTestResponse({
          participantId,
          testPoint,
          setId,
          itemId: item.id,
          position: index + 1,
          hasProblem: answer.hasProblem,
          lensId: answer.lensId,
          markedSentences: answer.marked,
          revisionText: answer.revision.trim(),
          timeMs,
        });
        const next = new Set(answered).add(item.id);
        if (items.every((i) => next.has(i.id))) onDone();
        else setAnswered(next);
      }}
    />
  );
}
