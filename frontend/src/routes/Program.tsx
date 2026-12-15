/**
 * Programmet: alla fyra veckorna. En vecka öppnas när föregående veckas lektioner är
 * lästa och det har gått 7 dagar sedan förra veckan öppnades (core/program.py).
 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { usePlan, useProgram, useSavePlan, useSetTask } from "@/lib/queries";
import type { Plan, PlanItem, Program as ProgramData } from "@/lib/schemas";

const TYPE_LABEL: Record<PlanItem["type"], string> = {
  read: "Läs",
  practice: "Öva",
  log: "Logga",
  measure: "Mät",
  write: "Skriv",
};
const dateFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long" });

type Week = ProgramData["weeks"][number];

function weekStatus(week: Week, previous: Week | undefined, current: number): string {
  if (week.done) return "Klar";
  if (week.open) return week.n === current ? "Pågår nu" : "Öppen";
  const date = `Öppnas tidigast ${dateFmt.format(new Date(week.unlock_on))}`;
  return previous && !previous.done ? `${date}, när vecka ${previous.n} är läst` : date;
}

function WeekCard({ week, previous, current }: { week: Week; previous: Week | undefined; current: number }) {
  const setTask = useSetTask();
  return (
    <section className={`card ${week.n === current ? "border-deep" : ""}`} aria-labelledby={`week-${week.n}`}>
      <p className="text-sm font-semibold text-mut">{weekStatus(week, previous, current)}</p>
      <h2 id={`week-${week.n}`} className="mt-1">
        Vecka {week.n}: {week.title}
      </h2>
      <p className="mt-1 text-mut">{week.goal}</p>
      {week.open && (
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
                {item.minutes && <span className="text-sm text-mut">· {item.minutes} min</span>}
                {item.kind === "lesson" && <span className="sr-only">{item.done ? ", läst" : ", inte läst"}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Program() {
  const program = useProgram();
  if (!program.data)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );
  const p = program.data;
  if (!p.has_program)
    return (
      <div className="wrap py-8">
        <h1>Programmet</h1>
        <p className="mt-2 max-w-[60ch] text-mut">
          Programmet på fyra veckor gäller oro som inte släpper. Du kan lägga till det under Profil.
        </p>
        <Link to="/profil" className="btn mt-4">
          Till Profil
        </Link>
      </div>
    );
  return (
    <div className="wrap max-w-3xl py-8">
      <h1>{p.title}</h1>
      <p className="mt-2 text-mut">
        Fyra veckor, två korta lektioner i veckan. En ny vecka öppnas när du har läst förra veckans lektioner och det
        har gått en vecka.
      </p>
      <div className="mt-6 space-y-4">
        {p.weeks.map((w, i) => (
          <WeekCard key={w.n} week={w} previous={p.weeks[i - 1]} current={p.week ?? 1} />
        ))}
      </div>
      <Link to="/program/plan" className="card mt-6 block text-ink no-underline">
        <b className="block text-lg">Din plan framåt</b>
        <span className="text-sm text-mut">
          Dina tidiga tecken, dina verktyg och vad du gör när oron kommer tillbaka.
        </span>
      </Link>
    </div>
  );
}

const FIELDS: { key: keyof Pick<Plan, "signs" | "tools" | "actions">; label: string; hint: string }[] = [
  {
    key: "signs",
    label: "Mina tidiga tecken",
    hint: "Vad märker du först när oron tar mer plats? Till exempel att du sover sämre eller dubbelkollar mer.",
  },
  {
    key: "tools",
    label: "Verktyg som hjälper mig",
    hint: "Vilka övningar hjälpte mest? Orostiden, sorteringen, experimenten eller något annat?",
  },
  {
    key: "actions",
    label: "Det här gör jag när tecknen kommer",
    hint: "Ett eller två konkreta steg. Till exempel att börja med orostiden igen.",
  },
];

function PlanForm({ initial }: { initial: Plan }) {
  const [values, setValues] = useState({ signs: initial.signs, tools: initial.tools, actions: initial.actions });
  const [saved, setSaved] = useState(false);
  const save = useSavePlan();
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(values, { onSuccess: () => setSaved(true) });
  }
  return (
    <form onSubmit={submit} className="mt-6 space-y-5">
      {FIELDS.map((f) => (
        <div key={f.key}>
          <label htmlFor={`plan-${f.key}`} className="block font-semibold">
            {f.label}
          </label>
          <p id={`plan-${f.key}-hint`} className="text-sm text-mut">
            {f.hint}
          </p>
          <textarea
            id={`plan-${f.key}`}
            aria-describedby={`plan-${f.key}-hint`}
            className="field mt-1 min-h-[110px]"
            maxLength={2000}
            value={values[f.key]}
            onChange={(e) => {
              setValues({ ...values, [f.key]: e.target.value });
              setSaved(false);
            }}
          />
        </div>
      ))}
      {save.error && (
        <p className="note" role="alert">
          Det gick inte att spara. Försök igen.
        </p>
      )}
      <button type="submit" className="btn btn-pri" disabled={save.isPending}>
        Spara planen
      </button>
      <p className="font-semibold text-deep" role="status">
        {saved ? "Planen är sparad. Du kan ändra den när du vill." : ""}
      </p>
    </form>
  );
}

export function RelapsePlan() {
  const plan = usePlan();
  return (
    <div className="wrap max-w-2xl py-8">
      <Link to="/program" className="text-sm">
        ← Programmet
      </Link>
      <h1 className="mt-2">Din plan framåt</h1>
      <p className="mt-2 text-mut">
        Oro kommer tillbaka ibland. Det betyder inte att du har misslyckats. Med en plan vet du vad du ska göra.
      </p>
      {plan.data ? (
        <PlanForm initial={plan.data} />
      ) : (
        <p className="mt-6 text-mut" role="status">
          Laddar …
        </p>
      )}
    </div>
  );
}
