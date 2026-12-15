/** Sektionerna under Mina uppgifter på kontosidan: export, påminnelser och radering. */
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { downloadExport, useDeleteAccount, useReminders, useSaveReminders, type Reminders } from "@/lib/account";
import { ApiError } from "@/lib/api";

function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : "Det gick inte. Försök igen.";
}

export function ExportSection() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setBusy(true);
    setError(null);
    try {
      await downloadExport();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mt-6" aria-labelledby="export-title">
      <h2 id="export-title">Ta med dig din data</h2>
      <p className="mt-2">
        Allt du har skrivit och svarat i Lugnare, samlat. Spara det för dig själv eller visa det för en behandlare.
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Link to="/konto/utskrift" className="btn btn-pri">
          Visa för utskrift eller PDF
        </Link>
        <button type="button" className="btn" onClick={download} disabled={busy}>
          {busy ? "Hämtar …" : "Ladda ner som fil (JSON)"}
        </button>
      </div>
      {error && (
        <p className="note mt-3" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function RemindersSection() {
  const reminders = useReminders();
  const save = useSaveReminders();
  // Lokalt värde så att kryssrutan ändras direkt, innan servern har svarat.
  const [local, setLocal] = useState<Reminders | null>(null);
  const current = local ?? reminders.data;
  if (!current) return null;
  const time = current.send_time.slice(0, 5);

  function change(next: Reminders) {
    setLocal(next);
    save.mutate(next);
  }

  return (
    <section className="card mt-6" aria-labelledby="reminders-title">
      <h2 id="reminders-title">Påminnelser</h2>
      <p className="mt-2">
        Ett mejl om dagen, om du vill. Det står bara &quot;Dags för din stund i Lugnare&quot;, aldrig något om hur du
        mår.
      </p>
      <label className="mt-4 flex items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={current.enabled}
          onChange={(e) => change({ enabled: e.target.checked, send_time: time })}
        />
        <span>Skicka en påminnelse per mejl</span>
      </label>
      {current.enabled && (
        <label className="mt-3 flex flex-wrap items-center gap-3">
          <span>Klockan</span>
          <input
            type="time"
            className="field max-w-[12rem]"
            value={time}
            onChange={(e) => e.target.value && change({ enabled: true, send_time: e.target.value })}
          />
        </label>
      )}
      {save.isSuccess && (
        <p className="mt-2 text-sm text-mut" role="status">
          Sparat.
        </p>
      )}
      {save.error && (
        <p className="note mt-3" role="alert">
          {errorText(save.error)}
        </p>
      )}
    </section>
  );
}

export function DeleteSection() {
  const [open, setOpen] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const del = useDeleteAccount();
  const navigate = useNavigate();

  function remove() {
    del.mutate(undefined, { onSuccess: () => navigate("/", { replace: true, state: { deleted: true } }) });
  }

  return (
    <section className="card mt-6" aria-labelledby="delete-title">
      <h2 id="delete-title">Radera kontot</h2>
      {!open ? (
        <>
          <p className="mt-2">Ta bort kontot och allt du har skrivit. Det går inte att ångra.</p>
          <button type="button" className="btn mt-3" onClick={() => setOpen(true)}>
            Radera kontot
          </button>
        </>
      ) : (
        <div className="mt-3">
          <p>Det här händer när du raderar:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Nyckeln som låser upp det du har skrivit förstörs först. Sedan tas allt bort direkt.</li>
            <li>Dagbok, svar, övningar, plan och inställningar går inte att få tillbaka.</li>
            <li>
              Säkerhetskopior finns kvar i högst 30 dagar, men går inte att läsa utan nyckeln. Läs mer under{" "}
              <Link to="/integritet">Integritet</Link>.
            </li>
          </ul>
          <p className="mt-3">Vill du spara något? Ta med dig din data ovanför först.</p>
          <label className="mt-4 flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5"
              checked={understood}
              onChange={(e) => setUnderstood(e.target.checked)}
            />
            <span>Jag förstår att allt raderas och inte går att få tillbaka.</span>
          </label>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" className="btn btn-acc" disabled={!understood || del.isPending} onClick={remove}>
              {del.isPending ? "Raderar …" : "Radera mitt konto och all data"}
            </button>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Avbryt
            </button>
          </div>
          {del.error && (
            <p className="note mt-3" role="alert">
              {errorText(del.error)}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
