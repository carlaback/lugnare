/**
 * Mätningar. GAD-7 är öppen en gång var sjunde dag och låst däremellan. Låsskärmen
 * förklarar varför, visar nästa datum, länkar till dagboken och har "Mår du mycket sämre?".
 * Svaren visas som "så har du mått", aldrig som en etikett (D-024).
 */
import { useState } from "react";
import { Link } from "react-router";
import { CareNotes } from "@/components/CareNotes";
import { Gad7Chart } from "@/components/Gad7Chart";
import { QuestionStep } from "@/components/QuestionFlow";
import { emptyAnswers, firstOpenStep, stepCount, type Answers } from "@/lib/answers";
import { ApiError } from "@/lib/api";
import { gad7, phq9, summaryFor, type Instrument } from "@/lib/content";
import { useCrisis } from "@/lib/crisis-context";
import { useDraft } from "@/lib/draft";
import { useAssessments, useSaveAssessment } from "@/lib/queries";
import type { SavedAssessment } from "@/lib/schemas";

const dateFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long" });

function Form({ instrument, onSaved }: { instrument: Instrument; onSaved: (r: SavedAssessment) => void }) {
  const key = instrument.key;
  const { draft, loaded, save, clear } = useDraft<Answers>(key);
  const [value, setValue] = useState<Answers | null>(null);
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const submit = useSaveAssessment();
  const crisis = useCrisis();

  if (!loaded) return null;
  const current = value ?? draft ?? emptyAnswers(instrument);

  if (!started)
    return (
      <div>
        <h2>{instrument.title}</h2>
        <p className="mt-2">
          {instrument.items.length} frågor, en i taget.{" "}
          {draft ? "Du har redan börjat, så du fortsätter där du var." : ""}
        </p>
        <button
          type="button"
          className="btn btn-pri mt-4"
          onClick={() => {
            setValue(current);
            setStep(Math.min(firstOpenStep(instrument, current), stepCount(instrument) - 1));
            setStarted(true);
          }}
        >
          {draft ? "Fortsätt" : "Börja"}
        </button>
      </div>
    );

  function answer(next: Answers) {
    setValue(next);
    save(next);
    if (step < stepCount(instrument) - 1) {
      setStep(step + 1);
      return;
    }
    submit.mutate(
      {
        instrument: key,
        answers: next.answers.map((a) => a ?? 0),
        function: key === "gad7" ? next.function : undefined,
      },
      {
        onSuccess: (r) => {
          clear();
          if (r.findings.some((f) => f.severity === "crisis")) crisis.open();
          onSaved(r);
        },
      },
    );
  }

  return (
    <div>
      <QuestionStep
        instrument={instrument}
        step={step}
        value={current}
        onAnswer={answer}
        onBack={() => (step === 0 ? setStarted(false) : setStep(step - 1))}
      />
      {submit.error && (
        <p className="note mt-3" role="alert">
          {submit.error instanceof ApiError ? submit.error.message : "Det gick inte att spara."}
        </p>
      )}
      <p className="mt-6 text-xs text-mut">{instrument.source}</p>
    </div>
  );
}

function Locked({ nextOn }: { nextOn: string }) {
  const { open } = useCrisis();
  return (
    <div>
      <h2>Nästa mätning: {dateFmt.format(new Date(nextOn))}</h2>
      <p className="mt-3">
        Frågorna gäller de senaste två veckorna, så en gång i veckan räcker. Att mäta oftare kan bli ett sätt att söka
        lugn, ungefär som att fråga någon om allt är okej.
      </p>
      <p className="mt-2 text-mut">För hur du mår just idag finns dagboken.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link to="/dagbok" className="btn btn-pri">
          Till dagboken
        </Link>
        <button type="button" className="btn" onClick={open}>
          Mår du mycket sämre?
        </button>
      </div>
    </div>
  );
}

export function Measurements() {
  const data = useAssessments();
  const [saved, setSaved] = useState<{ instrument: Instrument; result: SavedAssessment } | null>(null);
  if (!data.data)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );
  const d = data.data;
  const latest = d.gad7.at(-1);

  return (
    <div className="wrap py-8">
      <h1>Mätningar</h1>
      <p className="mt-2 max-w-[62ch] text-mut">Så har du mått över tid. Det är ingen bedömning av dig.</p>
      <div className="mt-4 max-w-2xl">
        <CareNotes findings={d.findings} />
      </div>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <section className="card">
          {saved ? (
            <div role="status">
              <h2>Tack, det är sparat</h2>
              <p className="mt-2 text-lg">{summaryFor(saved.instrument, saved.result.band)}</p>
              <button type="button" className="btn mt-4" onClick={() => setSaved(null)}>
                Visa mätningarna
              </button>
            </div>
          ) : d.gad7_open ? (
            <Form instrument={gad7} onSaved={(result) => setSaved({ instrument: gad7, result })} />
          ) : d.phq9_due ? (
            <Form instrument={phq9} onSaved={(result) => setSaved({ instrument: phq9, result })} />
          ) : (
            d.gad7_next_on && <Locked nextOn={d.gad7_next_on} />
          )}
        </section>
        <section className="card" aria-labelledby="history-title">
          <h2 id="history-title">Över tid</h2>
          {latest ? (
            <>
              <p className="mt-2 font-semibold">{summaryFor(gad7, latest.band)}</p>
              <div className="mt-3">
                <Gad7Chart points={d.gad7} />
              </div>
            </>
          ) : (
            <p className="mt-2 text-mut">Inga mätningar än.</p>
          )}
          {d.phq9.length > 0 && <p className="mt-3 text-sm text-mut">Frågorna om humöret görs igen efter vecka 4.</p>}
        </section>
      </div>
      {gad7.readMore && (
        <details className="card mt-6 max-w-2xl">
          <summary className="cursor-pointer font-bold">Läs mer: {gad7.readMore.title}</summary>
          <p className="mt-3">{gad7.readMore.text}</p>
        </details>
      )}
    </div>
  );
}
