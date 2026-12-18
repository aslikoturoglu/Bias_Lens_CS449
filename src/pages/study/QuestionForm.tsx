import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { forms, type FormQuestion } from "../../content/studyContent.ts";
import { useDataStore } from "../../data/context.tsx";
import type { FormAnswer, FormId } from "../../data/types.ts";
import { PRIMARY_BUTTON, TEXT_INPUT } from "../../lib/ui.ts";
import { StudyBody } from "./StudyLayout.tsx";

type Answers = Record<string, FormAnswer>;

const LIKERT = [1, 2, 3, 4, 5];

function RadioBox({
  name,
  label,
  checked,
  onSelect,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center justify-center rounded-md border px-3 py-2 text-center text-sm font-medium has-focus-visible:outline has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky-600 ${
        checked
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-300 text-slate-800"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      {label}
    </label>
  );
}

function Question({
  question,
  answers,
  onAnswer,
}: {
  question: FormQuestion;
  answers: Answers;
  onAnswer: (id: string, value: FormAnswer) => void;
}) {
  const { id, label } = question;
  const value = answers[id] ?? null;
  const labelClass = "text-base font-medium text-slate-900";

  if (question.type === "text") {
    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        <input
          id={id}
          type="text"
          maxLength={100}
          autoComplete="off"
          value={value ?? ""}
          onChange={(e) => onAnswer(id, e.target.value || null)}
          className={TEXT_INPUT}
        />
      </div>
    );
  }

  if (question.type === "slider") {
    const set = (v: string) => onAnswer(id, Number(v));
    return (
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className={labelClass}>
          {question.name}
          <span className="block text-sm font-normal text-slate-700">{label}</span>
        </label>
        {/* Starts unanswered. Releasing the thumb without moving it counts as
            choosing the middle, which a change event alone would miss. */}
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={5}
          value={value ?? 50}
          aria-valuetext={value === null ? "Not answered" : String(value)}
          onChange={(e) => set(e.target.value)}
          onPointerUp={(e) => set(e.currentTarget.value)}
          className={`h-11 w-full accent-slate-900 ${value === null ? "opacity-40" : ""}`}
        />
        <div className="flex justify-between gap-2 text-sm text-slate-600">
          <span>{question.low}</span>
          <span className="font-semibold text-slate-900">
            {value === null ? "Not answered" : value}
          </span>
          <span>{question.high}</span>
        </div>
      </div>
    );
  }

  const options =
    question.type === "likert"
      ? LIKERT.map((n) => ({ value: n as FormAnswer, label: String(n) }))
      : question.options.map((o) => ({ value: o as FormAnswer, label: o }));
  const textFor = question.type === "choice" ? question.textFor : undefined;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={`mb-2 ${labelClass}`}>{label}</legend>
      <div
        className={
          question.type === "likert"
            ? "grid grid-cols-5 gap-1.5"
            : "grid gap-2 sm:grid-cols-2"
        }
      >
        {options.map((option) => (
          <RadioBox
            key={option.label}
            name={id}
            label={option.label}
            checked={value === option.value}
            onSelect={() => {
              onAnswer(id, option.value);
              if (textFor && option.value !== textFor) {
                onAnswer(`${id}Text`, null);
              }
            }}
          />
        ))}
      </div>
      {question.type === "likert" && (
        <div className="flex justify-between text-xs text-slate-600">
          <span>Strongly disagree</span>
          <span>Strongly agree</span>
        </div>
      )}
      {textFor && value === textFor && (
        <input
          type="text"
          aria-label={textFor}
          maxLength={100}
          autoComplete="off"
          value={answers[`${id}Text`] ?? ""}
          onChange={(e) => onAnswer(`${id}Text`, e.target.value || null)}
          className={TEXT_INPUT}
        />
      )}
    </fieldset>
  );
}

export default function QuestionForm({
  participantId,
  form,
  onDone,
}: {
  participantId: string;
  form: FormId;
  onDone: () => void;
}) {
  const store = useDataStore();
  const { title, intro, questions } = forms[form];
  const [answers, setAnswers] = useState<Answers>(() =>
    Object.fromEntries(questions.map((q) => [q.id, null])),
  );
  const [warned, setWarned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const startRef = useRef(0);
  useLayoutEffect(() => {
    startRef.current = Date.now();
  }, []);

  const blank = questions.filter((q) => answers[q.id] === null).length;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (blank > 0 && !warned) {
      setWarned(true);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await store.saveFormResponse({
        participantId,
        form,
        answers,
        timeMs: Date.now() - startRef.current,
      });
      onDone();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <StudyBody>
      <h1 className="text-xl font-bold text-slate-900">{title}</h1>
      {form === "info" && (
        <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          Your participant ID:{" "}
          <strong className="text-lg text-slate-900">{participantId}</strong>
        </p>
      )}
      <p className="text-sm text-slate-700">{intro}</p>
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-7">
        {questions.map((question) => (
          <Question
            key={question.id}
            question={question}
            answers={answers}
            onAnswer={(id, value) =>
              setAnswers((prev) => ({ ...prev, [id]: value }))
            }
          />
        ))}
        {warned && blank > 0 && (
          <p
            role="alert"
            className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
          >
            {blank} question{blank === 1 ? " is" : "s are"} still blank. You can
            answer now, or continue without answering.
          </p>
        )}
        {failed && (
          <p role="alert" className="text-sm text-red-700">
            Your answers could not be saved on this phone. Please try again.
          </p>
        )}
        <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>
          {warned && blank > 0 ? "Continue without answering" : "Continue"}
        </button>
      </form>
    </StudyBody>
  );
}
