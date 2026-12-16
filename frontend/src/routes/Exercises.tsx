/**
 * Övningarna. Biblioteket visar först det som hjälper i stunden, sedan veckans övningar
 * och sist alla, grupperade. Det filtreras efter valda teman, men allt finns kvar och
 * kan visas (D-025). Varje övning har en egen sida med verktyget.
 */
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { Breathing } from "@/components/Breathing";
import { ReadAloud } from "@/components/ReadAloud";
import { Exposure, ProblemSolving, UncertaintyExperiment } from "@/components/tools/Entries";
import { Defusion, Grounding, QuickRelax, Relaxation, TimerTool } from "@/components/tools/Simple";
import { SortWorry, WorryTime } from "@/components/tools/Worry";
import { exerciseByKey, exerciseGroups, exercises, weekExercises, type Exercise } from "@/lib/content";
import { useLogExercise, useProfile, useProgram } from "@/lib/queries";

export function ExerciseCard({ exercise }: { exercise: Exercise }) {
  return (
    <Link to={`/ovningar/${exercise.key}`} className="card block text-ink no-underline hover:border-deep">
      <b className="block text-lg">{exercise.title}</b>
      <span className="block text-sm">Hjälper när {exercise.whenHelps}.</span>
      <span className="mt-2 inline-block rounded-full bg-sky px-2 py-0.5 text-xs font-bold text-deep">
        {exercise.minutes}
      </span>
    </Link>
  );
}

function Grid({ items }: { items: Exercise[] }) {
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((e) => (
        <ExerciseCard key={e.key} exercise={e} />
      ))}
    </div>
  );
}

export function Exercises() {
  const profile = useProfile();
  const program = useProgram();
  const [showAll, setShowAll] = useState(false);
  const themes = profile.data?.themes ?? [];
  const filtered =
    showAll || themes.length === 0
      ? exercises
      : exercises.filter((e) => e.themes.some((t) => themes.includes(t as never)));
  const week = program.data?.has_program ? (program.data.week ?? 1) : null;

  return (
    <div className="wrap py-8">
      <h1>Övningar</h1>
      <p className="mt-2 max-w-[60ch] text-mut">
        Dina verktyg. Programmet säger vilka du tränar på den här veckan, men du kan använda alla när du vill.
      </p>

      <section className="card mt-6" aria-labelledby="now-title">
        <h2 id="now-title">Jobbigt just nu?</h2>
        <Grid items={exercises.filter((e) => e.forNow)} />
      </section>

      {week && (
        <section className="mt-8" aria-labelledby="week-title">
          <h2 id="week-title">Veckans övningar</h2>
          <Grid items={weekExercises(week)} />
        </section>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <p className="text-mut">
          {showAll || themes.length === 0 ? "Visar alla övningar." : "Visar övningar för det du valt att få hjälp med."}
        </p>
        {themes.length > 0 && (
          <button type="button" className="btn text-sm" onClick={() => setShowAll(!showAll)} aria-pressed={showAll}>
            {showAll ? "Visa bara mina" : "Visa alla"}
          </button>
        )}
      </div>
      {Object.entries(exerciseGroups).map(([group, title]) => {
        const items = filtered.filter((e) => e.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} className="mt-6" aria-labelledby={`group-${group}`}>
            <h2 id={`group-${group}`}>{title}</h2>
            <Grid items={items} />
          </section>
        );
      })}
    </div>
  );
}

function Tool({ exercise }: { exercise: Exercise }) {
  const log = useLogExercise();
  switch (exercise.tool) {
    case "breath":
      return <Breathing onDone={(s) => log.mutate({ key: exercise.key, duration: s })} />;
    case "worry":
      return <WorryTime />;
    case "sort":
      return <SortWorry />;
    case "problem":
      return <ProblemSolving />;
    case "uncertainty":
      return <UncertaintyExperiment />;
    case "exposure":
      return <Exposure warning={exercise.warning} />;
    case "timer":
      return <TimerTool exercise={exercise} />;
    case "relax":
      return <Relaxation exercise={exercise} />;
    case "quick":
      return <QuickRelax />;
    case "defuse":
      return <Defusion />;
    case "ground":
      return <Grounding />;
    default:
      return null;
  }
}

export function ExercisePage() {
  const { key = "" } = useParams();
  const [params] = useSearchParams();
  const exercise = exerciseByKey(key);
  const firstDay = key === "andning" && params.get("forsta") === "1";

  if (!exercise)
    return (
      <div className="wrap py-10">
        <h1>Övningen finns inte</h1>
        <Link to="/ovningar" className="btn mt-4">
          Till övningarna
        </Link>
      </div>
    );

  const howText = [exercise.title + ".", exercise.why, "Så gör du.", ...exercise.how].join(" ");
  return (
    <article className="wrap max-w-2xl py-8">
      {!firstDay && (
        <Link to="/ovningar" className="text-sm">
          ← Övningar
        </Link>
      )}
      <h1 className="mt-2">{firstDay ? "En sak att göra direkt" : exercise.title}</h1>
      {firstDay && <p className="mt-2">Innan du läser något mer: tre minuter långsam andning.</p>}
      <p className="mt-2 text-lg">Hjälper när {exercise.whenHelps}.</p>
      <p className="mt-1 text-sm text-mut">
        {exercise.minutes} · Stöd i forskningen: {exercise.evidence.level}
      </p>

      {exercise.warning && exercise.tool !== "exposure" && <p className="note mt-4">{exercise.warning}</p>}

      <section className="card mt-5" aria-labelledby="how-title">
        <p>{exercise.why}</p>
        <h2 id="how-title" className="mt-4 text-xl">
          Så gör du
        </h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-6">
          {exercise.how.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="mt-4">
          <ReadAloud text={howText} audioSrc={exercise.audio ?? undefined} />
        </div>
      </section>

      {exercise.tool && (
        <section className="card mt-5" aria-label="Verktyg">
          <Tool exercise={exercise} />
        </section>
      )}

      <details className="card mt-6">
        <summary className="cursor-pointer font-bold">Läs mer: forskningen bakom</summary>
        <p className="mt-3">
          <b>Stöd i forskningen: {exercise.evidence.level}.</b> {exercise.evidence.note}
        </p>
        <ul className="mt-2 list-disc pl-5 text-sm">
          {exercise.sources.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </details>

      <Link to="/hem" className={`btn mt-6 ${firstDay ? "btn-pri" : ""}`}>
        {firstDay ? "Till Hem" : "Tillbaka till Hem"}
      </Link>
    </article>
  );
}
