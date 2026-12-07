import { useMutation } from "@tanstack/react-query";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { api, ApiError, okSchema, optionsSchema } from "@/lib/api";
import { useRefreshSession, useSession } from "@/lib/session";

export function Login() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const refresh = useRefreshSession();
  const { data: session } = useSession();

  const magic = useMutation({
    mutationFn: (address: string) => api("POST", "/api/auth/magic-link", okSchema, { email: address }),
    onSuccess: (_, address) => setSentTo(address),
  });

  const passkey = useMutation({
    mutationFn: async () => {
      const { challenge_id, options } = await api("POST", "/api/auth/passkeys/login/options", optionsSchema);
      const credential = await startAuthentication({ optionsJSON: options as never });
      return api("POST", "/api/auth/passkeys/login/verify", okSchema, { challenge_id, credential });
    },
    onSuccess: async () => {
      await refresh();
      navigate("/hem", { replace: true });
    },
  });

  if (session) return <Navigate to="/hem" replace />;

  function submit(e: FormEvent) {
    e.preventDefault();
    magic.mutate(email.trim());
  }

  const error = magic.error ?? passkey.error;
  const errorText =
    error instanceof ApiError
      ? error.message
      : error
        ? "Inloggningen avbröts eller gick inte att genomföra. Försök igen."
        : null;

  return (
    <div className="wrap max-w-xl py-10">
      <h1>Logga in</h1>
      {params.get("utloggad") && (
        <p className="note mt-4" role="status">
          Du har loggats ut. Det händer efter 30 minuter utan aktivitet, för att skydda det du har skrivit.
        </p>
      )}

      {sentTo ? (
        <div className="card mt-6" role="status" aria-live="polite">
          <h2>Kolla din e-post</h2>
          <p className="mt-2">
            Om adressen <b>{sentTo}</b> är rätt har vi skickat en inloggningslänk dit. Länken fungerar en gång och i 15
            minuter.
          </p>
          <button type="button" className="btn mt-3" onClick={() => setSentTo(null)}>
            Använd en annan adress
          </button>
        </div>
      ) : (
        <form className="card mt-6" onSubmit={submit} noValidate={false}>
          <p>Du behöver inget lösenord. Vi skickar en länk till din e-post. Har du inget konto skapas ett.</p>
          <label htmlFor="email" className="mt-4 block font-semibold">
            E-postadress
          </label>
          <input
            id="email"
            className="field mt-1.5"
            type="email"
            autoComplete="email webauthn"
            inputMode="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" className="btn btn-pri mt-4 w-full" disabled={magic.isPending}>
            {magic.isPending ? "Skickar …" : "Skicka inloggningslänk"}
          </button>
        </form>
      )}

      {browserSupportsWebAuthn() && (
        <div className="mt-6">
          <p className="text-mut">Har du lagt till en passkey?</p>
          <button
            type="button"
            className="btn mt-2 w-full"
            onClick={() => passkey.mutate()}
            disabled={passkey.isPending}
          >
            Logga in med passkey
          </button>
        </div>
      )}

      {errorText && (
        <p className="note mt-4" role="alert">
          {errorText}
        </p>
      )}
    </div>
  );
}
