/**
 * Övningar. I milstolpe 2 finns långsam andning, som också är dag 1 i välkomstflödet.
 * Resten av de 17 övningarna kommer i milstolpe 4.
 */
import { Link, useSearchParams } from "react-router";
import { Breathing } from "@/components/Breathing";
import { ReadAloud } from "@/components/ReadAloud";
import { useLogExercise } from "@/lib/queries";

const BREATHING_TEXT =
  "Andas in genom näsan i fyra sekunder, och ut genom munnen i sex sekunder. Låt utandningen vara längre än inandningen. Följ cirkeln i tre minuter.";

export function Exercises() {
  return (
    <div className="wrap py-8">
      <h1>Övningar</h1>
      <p className="mt-2 max-w-[60ch] text-mut">Dina verktyg. Använd dem när du vill.</p>
      <section className="card mt-6 max-w-xl">
        <h2>Jobbigt just nu?</h2>
        <Link to="/ovningar/andning" className="card mt-3 block text-ink no-underline">
          <b className="block text-lg">Långsam andning</b>
          <span className="text-sm text-mut">Hjälper när kroppen är spänd eller hjärtat slår fort. 3 minuter.</span>
        </Link>
      </section>
      <p className="mt-6 text-mut">Fler övningar kommer snart.</p>
    </div>
  );
}

export function BreathingPage() {
  const [params] = useSearchParams();
  const firstDay = params.get("forsta") === "1";
  const log = useLogExercise();
  return (
    <div className="wrap max-w-xl py-8">
      {!firstDay && (
        <Link to="/ovningar" className="text-sm">
          ← Övningar
        </Link>
      )}
      <h1 className="mt-2">{firstDay ? "En sak att göra direkt" : "Långsam andning"}</h1>
      <p className="mt-2">
        {firstDay ? "Innan du läser något mer: tre minuter långsam andning. " : ""}
        {BREATHING_TEXT}
      </p>
      <div className="mt-3">
        <ReadAloud text={BREATHING_TEXT} />
      </div>
      <div className="card mt-5">
        <Breathing onDone={(s) => log.mutate({ key: "breathing", duration: s })} />
      </div>
      <Link to="/hem" className={`btn mt-6 ${firstDay ? "btn-pri" : ""}`}>
        {firstDay ? "Till Hem" : "Tillbaka till Hem"}
      </Link>
    </div>
  );
}
