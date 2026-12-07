/**
 * Långsam andning: in 4 sekunder, ut 6 sekunder, i 3 minuter.
 * Med minskad rörelse står cirkeln still och bara texten byter.
 * Starttiden sparas lokalt (inte hälsodata), så att övningen fortsätter efter ett avbrott.
 */
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/readability";

const IN_S = 4;
const OUT_S = 6;
const TOTAL_S = 180;
const STORAGE_KEY = "lugnare.breathing.started";

function storedStart(): number | null {
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    return v && Date.now() - v < TOTAL_S * 1000 ? v : null;
  } catch {
    return null;
  }
}

export function Breathing({ onDone }: { onDone?: (seconds: number) => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(() => storedStart());
  const [now, setNow] = useState(() => Date.now());
  const [reduce] = useState(prefersReducedMotion);
  const done = useRef(false);

  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [startedAt]);

  const elapsed = startedAt ? Math.min(TOTAL_S, Math.floor((now - startedAt) / 1000)) : 0;
  const finished = startedAt !== null && elapsed >= TOTAL_S;
  const inCycle = elapsed % (IN_S + OUT_S);
  const inhale = inCycle < IN_S;
  const left = TOTAL_S - elapsed;

  useEffect(() => {
    if (finished && !done.current) {
      done.current = true;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Inget att göra.
      }
      onDone?.(TOTAL_S);
    }
  }, [finished, onDone]);

  function start() {
    const t = Date.now();
    done.current = false;
    try {
      localStorage.setItem(STORAGE_KEY, String(t));
    } catch {
      // Övningen fungerar ändå, den fortsätter bara inte efter ett avbrott.
    }
    setStartedAt(t);
    setNow(t);
  }

  function stop() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Inget att göra.
    }
    setStartedAt(null);
  }

  const label = !startedAt
    ? "Tryck på start när du är redo"
    : finished
      ? "Klart. Bra gjort."
      : inhale
        ? `Andas in … ${IN_S - inCycle}`
        : `Andas ut … ${IN_S + OUT_S - inCycle}`;
  const scale = startedAt && !finished && inhale && !reduce ? "scale-[1.8]" : "scale-100";
  const duration = inhale ? "duration-[4000ms]" : "duration-[6000ms]";

  return (
    <div className="text-center">
      <div className="relative grid h-[300px] place-items-center" aria-hidden="true">
        <div
          className={`h-[110px] w-[110px] rounded-full bg-deep shadow-[0_0_0_24px_color-mix(in_srgb,var(--deep)_12%,transparent)] transition-transform ease-in-out ${duration} ${scale}`}
        />
      </div>
      <p className="text-xl font-bold" aria-live="polite">
        {label}
      </p>
      {startedAt && !finished && (
        <p className="mt-1 text-sm text-mut">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} kvar
        </p>
      )}
      <div className="mt-4 flex justify-center gap-3">
        {!startedAt || finished ? (
          <button type="button" className="btn btn-pri" onClick={start}>
            {finished ? "Gör den igen" : "Starta 3 minuter"}
          </button>
        ) : (
          <button type="button" className="btn" onClick={stop}>
            Avsluta
          </button>
        )}
      </div>
    </div>
  );
}
