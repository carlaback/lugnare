import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api, ApiError, okSchema } from "@/lib/api";
import { useRefreshSession } from "@/lib/session";

/**
 * Tar emot den magiska länken. Token ligger i fragmentet (#token=…), som aldrig
 * skickas till servern i URL:en. Fragmentet tas bort direkt så att det inte
 * ligger kvar i historiken.
 */
export function Verify() {
  const navigate = useNavigate();
  const refresh = useRefreshSession();
  // Läses en gång vid första renderingen. Fragmentet rensas direkt efteråt i effekten.
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token"));
  const [error, setError] = useState<string | null>(token ? null : "Länken saknar inloggningskod. Be om en ny länk.");
  const started = useRef(false);

  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
    if (started.current || !token) return;
    started.current = true;
    api("POST", "/api/auth/magic-link/verify", okSchema, { token })
      .then(async () => {
        await refresh();
        navigate("/hem", { replace: true });
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Något gick fel. Be om en ny länk."));
  }, [navigate, refresh, token]);

  return (
    <div className="wrap max-w-xl py-10">
      {error ? (
        <>
          <h1>Det gick inte att logga in</h1>
          <p className="note mt-4" role="alert">
            {error}
          </p>
          <Link to="/logga-in" className="btn btn-pri mt-4">
            Be om en ny länk
          </Link>
        </>
      ) : (
        <p role="status" className="text-mut">
          Loggar in …
        </p>
      )}
    </div>
  );
}
