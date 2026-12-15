import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { z } from "zod";
import { api, ApiError, okSchema, optionsSchema, passkeySchema, setCsrfToken } from "@/lib/api";
import { DeleteSection, ExportSection, RemindersSection } from "@/components/MyData";
import { meKey, useMe, useSession } from "@/lib/session";

const dateFmt = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium" });

export function Account() {
  const session = useSession();
  const me = useMe(true);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  const passkeys = useQuery({
    queryKey: ["passkeys"],
    queryFn: () => api("GET", "/api/auth/passkeys", z.array(passkeySchema)),
  });

  const addPasskey = useMutation({
    mutationFn: async () => {
      const { challenge_id, options } = await api("POST", "/api/auth/passkeys/register/options", optionsSchema);
      const credential = await startRegistration({ optionsJSON: options as never });
      return api("POST", "/api/auth/passkeys/register/verify", passkeySchema, {
        challenge_id,
        credential,
        name: "Passkey",
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["passkeys"] }),
  });

  const removePasskey = useMutation({
    mutationFn: (id: string) => api("DELETE", `/api/auth/passkeys/${encodeURIComponent(id)}`, z.undefined()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["passkeys"] }),
  });

  const logout = useMutation({
    mutationFn: () => api("POST", "/api/auth/logout", okSchema),
    onSettled: () => {
      setCsrfToken(null);
      qc.clear();
      navigate("/", { replace: true });
    },
  });

  const revoke = useMutation({
    mutationFn: () => api("POST", "/api/consent/revoke", okSchema, { kind: "health_data_art9" }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: meKey });
      navigate("/samtycke", { replace: true });
    },
  });

  const err = addPasskey.error ?? removePasskey.error ?? revoke.error;

  return (
    <div className="wrap max-w-2xl py-10">
      <h1>Konto</h1>
      <p className="mt-2 text-mut">Inloggad som {session.data?.email}</p>

      <section className="card mt-6" aria-labelledby="pk-title">
        <h2 id="pk-title">Passkeys</h2>
        <p className="mt-2">
          Med en passkey loggar du in med ansiktet, fingret eller enhetens kod, utan att vänta på ett mejl.
        </p>
        <ul className="mt-3">
          {passkeys.data?.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <span>
                <b>{p.name ?? "Passkey"}</b>
                <span className="block text-sm text-mut">Tillagd {dateFmt.format(new Date(p.created_at))}</span>
              </span>
              <button
                type="button"
                className="btn"
                onClick={() => removePasskey.mutate(p.id)}
                aria-label={`Ta bort ${p.name ?? "passkey"}`}
              >
                Ta bort
              </button>
            </li>
          ))}
          {passkeys.data?.length === 0 && <li className="py-2 text-mut">Du har inga passkeys än.</li>}
        </ul>
        {browserSupportsWebAuthn() ? (
          <button
            type="button"
            className="btn btn-pri mt-4"
            onClick={() => addPasskey.mutate()}
            disabled={addPasskey.isPending}
          >
            Lägg till passkey
          </button>
        ) : (
          <p className="mt-3 text-sm text-mut">Din webbläsare har inte stöd för passkeys.</p>
        )}
      </section>

      <section className="card mt-6" aria-labelledby="consent-title">
        <h2 id="consent-title">Samtycke</h2>
        <p className="mt-2">
          {me.data?.consent.health_data_art9
            ? "Du har samtyckt till att Lugnare behandlar dina hälsouppgifter."
            : "Du har inte samtyckt till att Lugnare får använda dina hälsouppgifter."}
        </p>
        {me.data?.consent.health_data_art9 &&
          (confirmRevoke ? (
            <div className="note mt-3">
              <p>
                Om du återkallar samtycket kan du inte använda programmet, dagboken eller mätningarna förrän du
                samtycker igen. Det du redan har skrivit finns kvar tills du raderar kontot.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="btn btn-acc" onClick={() => revoke.mutate()}>
                  Återkalla samtycket
                </button>
                <button type="button" className="btn" onClick={() => setConfirmRevoke(false)}>
                  Avbryt
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn mt-3" onClick={() => setConfirmRevoke(true)}>
              Återkalla samtycke
            </button>
          ))}
      </section>

      {err && (
        <p className="note mt-4" role="alert">
          {err instanceof ApiError ? err.message : "Det gick inte. Försök igen."}
        </p>
      )}

      <h2 className="mt-10">Mina uppgifter</h2>
      <ExportSection />
      <RemindersSection />
      <DeleteSection />

      {session.data?.role === "admin" && (
        <p className="mt-6">
          <Link to="/admin">Till admin</Link>
        </p>
      )}

      <button type="button" className="btn mt-8" onClick={() => logout.mutate()}>
        Logga ut
      </button>
    </div>
  );
}
