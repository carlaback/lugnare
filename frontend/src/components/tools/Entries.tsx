/**
 * Övningar som sparar poster, krypterat på servern: problemlösning, osäkerhetsexperiment
 * och skriven oroexponering. Oroexponeringen är spärrad av SR-005 (varning och en GAD-7
 * de senaste 7 dagarna). Servern kontrollerar samma sak.
 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Timer } from "@/components/Timer";
import {
  useAcknowledgeExposure,
  useDeleteExerciseEntry,
  useExerciseEntries,
  useExposureCheck,
  useSaveExerciseEntry,
} from "@/lib/queries";
import type { ExerciseEntry } from "@/lib/schemas";

const dayFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "short", day: "numeric", month: "short" });
const str = (v: unknown) => (typeof v === "string" ? v : "");

function Field({
  id,
  label,
  value,
  onChange,
  long = false,
  max = 500,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  long?: boolean;
  max?: number;
  placeholder?: string;
}) {
  return (
    <div className="mt-4">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      {long ? (
        <textarea
          id={id}
          className="field mt-1 min-h-[120px]"
          maxLength={max}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          id={id}
          className="field mt-1"
          maxLength={max}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? (
    <span className="flex gap-2">
      <button type="button" className="btn btn-acc text-sm" onClick={onRemove}>
        Ta bort för gott
      </button>
      <button type="button" className="btn text-sm" onClick={() => setConfirm(false)}>
        Behåll
      </button>
    </span>
  ) : (
    <button type="button" className="btn text-sm" onClick={() => setConfirm(true)}>
      Ta bort
    </button>
  );
}

// --- Problemlösning -------------------------------------------------------------------

const PROBLEM_FIELDS = [
  ["problem", "1. Problemet, konkret", false],
  ["goal", "2. Ett realistiskt mål", false],
  ["solutions", "3. Minst fem möjliga lösningar, utan att värdera", true],
  ["chosen", "4. Lösningen jag väljer, tillräckligt bra", false],
  ["first_step", "5. Första steget, och när jag gör det", false],
] as const;

export function ProblemSolving() {
  const empty = { problem: "", goal: "", solutions: "", chosen: "", first_step: "" };
  const [values, setValues] = useState(empty);
  const [saved, setSaved] = useState(false);
  const save = useSaveExerciseEntry("problem");
  const entries = useExerciseEntries("problem");
  const remove = useDeleteExerciseEntry("problem");

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(
      { data: values },
      {
        onSuccess: () => {
          setValues(empty);
          setSaved(true);
        },
      },
    );
  }

  return (
    <div>
      <form onSubmit={submit}>
        {PROBLEM_FIELDS.map(([key, label, long]) => (
          <Field
            key={key}
            id={`problem-${key}`}
            label={label}
            long={long}
            max={long ? 4000 : 500}
            value={values[key]}
            onChange={(v) => {
              setValues({ ...values, [key]: v });
              setSaved(false);
            }}
          />
        ))}
        <button type="submit" className="btn btn-pri mt-5" disabled={!values.problem.trim() || save.isPending}>
          Spara
        </button>
        <p className="mt-2 font-semibold text-deep" role="status">
          {saved ? "Sparat. Gör det första steget." : ""}
        </p>
      </form>
      {(entries.data?.length ?? 0) > 0 && (
        <>
          <h3 className="mt-6">Tidigare</h3>
          <ul className="mt-2 space-y-2">
            {entries.data!.map((e) => (
              <li key={e.id} className="card">
                <b className="block break-words">{str(e.data.problem)}</b>
                <span className="text-sm text-mut">{dayFmt.format(new Date(e.created_at))}</span>
                {str(e.data.first_step) && <p className="mt-1 text-sm">Första steget: {str(e.data.first_step)}</p>}
                <div className="mt-2">
                  <RemoveButton onRemove={() => remove.mutate(e.id)} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// --- Osäkerhetsexperiment ------------------------------------------------------------

function Outcome({ entry }: { entry: ExerciseEntry }) {
  const [outcome, setOutcome] = useState("");
  const save = useSaveExerciseEntry("osakerhet");
  const id = `outcome-${entry.id}`;
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (outcome.trim()) save.mutate({ id: entry.id, data: { outcome: outcome.trim() } });
      }}
    >
      <div className="min-w-[12rem] flex-1">
        <label htmlFor={id} className="text-sm font-semibold">
          Vad hände faktiskt?
        </label>
        <input
          id={id}
          className="field mt-1"
          maxLength={500}
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
        />
      </div>
      <button type="submit" className="btn" disabled={save.isPending}>
        Spara utfallet
      </button>
    </form>
  );
}

export function UncertaintyExperiment() {
  const empty = { situation: "", dropped: "", prediction: "", confidence: 50 };
  const [values, setValues] = useState(empty);
  const save = useSaveExerciseEntry("osakerhet");
  const entries = useExerciseEntries("osakerhet");
  const remove = useDeleteExerciseEntry("osakerhet");

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ data: values }, { onSuccess: () => setValues(empty) });
  }

  return (
    <div>
      <form onSubmit={submit}>
        <Field
          id="unc-situation"
          label="Situation"
          placeholder="Till exempel: skicka ett mejl till en kund"
          value={values.situation}
          onChange={(v) => setValues({ ...values, situation: v })}
        />
        <Field
          id="unc-dropped"
          label="Det här släpper jag"
          placeholder="Till exempel: läsa igenom tre gånger"
          value={values.dropped}
          onChange={(v) => setValues({ ...values, dropped: v })}
        />
        <Field
          id="unc-prediction"
          label="Vad tror jag ska hända?"
          value={values.prediction}
          onChange={(v) => setValues({ ...values, prediction: v })}
        />
        <label htmlFor="unc-confidence" className="mt-4 block font-semibold">
          Hur säker är jag? <b>{values.confidence} %</b>
        </label>
        <input
          id="unc-confidence"
          type="range"
          min={0}
          max={100}
          step={10}
          value={values.confidence}
          onChange={(e) => setValues({ ...values, confidence: Number(e.target.value) })}
          className="mt-1 w-full accent-deep"
        />
        <button type="submit" className="btn btn-pri mt-5" disabled={!values.situation.trim() || save.isPending}>
          Spara experimentet
        </button>
      </form>
      <h3 className="mt-6">Dina experiment</h3>
      {(entries.data?.length ?? 0) === 0 && <p className="mt-1 text-mut">Inga än.</p>}
      <ul className="mt-2 space-y-2">
        {entries.data?.map((e) => (
          <li key={e.id} className="card">
            <b className="block break-words">{str(e.data.situation)}</b>
            <span className="text-sm text-mut">
              {dayFmt.format(new Date(e.created_at))}
              {str(e.data.dropped) ? ` · utan: ${str(e.data.dropped)}` : ""}
            </span>
            {str(e.data.prediction) && (
              <p className="mt-1 text-sm">
                Trodde: {str(e.data.prediction)} ({String(e.data.confidence)} %)
              </p>
            )}
            {str(e.data.outcome) ? <p className="mt-1 text-sm">Hände: {str(e.data.outcome)}</p> : <Outcome entry={e} />}
            <div className="mt-2">
              <RemoveButton onRemove={() => remove.mutate(e.id)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// --- Skriven oroexponering (SR-005) --------------------------------------------------

function Slider({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <>
      <label htmlFor={id} className="mt-4 block font-semibold">
        {label} <b>{value}</b> av 10
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={10}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-deep"
      />
    </>
  );
}

export function Exposure({ warning }: { warning: string | null }) {
  const check = useExposureCheck();
  const ack = useAcknowledgeExposure();
  const entries = useExerciseEntries("exponering");
  const save = useSaveExerciseEntry("exponering");
  const [scenario, setScenario] = useState("");
  const [before, setBefore] = useState(5);
  const [after, setAfter] = useState(5);
  const [current, setCurrent] = useState<{ id: string; minutes: number } | null>(null);
  const [phase, setPhase] = useState<"write" | "reading" | "after" | "saved">("write");

  if (!check.data) return <p className="text-mut">Laddar …</p>;
  const c = check.data;

  if (c.needs_warning_ack)
    return (
      <div>
        <p className="note">{warning}</p>
        <p className="mt-3">Övningen kan väcka mycket obehag. Det är meningen, och det går över.</p>
        <button type="button" className="btn btn-pri mt-4" onClick={() => ack.mutate()} disabled={ack.isPending}>
          Jag har läst varningen
        </button>
      </div>
    );
  if (c.needs_recent_gad7)
    return (
      <div>
        <p>
          Innan du gör den här övningen behöver du ha svarat på veckans frågor om hur du mått, de senaste 7 dagarna.
        </p>
        <Link to="/matningar" className="btn btn-pri mt-4">
          Till mätningarna
        </Link>
      </div>
    );

  return (
    <div>
      {phase === "write" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              { data: { scenario: scenario.trim(), before } },
              {
                onSuccess: (entry) => {
                  setCurrent({ id: entry.id, minutes: 0 });
                  setPhase("reading");
                },
              },
            );
          }}
        >
          <Field
            id="expo-scenario"
            label="Ditt värsta scenario, i jag-form och nutid"
            long
            max={4000}
            placeholder="Jag sitter i köket när telefonen ringer …"
            value={scenario}
            onChange={setScenario}
          />
          <Slider id="expo-before" label="Obehag före:" value={before} onChange={setBefore} />
          <button type="submit" className="btn btn-pri mt-5" disabled={!scenario.trim() || save.isPending}>
            Spara och börja läsa
          </button>
          {save.error && (
            <p className="note mt-3" role="alert">
              Det gick inte att spara.
            </p>
          )}
        </form>
      )}
      {phase === "reading" && current && (
        <div>
          <p className="card whitespace-pre-wrap">{scenario}</p>
          <p className="mt-3 text-mut">
            Läs långsamt och stanna i känslan. Försök inte lugna dig. Läs om när du kommit till slutet.
          </p>
          <div className="card mt-4">
            <Timer
              storageKey="lugnare.timer.exponering"
              minutes={[20, 30]}
              startLabel="Starta timern"
              onEnd={(seconds) => {
                setCurrent({ ...current, minutes: Math.round(seconds / 60) });
                setPhase("after");
              }}
            />
          </div>
        </div>
      )}
      {phase === "after" && current && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              { id: current.id, data: { after, minutes: current.minutes } },
              { onSuccess: () => setPhase("saved") },
            );
          }}
        >
          <Slider id="expo-after" label="Obehag efter:" value={after} onChange={setAfter} />
          <button type="submit" className="btn btn-pri mt-5" disabled={save.isPending}>
            Spara
          </button>
        </form>
      )}
      {phase === "saved" && (
        <div role="status">
          <p className="font-semibold text-deep">Sparat. Bra jobbat, det här är en av de svåraste övningarna.</p>
          <button
            type="button"
            className="btn mt-3"
            onClick={() => {
              setScenario("");
              setCurrent(null);
              setPhase("write");
            }}
          >
            Gör en ny
          </button>
        </div>
      )}
      {(entries.data?.length ?? 0) > 0 && (
        <>
          <h3 className="mt-6">Tidigare</h3>
          <ul className="mt-2 space-y-1">
            {entries.data!.map((e) => (
              <li key={e.id} className="flex justify-between border-b border-line py-2 text-sm">
                <span>{dayFmt.format(new Date(e.created_at))}</span>
                <span>
                  Obehag {String(e.data.before)} →{" "}
                  {e.data.after === null || e.data.after === undefined ? "–" : String(e.data.after)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
