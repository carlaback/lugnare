import { Link, Navigate, useLocation } from "react-router";
import { Hero } from "@/components/Brand";
import { useSession } from "@/lib/session";

export function Start() {
  const { data: session } = useSession();
  const deleted = (useLocation().state as { deleted?: boolean } | null)?.deleted === true;
  if (session) return <Navigate to="/hem" replace />;
  return (
    <>
      {deleted && (
        <div className="wrap mt-4">
          <p className="note note-ok" role="status">
            Ditt konto och allt du skrev är raderat. Ta hand om dig.
          </p>
        </div>
      )}
      <Hero>
        <h1 className="max-w-[20ch]">Ett lugnare sätt att hantera oro</h1>
        <p className="mt-3 max-w-[60ch] text-lg text-mut">
          Ett program på fyra veckor för dig som oroar dig mycket. Korta lektioner, övningar med stöd i forskningen och
          en dagbok som hjälper dig se mönster.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link to="/logga-in" className="btn btn-pri">
            Kom igång
          </Link>
          <Link to="/logga-in" className="btn">
            Logga in
          </Link>
        </div>
      </Hero>
      <div className="wrap mt-4 max-w-3xl">
        {/* MDR: den här texten avgör att appen beskrivs som självhjälp. Se docs/legal/MDR.md. */}
        <div className="card">
          <h2>Vad Lugnare är, och inte är</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>Självhjälp för vuxna med lindrig till måttlig oro och ångest, byggd på KBT.</li>
            {/* språkregel-undantag:start (ska säga vad appen inte är, D-024) */}
            <li>Inte vård, och ingen diagnos. Lugnare ersätter inte en behandlare.</li>
            {/* språkregel-undantag:slut */}
            <li>
              Inte för akuta lägen. Har du tankar på att ta ditt liv: ring 112 eller Självmordslinjen 90101. Knappen{" "}
              <b>Akut hjälp</b> finns alltid högst upp.
            </li>
            <li>Det du skriver krypteras och används bara för att appen ska fungera för dig.</li>
          </ul>
        </div>
      </div>
    </>
  );
}
