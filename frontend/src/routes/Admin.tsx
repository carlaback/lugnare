/**
 * Minimal admin (D-040): aggregerad statistik och innehållsversioner. Admin kan inte se
 * enskilda användare eller något de har skrivit. Grupper under fem visas som "färre än 5".
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

const count = z.number().nullable();
const statsSchema = z.object({
  generated_at: z.string(),
  k_min: z.number(),
  users: z.object({
    total: count,
    new_30d: count,
    active_7d: count,
    consented: count,
    onboarded: count,
    program_started: count,
    reminders_on: count,
  }),
  assessments_30d: z.record(z.string(), count),
  journal_users_7d: count,
  lessons_completed: z.record(z.string(), count),
  tasks_done: z.record(z.string(), count),
  exercises_30d: z.record(z.string(), count),
});

const contentSchema = z.array(
  z.object({
    file: z.string(),
    version: z.string().nullable(),
    status: z.string().nullable(),
    reviewed_by: z.string().nullable(),
    reviewed_at: z.string().nullable(),
    warning: z.string().nullable(),
  }),
);

const USERS: Record<string, string> = {
  total: "Konton",
  new_30d: "Nya senaste 30 dagarna",
  active_7d: "Inloggade senaste 7 dagarna",
  consented: "Med samtycke",
  onboarded: "Klara med välkomstflödet",
  program_started: "Har startat programmet",
  reminders_on: "Med påminnelser på",
};

function Num({ n, k }: { n: number | null; k: number }) {
  return <>{n === null ? `färre än ${k}` : n}</>;
}

function Table({ title, rows, k }: { title: string; rows: Record<string, number | null>; k: number }) {
  const entries = Object.entries(rows);
  return (
    <section className="card mt-5">
      <h2 className="text-lg">{title}</h2>
      {entries.length === 0 ? (
        <p className="mt-2 text-mut">Inget än.</p>
      ) : (
        <table className="mt-2 w-full text-left">
          <tbody>
            {entries.map(([key, n]) => (
              <tr key={key} className="border-b border-line">
                <th scope="row" className="py-1 pr-4 font-normal">
                  {key}
                </th>
                <td className="py-1 text-right tabular-nums">
                  <Num n={n} k={k} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function Admin() {
  const session = useSession();
  const allowed = session.data?.role === "admin" && session.data.auth_method === "passkey";
  const stats = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: () => api("GET", "/api/admin/stats", statsSchema),
    enabled: allowed,
    retry: false,
  });
  const content = useQuery({
    queryKey: ["admin", "content"],
    queryFn: () => api("GET", "/api/admin/content", contentSchema),
    enabled: allowed,
    retry: false,
  });

  if (session.data?.role !== "admin") {
    return (
      <div className="wrap max-w-2xl py-10">
        <h1>Admin</h1>
        <p className="mt-2">Du har inte behörighet till den här sidan.</p>
        <Link to="/hem" className="btn mt-4">
          Till Hem
        </Link>
      </div>
    );
  }
  if (session.data.auth_method !== "passkey") {
    return (
      <div className="wrap max-w-2xl py-10">
        <h1>Admin</h1>
        <p className="note mt-3">
          Admin kräver inloggning med passkey. Logga ut och logga in igen med din passkey. Har du ingen, lägg till en
          under Konto först.
        </p>
        <Link to="/konto" className="btn mt-4">
          Till Konto
        </Link>
      </div>
    );
  }

  const err = stats.error ?? content.error;
  const k = stats.data?.k_min ?? 5;
  return (
    <div className="wrap max-w-3xl py-10">
      <h1>Admin</h1>
      <p className="mt-2 text-mut">
        Bara antal. Ingen kan se enskilda användare eller något de har skrivit, inte heller härifrån.
      </p>
      {err && (
        <p className="note mt-4" role="alert">
          {err instanceof ApiError ? err.message : "Det gick inte att hämta. Försök igen."}
        </p>
      )}
      {stats.data && (
        <>
          <section className="card mt-5">
            <h2 className="text-lg">Användare</h2>
            <table className="mt-2 w-full text-left">
              <tbody>
                {Object.entries(USERS).map(([key, label]) => (
                  <tr key={key} className="border-b border-line">
                    <th scope="row" className="py-1 pr-4 font-normal">
                      {label}
                    </th>
                    <td className="py-1 text-right tabular-nums">
                      <Num n={stats.data.users[key as keyof typeof stats.data.users]} k={k} />
                    </td>
                  </tr>
                ))}
                <tr className="border-b border-line">
                  <th scope="row" className="py-1 pr-4 font-normal">
                    Skrev i dagboken senaste 7 dagarna
                  </th>
                  <td className="py-1 text-right tabular-nums">
                    <Num n={stats.data.journal_users_7d} k={k} />
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
          <Table title="Frågeformulär senaste 30 dagarna" rows={stats.data.assessments_30d} k={k} />
          <Table title="Lästa lektioner" rows={stats.data.lessons_completed} k={k} />
          <Table title="Klara uppgifter" rows={stats.data.tasks_done} k={k} />
          <Table title="Övningar senaste 30 dagarna" rows={stats.data.exercises_30d} k={k} />
        </>
      )}
      {content.data && (
        <section className="card mt-5">
          <h2 className="text-lg">Innehåll</h2>
          <p className="mt-1 text-sm text-mut">Innehållet ändras med en pull request i repot, inte här.</p>
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                <th className="py-1 pr-3">Fil</th>
                <th className="py-1 pr-3">Version</th>
                <th className="py-1">Status</th>
              </tr>
            </thead>
            <tbody>
              {content.data.map((c) => (
                <tr key={c.file} className="border-b border-line align-top">
                  <td className="py-1 pr-3">{c.file}</td>
                  <td className="py-1 pr-3 tabular-nums">{c.version ?? "–"}</td>
                  <td className="py-1">
                    {c.status ?? "–"}
                    {c.reviewed_by && <span className="block text-mut">Granskad av {c.reviewed_by}</span>}
                    {c.warning && <span className="block font-semibold text-acc">{c.warning}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
