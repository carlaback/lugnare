import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { api, ApiError, consentTextSchema, okSchema } from "@/lib/api";
import { useMe, useRefreshSession } from "@/lib/session";

/**
 * Åldersintyg och samtycke till behandling av hälsouppgifter (GDPR art. 9.2 a).
 * Två separata kryssrutor som användaren själv måste kryssa i. Inget är förifyllt.
 */
export function Consent() {
  const me = useMe(true);
  const text = useQuery({
    queryKey: ["consent-text"],
    queryFn: () => api("GET", "/api/consent/text", consentTextSchema),
  });
  const [age, setAge] = useState(false);
  const [health, setHealth] = useState(false);
  const refresh = useRefreshSession();
  const navigate = useNavigate();

  const save = useMutation({
    mutationFn: (version: string) =>
      api("POST", "/api/consent", okSchema, { age_confirmed: true, health_data_consent: true, text_version: version }),
    onSuccess: async () => {
      await refresh();
      navigate("/hem", { replace: true });
    },
  });

  if (me.data && !me.data.needs_consent) return <Navigate to="/hem" replace />;
  if (!text.data)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );

  const t = text.data;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (age && health) save.mutate(t.version);
  }

  return (
    <div className="wrap max-w-2xl py-10">
      <h1>Innan du börjar</h1>
      <form onSubmit={submit} className="mt-6 space-y-6">
        <fieldset className="card">
          <legend className="sr-only">Ålder</legend>
          <label className="flex min-h-[44px] items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-deep"
              checked={age}
              onChange={(e) => setAge(e.target.checked)}
            />
            <span className="font-semibold">{t.age.label}</span>
          </label>
          <p className="mt-2 text-sm text-mut">{t.age.help}</p>
        </fieldset>

        <fieldset className="card">
          <legend className="sr-only">{t.healthData.title}</legend>
          <h2 aria-hidden="true">{t.healthData.title}</h2>
          {t.healthData.paragraphs.map((p) => (
            <p key={p.slice(0, 24)} className="mt-3">
              {p}
            </p>
          ))}
          <label className="mt-4 flex min-h-[44px] items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 h-6 w-6 shrink-0 accent-deep"
              checked={health}
              onChange={(e) => setHealth(e.target.checked)}
            />
            <span className="font-semibold">{t.healthData.label}</span>
          </label>
        </fieldset>

        {t.status === "UTKAST" && (
          <p className="text-sm text-mut">
            Texten är ett utkast (version {t.version}) och granskas av jurist före lansering.
          </p>
        )}

        {save.error && (
          <p className="note" role="alert">
            {save.error instanceof ApiError ? save.error.message : "Det gick inte att spara. Försök igen."}
          </p>
        )}
        <button type="submit" className="btn btn-pri w-full sm:w-auto" disabled={!age || !health || save.isPending}>
          Fortsätt
        </button>
        {(!age || !health) && <p className="text-sm text-mut">Kryssa i båda rutorna för att fortsätta.</p>}
      </form>
    </div>
  );
}
