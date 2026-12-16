/**
 * Hem. Överst: hälsning och ditt nästa steg, en sak i taget.
 * I läget "Bara en sak idag" visas bara det och Akut hjälp. Resten ligger bakom "Visa mer".
 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Hero } from "@/components/Brand";
import { CareNotes } from "@/components/CareNotes";
import { CrisisButton } from "@/components/Crisis";
import { exercises, gad7, summaryFor, themes } from "@/lib/content";
import { useCrisis } from "@/lib/crisis-context";
import { useCreateEntry, useHome, useSetTask, useSettings, useUpdateSettings } from "@/lib/queries";
import type { Home as HomeData, PlanItem } from "@/lib/schemas";

const TYPE_LABEL: Record<PlanItem["type"], string> = {
  read: "Läs",
  practice: "Öva",
  log: "Logga",
  measure: "Mät",
  write: "Skriv",
};

function greeting(name: string | null): string {
  const h = new Date().getHours();
  const part = h < 10 ? "God morgon" : h < 18 ? "Hej" : "God kväll";
  return name ? `${part}, ${name}` : part;
}

type StepText = { title: string; text: string; button: string };

function stepText(step: HomeData["next_step"]): StepText {
  switch (step.kind) {
    case "crisis":
      return {
        title: "Prata med någon",
        text: "Du har svarat att du haft tunga tankar. Det finns hjälp dygnet runt.",
        button: "Visa stödlinjer",
      };
    case "lesson":
      return {
        title: step.title ?? "Veckans lektion",
        text: `Veckans lektion. Tar ungefär ${step.minutes ?? 5} minuter, och du kan lyssna i stället för att läsa.`,
        button: "Läs lektionen",
      };
    case "gad7":
      return {
        title: "Veckans mätning",
        text: "Sju korta frågor om hur du mått. Så ser du hur det går över tid.",
        button: "Svara på frågorna",
      };
    case "journal":
      return {
        title: "Hur är oron idag?",
        text: "Skriv en rad i dagboken. Det tar en halv minut.",
        button: "Skriv i dagboken",
      };
    case "worry_time":
      return { title: "Orostid", text: "Gå igenom det du har skjutit upp under dagen.", button: "Till orostiden" };
    case "task":
      return { title: step.title ?? "Nästa uppgift", text: "Nästa sak i veckans plan.", button: "Sätt igång" };
    case "done":
      return {
        title: "Du är klar för idag",
        text: "Om oron kommer finns övningar som hjälper i stunden.",
        button: "Se övningar",
      };
  }
}

function NextStepCard({ step }: { step: HomeData["next_step"] }) {
  const { open } = useCrisis();
  const t = stepText(step);
  return (
    <div className="card mt-5 border-deep bg-bg p-6 shadow-[0_10px_30px_-18px_rgb(20_60_40/0.4)]">
      <span className="text-sm font-bold text-mut">Ditt nästa steg</span>
      <h2 className="mt-1.5">{t.title}</h2>
      <p className="mt-2 text-mut">{t.text}</p>
      {step.kind === "crisis" ? (
        <button type="button" className="btn btn-acc mt-5 w-full min-h-[56px] text-lg" onClick={open}>
          {t.button}
        </button>
      ) : (
        <Link to={step.link ?? "/hem"} className="btn btn-pri mt-5 w-full min-h-[56px] text-lg">
          {t.button} →
        </Link>
      )}
    </div>
  );
}

function WeekPlan({ week }: { week: NonNullable<HomeData["week"]> }) {
  const setTask = useSetTask();
  const done = week.items.filter((i) => i.done).length;
  return (
    <section className="card" aria-labelledby="plan-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="plan-title">Veckans plan</h2>
        <span className="text-sm text-mut">
          {done} av {week.items.length} klara
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-sky" aria-hidden="true">
        <div className="h-full bg-leaf" style={{ width: `${(done / Math.max(week.items.length, 1)) * 100}%` }} />
      </div>
      <ul className="mt-3">
        {week.items.map((item) => (
          <li key={item.key} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
            {item.kind === "task" ? (
              <button
                type="button"
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 ${item.done ? "border-leaf bg-leaf text-bg" : "border-line"}`}
                aria-pressed={item.done}
                aria-label={`${item.title}: ${item.done ? "klar" : "inte klar"}`}
                onClick={() => setTask.mutate({ key: item.key, done: !item.done })}
              >
                {item.done ? "✓" : ""}
              </button>
            ) : (
              <span
                aria-hidden="true"
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 ${item.done ? "border-leaf bg-leaf text-bg" : "border-line"}`}
              >
                {item.done ? "✓" : ""}
              </span>
            )}
            <Link to={item.link} className="flex min-h-[44px] flex-1 items-center gap-2 text-ink no-underline">
              <span className="rounded-full bg-sky px-2 py-0.5 text-xs font-bold text-deep">
                {TYPE_LABEL[item.type]}
              </span>
              <span className={item.done ? "text-mut line-through" : ""}>{item.title}</span>
              {item.kind === "lesson" && <span className="sr-only">{item.done ? ", läst" : ", inte läst"}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuickRating({ week }: { week: number }) {
  const [level, setLevel] = useState(5);
  const [topic, setTopic] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const create = useCreateEntry();
  function save(postponed: boolean) {
    create.mutate(
      { intensity: level, topic: topic.trim(), kind: null, action: "", postponed },
      {
        onSuccess: () => {
          setTopic("");
          setSaved(postponed ? "Uppskjuten till orostiden." : "Sparat i dagboken.");
        },
      },
    );
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    save(false);
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2 className="text-xl">Hur stark är oron just nu?</h2>
      <label htmlFor="quick-level" className="sr-only">
        Oro från 0 till 10
      </label>
      <input
        id="quick-level"
        type="range"
        min={0}
        max={10}
        value={level}
        onChange={(e) => setLevel(Number(e.target.value))}
        className="mt-4 w-full accent-deep"
      />
      <div className="flex justify-between text-sm text-mut">
        <span>0 ingen</span>
        <b className="text-lg text-ink">{level}</b>
        <span>10 värsta</span>
      </div>
      <label htmlFor="quick-topic" className="mt-3 block text-sm font-semibold">
        Vad handlar den om? <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id="quick-topic"
        className="field mt-1"
        value={topic}
        maxLength={200}
        onChange={(e) => setTopic(e.target.value)}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-pri" disabled={create.isPending}>
          Spara
        </button>
        {week >= 2 && (
          <button type="button" className="btn" disabled={create.isPending} onClick={() => save(true)}>
            Skjut upp till orostiden
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-mut" role="status">
        {saved}
      </p>
    </form>
  );
}

function Intro() {
  const update = useUpdateSettings();
  return (
    <section className="card">
      <h2 className="text-xl">Så fungerar Lugnare</h2>
      <ol className="mt-3 space-y-2">
        <li>
          <b>1. Lär dig.</b> Korta lektioner, som du också kan lyssna på.
        </li>
        <li>
          <b>2. Öva.</b> Övningarna är dina verktyg. Använd dem varje dag.
        </li>
        <li>
          <b>3. Följ upp.</b> Dagboken och en kort mätning i veckan visar hur det går.
        </li>
      </ol>
      <button type="button" className="btn mt-4" onClick={() => update.mutate({ intro_hidden: true })}>
        Jag förstår, dölj det här
      </button>
    </section>
  );
}

function LatestGad7({ latest }: { latest: NonNullable<HomeData["latest_gad7"]> }) {
  const change =
    latest.change === null
      ? null
      : latest.change < 0
        ? `${-latest.change} lägre än förra gången`
        : latest.change > 0
          ? `${latest.change} högre än förra gången`
          : "Samma som förra gången";
  return (
    <Link to="/matningar" className="card block text-ink no-underline">
      <span className="text-sm text-mut">Senaste mätningen</span>
      <p className="mt-1 font-semibold">{summaryFor(gad7, latest.band)}</p>
      <p className="mt-1 text-sm text-mut">
        {latest.total} av {gad7.max}
        {change ? `. ${change}.` : "."}
      </p>
    </Link>
  );
}

export function Home() {
  const home = useHome();
  const settings = useSettings();
  const [showMore, setShowMore] = useState(false);

  if (!home.data || !settings.data)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );
  const h = home.data;
  const oneThing = settings.data.one_thing_active && !showMore;
  const withoutProgram = themes.themes.filter((t) => h.themes.includes(t.key as never) && !t.program);
  const crisisFinding = h.findings.filter((f) => f.severity === "crisis");
  const careFindings = h.findings.filter((f) => f.severity !== "crisis");

  return (
    <>
      <Hero>
        {h.week && (
          <span className="inline-block rounded-full bg-bg px-2.5 py-0.5 text-sm font-semibold text-deep">
            Vecka {h.week.n} av 4
          </span>
        )}
        <h1 className="mt-3">{greeting(h.name)}</h1>
        {h.week && !oneThing && <p className="mt-2 max-w-[60ch] text-lg text-mut">{h.week.goal}</p>}
        <div className="max-w-xl">
          <NextStepCard step={h.next_step} />
        </div>
      </Hero>

      <div className="wrap mt-4">
        {/* SR-001: återkommande rad om stöd, även i läget Bara en sak idag. */}
        {crisisFinding.length > 0 && h.next_step.kind !== "crisis" && (
          <div className="mb-4 max-w-xl">
            <CareNotes findings={crisisFinding} />
          </div>
        )}

        {oneThing ? (
          <div className="flex max-w-xl flex-wrap items-center gap-3">
            <CrisisButton />
            <button type="button" className="btn" onClick={() => setShowMore(true)} aria-expanded={false}>
              Visa mer
            </button>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <div className="space-y-5">
              {!h.intro_hidden && <Intro />}
              {careFindings.length > 0 && <CareNotes findings={careFindings} />}
              {h.week && <WeekPlan week={h.week} />}
              {h.week && (
                <Link to="/program" className="btn">
                  Alla fyra veckorna
                </Link>
              )}
              {withoutProgram.length > 0 && (
                <section className="card">
                  <h2 className="text-xl">{withoutProgram.map((t) => t.title).join(", ")}</h2>
                  <p className="mt-2 text-mut">{themes.comingSoon}</p>
                  <Link to="/ovningar" className="btn mt-3">
                    Se övningar
                  </Link>
                </section>
              )}
            </div>
            <div className="space-y-5">
              <QuickRating week={h.week?.n ?? 1} />
              <section className="card">
                <h2 className="text-xl">Jobbigt just nu?</h2>
                <p className="mt-1 text-sm text-mut">Korta övningar som hjälper i stunden.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {exercises
                    .filter((e) => e.forNow)
                    .map((e) => (
                      <Link key={e.key} to={`/ovningar/${e.key}`} className="btn text-sm">
                        {e.title}
                      </Link>
                    ))}
                </div>
              </section>
              {h.latest_gad7 && <LatestGad7 latest={h.latest_gad7} />}
              {h.goal && (
                <section className="card">
                  <span className="text-sm text-mut">Ditt mål</span>
                  <p className="mt-1 font-semibold">{h.goal}</p>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
