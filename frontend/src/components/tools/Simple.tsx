/** Enkla verktyg som inte sparar något: jordning, snabbavslappning, defusion och timer. */
import { useEffect, useState } from "react";
import { Timer } from "@/components/Timer";
import type { Exercise } from "@/lib/content";
import { useLogExercise } from "@/lib/queries";

const SENSES = [
  [5, "saker du ser"],
  [4, "saker du känner med kroppen"],
  [3, "ljud du hör"],
  [2, "dofter"],
  [1, "smak"],
] as const;

export function Grounding() {
  const [i, setI] = useState(0);
  const done = i >= SENSES.length;
  const [n, label] = SENSES[Math.min(i, SENSES.length - 1)]!;
  return (
    <div className="text-center" aria-live="polite">
      {done ? (
        <p className="text-xl font-bold">Klart. Ta ett lugnt andetag och fortsätt med det du gjorde.</p>
      ) : (
        <>
          <p className="text-6xl font-extrabold text-deep">{n}</p>
          <p className="mt-1 text-xl">{label}</p>
          <p className="mt-2 text-sm text-mut">Namnge dem tyst eller högt. Ta den tid du behöver.</p>
        </>
      )}
      <button type="button" className="btn btn-pri mt-5" onClick={() => setI(done ? 0 : i + 1)}>
        {done ? "Börja om" : "Nästa"}
      </button>
    </div>
  );
}

const QUICK = [
  "Andas in lugnt …",
  "… och ut. Tänk ”slappna av”.",
  "Andas in igen …",
  "… och ut. Släpp axlarna.",
  "Ett sista andetag …",
  "Sök igenom kroppen och släpp spänningar.",
  "Fortsätt med det du skulle göra.",
];

export function QuickRelax() {
  const [step, setStep] = useState<number | null>(null);
  useEffect(() => {
    if (step === null || step >= QUICK.length - 1) return;
    const t = setTimeout(() => setStep(step + 1), 4500);
    return () => clearTimeout(t);
  }, [step]);
  return (
    <div className="text-center">
      <p className="min-h-[3.5rem] text-xl font-bold" aria-live="polite">
        {step === null ? "Ungefär 30 sekunder. Tryck på start." : QUICK[step]}
      </p>
      <button type="button" className="btn btn-pri mt-4" onClick={() => setStep(0)}>
        {step === null ? "Starta" : "Börja om"}
      </button>
    </div>
  );
}

export function Defusion() {
  const [thought, setThought] = useState("");
  const t = thought.trim().replace(/[.!]+$/, "");
  const lower = t ? t[0]!.toLowerCase() + t.slice(1) : "";
  return (
    <div>
      <label htmlFor="defuse" className="block font-semibold">
        Din orostanke
      </label>
      <input
        id="defuse"
        className="field mt-1"
        value={thought}
        maxLength={200}
        placeholder="Till exempel: jag kommer att misslyckas"
        onChange={(e) => setThought(e.target.value)}
      />
      {lower && (
        <ol className="mt-4 space-y-2" aria-live="polite">
          <li className="card">{t}.</li>
          <li className="card">Jag har tanken att {lower}.</li>
          <li className="card">Jag märker att jag har tanken att {lower}.</li>
        </ol>
      )}
      <p className="mt-3 text-sm text-mut">
        Läs dem långsamt, en i taget. Märk skillnaden. Tanken är densamma, men avståndet växer.
      </p>
    </div>
  );
}

export function TimerTool({ exercise }: { exercise: Exercise }) {
  const log = useLogExercise();
  return (
    <Timer
      storageKey={`lugnare.timer.${exercise.key}`}
      minutes={exercise.timer ?? [10]}
      onEnd={(seconds) => seconds > 30 && log.mutate({ key: exercise.key, duration: seconds })}
    />
  );
}

const MUSCLES = [
  "Händer och underarmar",
  "Överarmar",
  "Panna och ögon",
  "Käke och mun",
  "Nacke",
  "Axlar",
  "Rygg",
  "Mage",
  "Lår",
  "Underben och fötter",
];

export function Relaxation({ exercise }: { exercise: Exercise }) {
  return (
    <div>
      <p className="font-semibold">
        Spänn i 5 sekunder, släpp och känn skillnaden i 10–15 sekunder. I den här ordningen:
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-6">
        {MUSCLES.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-mut">Från vecka 2 släpper du bara, utan att spänna först.</p>
      <div className="mt-5">
        <TimerTool exercise={{ ...exercise, timer: [15, 7, 3] }} />
      </div>
    </div>
  );
}
