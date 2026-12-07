/**
 * Välkomstflödet. En fråga eller ett beslut per skärm (låg ork):
 * 1. vad appen är och inte är, 2. namn, 3. teman, 4. GAD-7 en fråga i taget,
 * sedan PHQ-9 (frivilligt), 5. sammanfattning utan etiketter och ett valfritt mål,
 * 6. andning i tre minuter (/ovningar/andning?forsta=1).
 *
 * Svaren sparas som utkast på servern, så att flödet fortsätter där det avbröts.
 * MDR: inga etiketter, ingen diagnos och inget tema väljs åt användaren (D-024, D-025).
 */
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { CareNotes } from "@/components/CareNotes";
import { QuestionStep } from "@/components/QuestionFlow";
import { emptyAnswers, firstOpenStep, stepCount, type Answers } from "@/lib/answers";
import { ReadAloud } from "@/components/ReadAloud";
import { ApiError } from "@/lib/api";
import { gad7, phq9, summaryFor, themes } from "@/lib/content";
import { useCrisis } from "@/lib/crisis-context";
import { useDraft } from "@/lib/draft";
import { useAssessments, useCompleteOnboarding, useProfile, useSaveAssessment, useUpdateProfile } from "@/lib/queries";
import type { Assessments, Profile, ThemeKey } from "@/lib/schemas";

type Stage = "intro" | "name" | "themes" | "gad7" | "phq-intro" | "phq9" | "summary";
type Draft = { stage?: Stage; gad7?: Answers; phq9?: Answers; phqSkipped?: boolean };

const INTRO = [
  "Ett verktyg för självhjälp när oro och ångest tar plats. Det bygger på KBT och forskning.",
  "Det är inte vård och inte till för akuta lägen. Behöver du hjälp nu finns knappen Akut hjälp överst på varje sida.",
  "Det du skriver krypteras och delas inte med någon.",
];

type Start = { stage: Stage; step: number; gad: Answers; phq: Answers; phqSkipped: boolean };

/** Var flödet ska börja, utifrån profil, mätningar och utkast. */
function startFrom(profile: Profile, assessments: Assessments, draft: Draft | null | undefined): Start {
  const d = draft ?? {};
  const gad = d.gad7 ?? emptyAnswers(gad7);
  const phq = d.phq9 ?? emptyAnswers(phq9);
  const base = { gad, phq, phqSkipped: Boolean(d.phqSkipped), step: 0 };
  if (profile.themes.length === 0) {
    return { ...base, stage: d.stage === "name" || d.stage === "themes" ? d.stage : "intro" };
  }
  if (assessments.gad7.length === 0) {
    return { ...base, stage: "gad7", step: Math.min(firstOpenStep(gad7, gad), stepCount(gad7) - 1) };
  }
  if (assessments.phq9.length === 0 && !d.phqSkipped) {
    const started = phq.answers.some((a) => a !== null);
    return {
      ...base,
      stage: started ? "phq9" : "phq-intro",
      step: Math.min(firstOpenStep(phq9, phq), stepCount(phq9) - 1),
    };
  }
  return { ...base, stage: "summary" };
}

export function Onboarding() {
  const profile = useProfile();
  const assessments = useAssessments();
  const { draft, loaded } = useDraft<Draft>("onboarding");
  // När flödet avslutas blir profilen klar innan vi hunnit gå till andningen. Då ska
  // sidan inte skicka användaren till Hem.
  const [finishing, setFinishing] = useState(false);

  if (profile.data?.onboarded && !finishing) return <Navigate to="/hem" replace />;
  if (!profile.data || !assessments.data || !loaded)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );
  return (
    <Flow
      start={startFrom(profile.data, assessments.data, draft)}
      profile={profile.data}
      onFinishing={() => setFinishing(true)}
    />
  );
}

function Flow({ start, profile, onFinishing }: { start: Start; profile: Profile; onFinishing: () => void }) {
  const { save, clear } = useDraft<Draft>("onboarding");
  const [stage, setStage] = useState<Stage>(start.stage);
  const [step, setStep] = useState(start.step);
  const [gad, setGad] = useState<Answers>(start.gad);
  const [phq, setPhq] = useState<Answers>(start.phq);
  const [phqSkipped, setPhqSkipped] = useState(start.phqSkipped);

  function go(next: Stage, extra: Partial<Draft> = {}) {
    setStage(next);
    setStep(0);
    save({ stage: next, gad7: gad, phq9: phq, phqSkipped, ...extra });
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="wrap max-w-xl py-8">
      {stage === "intro" && <Intro onNext={() => go("name")} />}
      {stage === "name" && (
        <NameStep initial={profile.name ?? ""} onBack={() => go("intro")} onNext={() => go("themes")} />
      )}
      {stage === "themes" && (
        <ThemesStep initial={profile.themes} onBack={() => go("name")} onNext={() => go("gad7")} />
      )}
      {stage === "gad7" && (
        <InstrumentStage
          which="gad7"
          step={step}
          value={gad}
          onChange={(v, nextStep) => {
            setGad(v);
            setStep(nextStep);
            save({ stage: "gad7", gad7: v, phq9: phq, phqSkipped });
          }}
          onBackFirst={() => go("themes")}
          onDone={() => go("phq-intro", { gad7: emptyAnswers(gad7) })}
        />
      )}
      {stage === "phq-intro" && (
        <PhqIntro
          onAnswer={() => go("phq9")}
          onSkip={() => {
            setPhqSkipped(true);
            go("summary", { phqSkipped: true });
          }}
        />
      )}
      {stage === "phq9" && (
        <InstrumentStage
          which="phq9"
          step={step}
          value={phq}
          onChange={(v, nextStep) => {
            setPhq(v);
            setStep(nextStep);
            save({ stage: "phq9", gad7: gad, phq9: v, phqSkipped });
          }}
          onBackFirst={() => go("phq-intro")}
          onDone={() => go("summary", { phq9: emptyAnswers(phq9) })}
        />
      )}
      {stage === "summary" && <Summary onFinishing={onFinishing} onDone={clear} />}
    </div>
  );
}

function Intro({ onNext }: { onNext: () => void }) {
  return (
    <section>
      <h1>Välkommen till Lugnare</h1>
      <ul className="mt-6 space-y-3">
        {INTRO.map((t) => (
          <li key={t} className="card flex gap-3">
            <span aria-hidden="true" className="mt-1 h-3 w-3 shrink-0 rounded-full bg-leaf" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-pri" onClick={onNext}>
          Börja
        </button>
        <ReadAloud text={["Välkommen till Lugnare.", ...INTRO].join(" ")} />
      </div>
    </section>
  );
}

function NameStep({ initial, onBack, onNext }: { initial: string; onBack: () => void; onNext: () => void }) {
  const [name, setName] = useState(initial);
  const update = useUpdateProfile();
  function submit(e: FormEvent) {
    e.preventDefault();
    update.mutate({ name: name.trim() || null }, { onSuccess: onNext });
  }
  return (
    <form onSubmit={submit}>
      <h1>Vad vill du att vi kallar dig?</h1>
      <p className="mt-2 text-mut">Frivilligt. Namnet används bara när vi hälsar på dig.</p>
      <label htmlFor="name" className="mt-6 block font-semibold">
        Namn eller smeknamn
      </label>
      <input
        id="name"
        className="field mt-2"
        value={name}
        maxLength={40}
        autoComplete="given-name"
        onChange={(e) => setName(e.target.value)}
      />
      {update.error && (
        <p className="note mt-3" role="alert">
          Det gick inte att spara. Försök igen.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" className="btn btn-pri" disabled={update.isPending}>
          {name.trim() ? "Spara och fortsätt" : "Fortsätt utan namn"}
        </button>
        <button type="button" className="btn border-transparent text-mut" onClick={onBack}>
          ← Tillbaka
        </button>
      </div>
    </form>
  );
}

export function ThemePicker({ value, onChange }: { value: ThemeKey[]; onChange: (v: ThemeKey[]) => void }) {
  return (
    <fieldset className="grid gap-2.5">
      <legend className="sr-only">{themes.question}</legend>
      {themes.themes.map((t) => {
        const key = t.key as ThemeKey;
        const checked = value.includes(key);
        return (
          <label
            key={t.key}
            className={`card flex min-h-[56px] cursor-pointer items-start gap-3 p-4 ${checked ? "border-deep" : ""}`}
          >
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-deep"
              checked={checked}
              onChange={(e) => onChange(e.target.checked ? [...value, key] : value.filter((k) => k !== key))}
            />
            <span>
              <b className="block">{t.title}</b>
              <span className="text-sm text-mut">{t.description}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function ThemesStep({ initial, onBack, onNext }: { initial: ThemeKey[]; onBack: () => void; onNext: () => void }) {
  const [value, setValue] = useState<ThemeKey[]>(initial);
  const update = useUpdateProfile();
  return (
    <section>
      <h1>{themes.question}</h1>
      <p className="mt-2 text-mut">{themes.hint}</p>
      <div className="mt-6">
        <ThemePicker value={value} onChange={setValue} />
      </div>
      {update.error && (
        <p className="note mt-3" role="alert">
          Det gick inte att spara. Försök igen.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-pri"
          disabled={value.length === 0 || update.isPending}
          onClick={() => update.mutate({ themes: value }, { onSuccess: onNext })}
        >
          Spara och fortsätt
        </button>
        <button type="button" className="btn border-transparent text-mut" onClick={onBack}>
          ← Tillbaka
        </button>
      </div>
      {value.length === 0 && <p className="mt-2 text-sm text-mut">Välj minst ett för att fortsätta.</p>}
    </section>
  );
}

function InstrumentStage({
  which,
  step,
  value,
  onChange,
  onBackFirst,
  onDone,
}: {
  which: "gad7" | "phq9";
  step: number;
  value: Answers;
  onChange: (v: Answers, nextStep: number) => void;
  onBackFirst: () => void;
  onDone: () => void;
}) {
  const instrument = which === "gad7" ? gad7 : phq9;
  const saveAssessment = useSaveAssessment();
  const crisis = useCrisis();

  function answer(next: Answers) {
    const last = stepCount(instrument) - 1;
    if (step < last) {
      onChange(next, step + 1);
      return;
    }
    onChange(next, step);
    saveAssessment.mutate(
      {
        instrument: which,
        answers: next.answers.map((a) => a ?? 0),
        function: which === "gad7" ? next.function : undefined,
      },
      {
        onSuccess: (res) => {
          // SR-001: krisvyn öppnas direkt. Flödet fortsätter bakom den.
          if (res.findings.some((f) => f.severity === "crisis")) crisis.open();
          onDone();
        },
      },
    );
  }

  return (
    <>
      <h1 className="sr-only">{instrument.title}</h1>
      <p className="mb-4 font-bold text-deep">{instrument.title}</p>
      <QuestionStep
        instrument={instrument}
        step={step}
        value={value}
        onAnswer={answer}
        onBack={() => (step === 0 ? onBackFirst() : onChange(value, step - 1))}
      />
      {saveAssessment.isPending && (
        <p className="mt-3 text-mut" role="status">
          Sparar …
        </p>
      )}
      {saveAssessment.error && (
        <p className="note mt-3" role="alert">
          {saveAssessment.error instanceof ApiError ? saveAssessment.error.message : "Det gick inte att spara."}
        </p>
      )}
      <p className="mt-6 text-xs text-mut">{instrument.source}</p>
    </>
  );
}

function PhqIntro({ onAnswer, onSkip }: { onAnswer: () => void; onSkip: () => void }) {
  return (
    <section>
      <h1>{phq9.title}</h1>
      <p className="mt-3">Oro och nedstämdhet hänger ofta ihop. Nio frågor till, en i taget.</p>
      <p className="mt-2 text-mut">{phq9.optionalNote}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-pri" onClick={onAnswer}>
          Svara på frågorna
        </button>
        <button type="button" className="btn" onClick={onSkip}>
          Hoppa över
        </button>
      </div>
    </section>
  );
}

function Summary({ onFinishing, onDone }: { onFinishing: () => void; onDone: () => void }) {
  const assessments = useAssessments();
  const profile = useProfile();
  const [goal, setGoal] = useState("");
  const update = useUpdateProfile();
  const complete = useCompleteOnboarding();
  const navigate = useNavigate();
  const data = assessments.data;
  if (!data) return null;
  const g = data.gad7.at(-1);
  // Gäller SR-001 visas inte meningen om humöret, eftersom den kan låta lugnande bredvid krisraden.
  const crisis = data.findings.some((f) => f.severity === "crisis");
  const p = crisis ? undefined : data.phq9.at(-1);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (goal.trim()) await update.mutateAsync({ goal: goal.trim() });
    onFinishing();
    await complete.mutateAsync();
    onDone();
    navigate("/ovningar/andning?forsta=1", { replace: true });
  }

  const error = update.error ?? complete.error;
  return (
    <form onSubmit={submit}>
      <h1>Så har du mått</h1>
      <p className="mt-2 text-mut">Det här är ingen bedömning av dig, bara en bild av de senaste två veckorna.</p>
      {g && (
        <div className="card mt-6">
          <p className="text-lg font-semibold">{summaryFor(gad7, g.band)}</p>
          <p className="mt-1 text-sm text-mut">
            {g.total} av {gad7.max} på frågorna om oro. Du ser hur det ändras över tid under Mätningar.
          </p>
        </div>
      )}
      {p && (
        <div className="card mt-3">
          <p className="text-lg font-semibold">{summaryFor(phq9, p.band)}</p>
        </div>
      )}
      <div className="mt-4">
        <CareNotes findings={data.findings} />
      </div>
      <label htmlFor="goal" className="mt-8 block font-semibold">
        Vad vill du ska bli annorlunda om fyra veckor? <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id="goal"
        className="field mt-2"
        value={goal}
        maxLength={200}
        placeholder="Till exempel: somna utan att gå igenom morgondagen"
        onChange={(e) => setGoal(e.target.value)}
      />
      {error && (
        <p className="note mt-3" role="alert">
          Det gick inte att spara. Försök igen.
        </p>
      )}
      <button type="submit" className="btn btn-pri mt-6" disabled={update.isPending || complete.isPending}>
        {profile.data?.themes.includes("worry") ? "Spara och börja vecka 1" : "Spara och fortsätt"}
      </button>
    </form>
  );
}
