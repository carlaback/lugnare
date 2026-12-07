/**
 * Dagboken. Formuläret ligger överst, så att dagens rad tar två tryck från Hem.
 * Ett påbörjat formulär sparas som krypterat utkast på servern (D-030).
 */
import { useState, type FormEvent } from "react";
import { useDraft } from "@/lib/draft";
import {
  useCreateEntry,
  useDeleteEntry,
  useJournal,
  useJournalSummary,
  useProgram,
  useUpdateEntry,
  type EntryInput,
} from "@/lib/queries";
import type { Entry, JournalSummary } from "@/lib/schemas";

const KIND_LABEL = { practical: "Praktisk", hypothetical: "Hypotetisk" } as const;
const dayFmt = new Intl.DateTimeFormat("sv-SE", { weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" });

type Form = { intensity: number; topic: string; kind: Entry["kind"]; action: string };
const EMPTY: Form = { intensity: 5, topic: "", kind: null, action: "" };

function EntryForm({
  id,
  initial,
  showKind,
  submitLabel,
  onSubmit,
  onCancel,
  onChange,
  pending,
  allowPostpone,
}: {
  id: string;
  initial: Form;
  showKind: boolean;
  submitLabel: string;
  onSubmit: (f: Form, postponed: boolean) => void;
  onCancel?: () => void;
  onChange?: (f: Form) => void;
  pending: boolean;
  allowPostpone: boolean;
}) {
  // Formuläret nollställs med key från föräldern, inte genom att initial ändras.
  const [f, setF] = useState<Form>(initial);
  function update(next: Partial<Form>) {
    const v = { ...f, ...next };
    setF(v);
    onChange?.(v);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit(f, false);
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor={`${id}-level`} className="block font-semibold">
        Hur stark är oron? <b className="text-lg">{f.intensity}</b> av 10
      </label>
      <input
        id={`${id}-level`}
        type="range"
        min={0}
        max={10}
        value={f.intensity}
        onChange={(e) => update({ intensity: Number(e.target.value) })}
        className="mt-2 w-full accent-deep"
      />
      <label htmlFor={`${id}-topic`} className="mt-4 block font-semibold">
        Vad handlar den om? <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id={`${id}-topic`}
        className="field mt-1"
        value={f.topic}
        maxLength={200}
        onChange={(e) => update({ topic: e.target.value })}
      />
      {showKind && (
        <fieldset className="mt-4">
          <legend className="font-semibold">Vilken sort?</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2">
            {(["practical", "hypothetical"] as const).map((k) => (
              <label key={k} className="card flex min-h-[44px] items-center gap-3 p-3">
                <input
                  type="radio"
                  name={`${id}-kind`}
                  className="h-5 w-5 accent-deep"
                  checked={f.kind === k}
                  onChange={() => update({ kind: k })}
                />
                <span>{k === "practical" ? "Praktisk: går att påverka nu" : "Hypotetisk: ”tänk om”"}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label htmlFor={`${id}-action`} className="mt-4 block font-semibold">
        Vad gjorde du? <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id={`${id}-action`}
        className="field mt-1"
        value={f.action}
        maxLength={300}
        placeholder="Ältade, frågade någon, gick en promenad …"
        onChange={(e) => update({ action: e.target.value })}
      />
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="submit" className="btn btn-pri" disabled={pending}>
          {submitLabel}
        </button>
        {allowPostpone && (
          <button type="button" className="btn" disabled={pending} onClick={() => onSubmit(f, true)}>
            Spara och skjut upp
          </button>
        )}
        {onCancel && (
          <button type="button" className="btn border-transparent text-mut" onClick={onCancel}>
            Avbryt
          </button>
        )}
      </div>
    </form>
  );
}

function Overview({ summary }: { summary: JournalSummary }) {
  const sorted = summary.practical + summary.hypothetical;
  return (
    <section className="card" aria-labelledby="overview-title">
      <h2 id="overview-title">De senaste två veckorna</h2>
      <p className="mt-1 text-sm text-mut">Hur stark oron var i snitt per dag.</p>
      <ul className="mt-3 space-y-1">
        {summary.days.map((d) => (
          <li key={d.date} className="grid grid-cols-[92px_1fr_32px] items-center gap-2 text-sm">
            <span>{dayFmt.format(new Date(d.date))}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-sky" aria-hidden="true">
              {d.mean !== null && <span className="block h-full bg-deep" style={{ width: `${d.mean * 10}%` }} />}
            </span>
            <span className="text-right">{d.mean ?? ""}</span>
          </li>
        ))}
      </ul>
      {sorted > 0 && (
        <p className="mt-4">
          {summary.hypothetical} av {sorted} sorterade rader är hypotetisk oro.{" "}
          {summary.hypothetical > summary.practical
            ? "Det mesta går alltså inte att lösa genom att tänka mer. Orostiden och övningarna för osäkerhet är dina verktyg."
            : "Mycket går att påverka. Problemlösning är ditt verktyg."}
        </p>
      )}
    </section>
  );
}

function EntryRow({ entry, showKind }: { entry: Entry; showKind: boolean }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const update = useUpdateEntry();
  const remove = useDeleteEntry();
  const created = new Date(entry.created_at);
  if (editing)
    return (
      <li className="card">
        <EntryForm
          id={`edit-${entry.id}`}
          initial={{ intensity: entry.intensity, topic: entry.topic, kind: entry.kind, action: entry.action }}
          showKind={showKind}
          submitLabel="Spara ändringen"
          pending={update.isPending}
          allowPostpone={false}
          onCancel={() => setEditing(false)}
          onSubmit={(f) => update.mutate({ id: entry.id, ...f }, { onSuccess: () => setEditing(false) })}
        />
      </li>
    );
  return (
    <li className="card flex flex-wrap items-start gap-3">
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-deep font-bold text-bg"
        aria-label={`Styrka ${entry.intensity} av 10`}
      >
        {entry.intensity}
      </span>
      <div className="min-w-0 flex-1">
        <b className="block break-words">{entry.topic || "Oro"}</b>
        <span className="text-sm text-mut">
          {dayFmt.format(created)} kl {timeFmt.format(created)}
          {entry.kind ? ` · ${KIND_LABEL[entry.kind]}` : ""}
          {entry.postponed ? " · uppskjuten" : ""}
        </span>
        {entry.action && <p className="mt-1 text-sm break-words">{entry.action}</p>}
      </div>
      <div className="flex gap-2">
        {confirm ? (
          <>
            <button type="button" className="btn btn-acc text-sm" onClick={() => remove.mutate(entry.id)}>
              Ta bort för gott
            </button>
            <button type="button" className="btn text-sm" onClick={() => setConfirm(false)}>
              Behåll
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn text-sm" onClick={() => setEditing(true)}>
              Ändra
            </button>
            <button type="button" className="btn text-sm" onClick={() => setConfirm(true)}>
              Ta bort
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function Journal() {
  const entries = useJournal();
  const summary = useJournalSummary();
  const program = useProgram();
  const create = useCreateEntry();
  const { draft, loaded, save, clear } = useDraft<Form>("journal-new");
  const [message, setMessage] = useState<string | null>(null);
  const week = program.data?.week ?? 1;
  const fromWeek2 = week >= 2;

  function submit(f: Form, postponed: boolean) {
    const body: EntryInput = { ...f, topic: f.topic.trim(), action: f.action.trim(), postponed };
    create.mutate(body, {
      onSuccess: () => {
        clear();
        setMessage(postponed ? "Sparat och uppskjutet till orostiden." : "Sparat. Bra att du skrev.");
      },
    });
  }

  return (
    <div className="wrap py-8">
      <h1>Dagbok</h1>
      <p className="mt-2 max-w-[60ch] text-mut">Skriv en rad när oron kommer. Du behöver inte ändra något, bara se.</p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <section className="card" aria-labelledby="new-title">
          <h2 id="new-title">Ny rad</h2>
          <div className="mt-3">
            {loaded && (
              <EntryForm
                id="new"
                key={message ?? "form"}
                initial={message ? EMPTY : { ...EMPTY, ...(draft ?? {}) }}
                showKind={fromWeek2}
                submitLabel="Spara"
                pending={create.isPending}
                allowPostpone={fromWeek2}
                onChange={(f) => {
                  setMessage(null);
                  save(f);
                }}
                onSubmit={submit}
              />
            )}
          </div>
          <p className="mt-3 font-semibold text-deep" role="status">
            {message}
          </p>
          {create.error && (
            <p className="note mt-3" role="alert">
              Det gick inte att spara. Försök igen.
            </p>
          )}
        </section>
        {summary.data && <Overview summary={summary.data} />}
      </div>
      <h2 className="mt-10">Alla rader</h2>
      {entries.data && entries.data.length === 0 && <p className="mt-2 text-mut">Inga rader än.</p>}
      <ul className="mt-3 space-y-3">
        {entries.data?.map((e) => (
          <EntryRow key={e.id} entry={e} showKind={fromWeek2} />
        ))}
      </ul>
    </div>
  );
}
