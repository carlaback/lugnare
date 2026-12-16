/**
 * Orostid och sortering. Uppskjuten oro är dagboksrader med postponed = true.
 * På orostiden sorteras varje rad som praktisk (lös den) eller hypotetisk (släpp den).
 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Timer } from "@/components/Timer";
import {
  useCreateEntry,
  useJournal,
  useLogExercise,
  useSettings,
  useUpdateEntry,
  useUpdateSettings,
} from "@/lib/queries";

const dayFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "short", day: "numeric", month: "short" });

function Postpone() {
  const [topic, setTopic] = useState("");
  const create = useCreateEntry();
  function submit(e: FormEvent) {
    e.preventDefault();
    create.mutate(
      { intensity: 5, topic: topic.trim(), kind: null, action: "", postponed: true },
      { onSuccess: () => setTopic("") },
    );
  }
  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-2">
      <div className="min-w-[12rem] flex-1">
        <label htmlFor="postpone" className="block font-semibold">
          Skjut upp en ny oro
        </label>
        <input
          id="postpone"
          className="field mt-1"
          value={topic}
          maxLength={200}
          placeholder="Ett stödord räcker"
          onChange={(e) => setTopic(e.target.value)}
        />
      </div>
      <button type="submit" className="btn" disabled={!topic.trim() || create.isPending}>
        Skjut upp
      </button>
    </form>
  );
}

export function WorryTime() {
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const journal = useJournal();
  const update = useUpdateEntry();
  const log = useLogExercise();
  const postponed = (journal.data ?? []).filter((e) => e.postponed);

  return (
    <div>
      <label htmlFor="worry-time" className="block font-semibold">
        Din orostid varje dag
      </label>
      <input
        id="worry-time"
        type="time"
        className="field mt-1 max-w-[12rem]"
        value={settings.data?.worry_time ?? "18:00"}
        onChange={(e) => e.target.value && updateSettings.mutate({ worry_time: e.target.value })}
      />

      <h3 className="mt-6">Uppskjuten oro ({postponed.length})</h3>
      {postponed.length === 0 ? (
        <p className="mt-1 text-mut">
          Inget väntar. Skjut upp oro från <Link to="/dagbok">dagboken</Link> eller Hem när den kommer.
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {postponed.map((e) => (
            <li key={e.id} className="card flex flex-wrap items-center gap-3 p-3">
              <span className="min-w-0 flex-1">
                <b className="block break-words">{e.topic || "Oro"}</b>
                <span className="text-sm text-mut">
                  {dayFmt.format(new Date(e.created_at))} · styrka {e.intensity}
                </span>
              </span>
              <button
                type="button"
                className="btn text-sm"
                onClick={() => update.mutate({ id: e.id, kind: "practical", postponed: false })}
              >
                Praktisk: lös den
              </button>
              <button
                type="button"
                className="btn text-sm"
                onClick={() => update.mutate({ id: e.id, kind: "hypothetical", postponed: false })}
              >
                Hypotetisk: släpp den
              </button>
            </li>
          ))}
        </ul>
      )}

      <Postpone />

      <div className="card mt-6">
        <Timer
          storageKey="lugnare.timer.orostid"
          minutes={[20, 15, 30]}
          startLabel="Starta orostiden"
          onEnd={(seconds) => seconds > 30 && log.mutate({ key: "orostid", duration: seconds })}
        />
      </div>
      <p className="mt-3 text-sm text-mut">
        Sluta när tiden är slut, även om du inte är klar. Det är en del av träningen.
      </p>
    </div>
  );
}

function YesNo({ label, value, set }: { label: string; value: boolean | null; set: (v: boolean) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="font-semibold">{label}</legend>
      <div className="mt-1 flex gap-2">
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            className={`btn min-w-[5rem] ${value === v ? "btn-pri" : ""}`}
            aria-pressed={value === v}
            onClick={() => set(v)}
          >
            {v ? "Ja" : "Nej"}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SortWorry() {
  const [topic, setTopic] = useState("");
  const [now, setNow] = useState<boolean | null>(null);
  const [can, setCan] = useState<boolean | null>(null);
  const [level, setLevel] = useState(5);
  const [saved, setSaved] = useState(false);
  const create = useCreateEntry();
  const kind = now === null || can === null ? null : now && can ? "practical" : "hypothetical";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!kind) return;
    create.mutate(
      { intensity: level, topic: topic.trim(), kind, action: "", postponed: false },
      { onSuccess: () => setSaved(true) },
    );
  }

  return (
    <form onSubmit={submit}>
      <label htmlFor="sort-topic" className="block font-semibold">
        Vad oroar dig?
      </label>
      <input
        id="sort-topic"
        className="field mt-1"
        value={topic}
        maxLength={200}
        placeholder="Skriv oron i en mening"
        onChange={(e) => setTopic(e.target.value)}
      />
      <YesNo
        label="Finns problemet nu?"
        value={now}
        set={(v) => {
          setNow(v);
          setSaved(false);
        }}
      />
      <YesNo
        label="Kan du göra något åt det, helt eller delvis?"
        value={can}
        set={(v) => {
          setCan(v);
          setSaved(false);
        }}
      />
      {kind && (
        <div className="note note-ok mt-5" aria-live="polite">
          {kind === "practical" ? (
            <p>
              <b>Praktisk oro.</b> Det här går att påverka. Prova <Link to="/ovningar/problem">problemlösning</Link>.
            </p>
          ) : (
            <p>
              <b>Hypotetisk oro.</b> Mer tänkande löser den inte. Låt den vara, eller ta den till orostiden.
            </p>
          )}
        </div>
      )}
      {kind && (
        <>
          <label htmlFor="sort-level" className="mt-4 block font-semibold">
            Hur stark är oron? <b>{level}</b> av 10
          </label>
          <input
            id="sort-level"
            type="range"
            min={0}
            max={10}
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            className="mt-1 w-full accent-deep"
          />
          <button type="submit" className="btn btn-pri mt-4" disabled={create.isPending}>
            Spara i dagboken
          </button>
          <p className="mt-2 font-semibold text-deep" role="status">
            {saved ? "Sparat i dagboken." : ""}
          </p>
        </>
      )}
    </form>
  );
}
