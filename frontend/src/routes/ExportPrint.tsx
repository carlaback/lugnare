/**
 * All egen data som en läsbar sida, för utskrift eller "Spara som PDF" i webbläsaren (D-037).
 * Sidan visar exakt samma data som JSON-exporten. Den byggs i webbläsaren, så ingen PDF med
 * hälsodata skapas eller lagras på servern.
 */
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useExport, type ExportData } from "@/lib/account";
import { exerciseByKey, lessons, themes } from "@/lib/content";

const dateFmt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium" });
const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium", timeStyle: "short" });
const day = (iso: string | null | undefined) => (iso ? dateFmt.format(new Date(iso)) : "–");
const moment = (iso: string | null | undefined) => (iso ? dateTimeFmt.format(new Date(iso)) : "–");

const INSTRUMENT: Record<string, string> = { gad7: "GAD-7", phq9: "PHQ-9" };
const CONTEXT: Record<string, string> = { onboarding: "vid start", weekly: "veckans", followup: "uppföljning" };
const KIND: Record<string, string> = { practical: "Praktisk", hypothetical: "Hypotetisk" };
const PLAN: Record<string, string> = {
  signs: "Tidiga tecken",
  tools: "Verktyg som hjälper",
  actions: "Det här gör jag när tecknen kommer",
};

function Section({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  return (
    <section className="card mt-5">
      <h2 className="text-lg">{title}</h2>
      {empty ? <p className="mt-2 text-mut">Inget sparat.</p> : <div className="mt-2">{children}</div>}
    </section>
  );
}

function Value({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === "") return <>–</>;
  if (Array.isArray(value))
    return <>{value.map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v))).join(", ")}</>;
  if (typeof value === "object") return <>{JSON.stringify(value)}</>;
  return <>{String(value)}</>;
}

function Fields({ data }: { data: Record<string, unknown> }) {
  return (
    <dl className="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-1">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-semibold">{k}</dt>
          <dd className="whitespace-pre-wrap">
            <Value value={v} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Report({ data }: { data: ExportData }) {
  const themeTitles = (data.profile.themes ?? []).map((k) => themes.themes.find((t) => t.key === k)?.title ?? k);
  return (
    <>
      <Section title="Konto" empty={false}>
        <p>E-post: {data.account.email}</p>
        <p>Konto skapat: {day(data.account.created_at)}</p>
        {data.profile.name && <p>Namn: {data.profile.name}</p>}
        {themeTitles.length > 0 && <p>Teman: {themeTitles.join(", ")}</p>}
        {data.profile.goal && <p>Mål: {data.profile.goal}</p>}
        <p>Programmet startade: {day(data.profile.program_started_at)}</p>
      </Section>

      <Section title="Frågeformulär" empty={data.assessments.length === 0}>
        <ul className="space-y-1">
          {data.assessments.map((a, i) => (
            <li key={i}>
              {day(a.taken_at)}: {INSTRUMENT[a.instrument] ?? a.instrument}, {CONTEXT[a.context] ?? a.context}.{" "}
              {a.score !== null && <>Summa {a.score}. </>}
              <span className="text-mut">Svar: {a.answers.join(", ")}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Dagbok" empty={data.journal.length === 0}>
        <ul className="space-y-3">
          {data.journal.map((j, i) => (
            <li key={i} className="border-b border-line pb-2">
              <p className="text-sm text-mut">
                {moment(j.created_at as string)}
                {typeof j.intensity === "number" && <> · styrka {j.intensity} av 10</>}
                {typeof j.kind === "string" && <> · {KIND[j.kind] ?? j.kind}</>}
                {j.postponed === true && <> · uppskjuten</>}
              </p>
              {typeof j.topic === "string" && <p className="whitespace-pre-wrap">{j.topic}</p>}
              {typeof j.action === "string" && j.action && <p className="whitespace-pre-wrap">Gör: {j.action}</p>}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Din plan framåt" empty={!data.relapse_plan}>
        {data.relapse_plan &&
          Object.entries(PLAN).map(([k, label]) => (
            <div key={k} className="mt-2">
              <h3 className="text-base">{label}</h3>
              <p className="whitespace-pre-wrap">
                <Value value={data.relapse_plan?.[k]} />
              </p>
            </div>
          ))}
      </Section>

      <Section title="Övningar du har sparat" empty={data.exercise_entries.length === 0}>
        <ul className="space-y-3">
          {data.exercise_entries.map((e, i) => (
            <li key={i} className="border-b border-line pb-2">
              <p className="font-semibold">
                {exerciseByKey(e.exercise)?.title ?? e.exercise}, {day(e.created_at)}
              </p>
              <Fields data={e.data} />
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Övningar du har gjort" empty={data.exercise_logs.length === 0}>
        <ul className="space-y-1">
          {data.exercise_logs.map((e, i) => (
            <li key={i}>
              {moment(e.at)}: {exerciseByKey(e.exercise)?.title ?? e.exercise}
              {e.duration_s > 0 && <>, {Math.round(e.duration_s / 60)} min</>}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Lektioner" empty={data.lessons.length === 0}>
        <ul className="space-y-1">
          {data.lessons.map((l) => (
            <li key={l.lesson}>
              {lessons[l.lesson]?.title ?? l.lesson}: {l.completed_at ? `läst ${day(l.completed_at)}` : "påbörjad"}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Samtycken" empty={data.consents.length === 0}>
        <ul className="space-y-1">
          {data.consents.map((c, i) => (
            <li key={i}>
              {moment(c.at)}: {c.kind === "age_18" ? "18 år eller äldre" : "Hälsouppgifter (GDPR art. 9)"},{" "}
              {c.action === "granted" ? "lämnat" : "återkallat"} (text {c.text_version})
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Inställningar och inloggning" empty={false}>
        <p>Påminnelser: {data.reminders?.enabled ? `på, kl. ${data.reminders.send_time}` : "av"}</p>
        <p>
          Passkeys: {data.passkeys.length === 0 ? "inga" : data.passkeys.map((p) => p.name ?? "Passkey").join(", ")}
        </p>
        {data.drafts.length > 0 && <p>Påbörjade formulär som inte är sparade: {data.drafts.length}</p>}
        {data.settings && <Fields data={data.settings} />}
      </Section>
    </>
  );
}

export function ExportPrint() {
  const query = useExport();
  return (
    <article className="wrap max-w-3xl py-8">
      <Link to="/konto" className="no-print text-sm">
        ← Konto
      </Link>
      <h1 className="mt-1">Din data i Lugnare</h1>
      {query.data && <p className="mt-1 text-mut">Hämtad {moment(query.data.exported_at)}</p>}
      <div className="no-print mt-4 flex flex-wrap gap-2.5">
        <button type="button" className="btn btn-pri" onClick={() => window.print()} disabled={!query.data}>
          Skriv ut eller spara som PDF
        </button>
      </div>
      <p className="no-print mt-2 text-sm text-mut">
        Välj &quot;Spara som PDF&quot; i utskriftsrutan för att få en fil. Den skapas på din enhet.
      </p>
      {query.isPending && <p className="mt-6">Hämtar …</p>}
      {query.error && (
        <p className="note mt-6" role="alert">
          Det gick inte att hämta din data. Försök igen.
        </p>
      )}
      {query.data && <Report data={query.data} />}
    </article>
  );
}
