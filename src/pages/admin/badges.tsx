import type { ComponentType } from "react";
import type { Condition } from "../../data/types.ts";
import {
  CardsIcon,
  CheckIcon,
  ClockIcon,
  CrossIcon,
  type IconProps,
  SheetIcon,
  WarningIcon,
} from "./icons.tsx";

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

const STATUS_STYLE = {
  progress: {
    Icon: ClockIcon,
    label: "In progress",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  completed: {
    Icon: CheckIcon,
    label: "Completed",
    className: "border-emerald-200 bg-emerald-100 text-emerald-700",
  },
};

export function StatusBadge({ finished }: { finished: boolean }) {
  const { Icon, label, className } =
    STATUS_STYLE[finished ? "completed" : "progress"];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
}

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
