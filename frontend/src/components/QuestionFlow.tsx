/**
 * En fråga per skärm (låg ork). Ett tryck på ett svar sparar det och går vidare.
 * Svaren sparas som utkast på servern, så att användaren kan fortsätta efter ett avbrott.
 */
import { useEffect, useId, useRef } from "react";
import type { Instrument } from "@/lib/content";
import { stepCount, type Answers } from "@/lib/answers";

type Props = {
  instrument: Instrument;
  step: number;
  value: Answers;
  onAnswer: (next: Answers) => void;
  onBack: () => void;
  backLabel?: string;
};

export function QuestionStep({ instrument, step, value, onAnswer, onBack, backLabel = "Tillbaka" }: Props) {
  const isFunction = step >= instrument.items.length;
  const question = isFunction ? (instrument.function?.question ?? "") : (instrument.items[step] ?? "");
  const options = isFunction ? (instrument.function?.options ?? []) : instrument.options;
  const selected = isFunction ? value.function : (value.answers[step] ?? null);
  const total = stepCount(instrument);
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  // Flytta fokus till den nya frågan, så att skärmläsare läser upp den.
  useEffect(() => heading.current?.focus(), [step]);

  function choose(i: number) {
    if (isFunction) onAnswer({ ...value, function: i });
    else onAnswer({ ...value, answers: value.answers.map((a, j) => (j === step ? i : a)) });
  }

  return (
    <section aria-labelledby={headingId}>
      <p className="text-sm font-semibold text-mut">
        Fråga {step + 1} av {total}
      </p>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-sky"
        role="progressbar"
        aria-label="Hur långt du kommit"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={step}
      >
        <div className="h-full rounded-full bg-deep" style={{ width: `${(step / total) * 100}%` }} />
      </div>
      {!isFunction && step === 0 && <p className="mt-5 text-mut">{instrument.instruction}</p>}
      <h2 id={headingId} ref={heading} tabIndex={-1} className="mt-4 outline-none">
        {question}
      </h2>
      <div className="mt-5 grid gap-2.5" role="group" aria-labelledby={headingId}>
        {options.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`btn min-h-[56px] justify-start rounded-2xl px-5 text-left text-[17px] ${selected === i ? "btn-pri" : ""}`}
            aria-pressed={selected === i}
            onClick={() => choose(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="btn mt-6 border-transparent px-2 text-mut" onClick={onBack}>
        ← {backLabel}
      </button>
    </section>
  );
}
