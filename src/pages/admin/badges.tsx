import type { ComponentType } from "react";
import type { Condition, ParticipantStatus, Session } from "../../data/types.ts";
import {
  CardsIcon,
  CheckIcon,
  ClockIcon,
  CrossIcon,
  EmptyCircleIcon,
  type IconProps,
  SheetIcon,
  StopIcon,
  WarningIcon,
} from "./icons.tsx";

/** A session with no end time is still running; otherwise its outcome is
 * read off endedEarly, independent of the participant's latest status. */
export function deriveSessionStatus(session: Session): ParticipantStatus {
  if (session.endedAt === null) return "in_progress";
  return session.endedEarly ? "ended_early" : "completed";
}

/**
 * Shared facilitator-area badges. Every badge pairs a shape (icon) + colour
 * + text label (never colour alone) to match the lens-card convention in
 * content/scenarios.json (see CLAUDE.md "Colour is never the only cue").
 * Icons are hand-drawn SVGs rather than emoji so they render identically on
 * every device, including phones.
 */

type IconComponent = ComponentType<IconProps>;

const CONDITION_STYLE: Record<
  Condition,
  { Icon: IconComponent; label: string; className: string }
> = {
  cards: {
    Icon: CardsIcon,
    label: "Cards",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  sheet: {
    Icon: SheetIcon,
    label: "Sheet",
    className: "border-teal-200 bg-teal-50 text-teal-700",
  },
};

export function ConditionBadge({ condition }: { condition: Condition }) {
  const { Icon, label, className } = CONDITION_STYLE[condition];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

const STATUS_STYLE: Record<
  ParticipantStatus,
  { Icon: IconComponent; label: string; className: string }
> = {
  registered: {
    Icon: EmptyCircleIcon,
    label: "Registered",
    className: "border-slate-300 bg-slate-100 text-slate-600",
  },
  in_progress: {
    Icon: ClockIcon,
    label: "In progress",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  completed: {
    Icon: CheckIcon,
    label: "Completed",
    className: "border-emerald-200 bg-emerald-100 text-emerald-700",
  },
  ended_early: {
    Icon: StopIcon,
    label: "Ended early",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
};

export function AttemptStatusBadge({ status }: { status: ParticipantStatus }) {
  const { Icon, label, className } = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

export const STATUS_LEGEND: { status: ParticipantStatus; description: string }[] = [
  { status: "registered", description: "Created, hasn't started the task yet." },
  { status: "in_progress", description: "Currently doing the task right now." },
  { status: "completed", description: "Finished the task normally." },
  {
    status: "ended_early",
    description: "Left or was stopped before finishing this attempt.",
  },
];

type CorrectnessKind = "correct" | "incorrect" | "missed";

const CORRECTNESS_STYLE: Record<
  CorrectnessKind,
  { Icon: IconComponent; label: string; className: string }
> = {
  correct: {
    Icon: CheckIcon,
    label: "Correct",
    className: "border-emerald-200 bg-emerald-100 text-emerald-700",
  },
  incorrect: {
    Icon: CrossIcon,
    label: "Incorrect",
    className: "border-red-200 bg-red-100 text-red-700",
  },
  missed: {
    Icon: WarningIcon,
    label: "Missed",
    className: "border-amber-200 bg-amber-100 text-amber-700",
  },
};

export function CorrectnessBadge({
  kind,
  label,
}: {
  kind: CorrectnessKind;
  label?: string;
}) {
  const style = CORRECTNESS_STYLE[kind];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${style.className}`}
    >
      <style.Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label ?? style.label}
    </span>
  );
}
