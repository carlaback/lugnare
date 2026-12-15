/**
 * En timer som fortsätter efter ett avbrott. Starttid och längd sparas lokalt, eftersom de
 * inte är hälsodata (D-030). När tiden är slut, eller när användaren avslutar, får
 * föräldern veta hur många sekunder som gick.
 */
import { useEffect, useRef, useState } from "react";

type Stored = { start: number; seconds: number };

function read(key: string): Stored | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as Stored | null;
    return v && Date.now() - v.start < v.seconds * 1000 ? v : null;
  } catch {
    return null;
  }
}

function write(key: string, value: Stored | null) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Timern fungerar ändå, den fortsätter bara inte efter ett avbrott.
  }
}

export function Timer({
  storageKey,
  minutes,
  startLabel = "Starta",
  onStart,
  onEnd,
}: {
  storageKey: string;
  minutes: number[];
  startLabel?: string;
  onStart?: () => void;
  onEnd?: (seconds: number, finished: boolean) => void;
}) {
  const [running, setRunning] = useState<Stored | null>(() => read(storageKey));
  const [chosen, setChosen] = useState(minutes[0] ?? 10);
  const [now, setNow] = useState(() => Date.now());
  const [done, setDone] = useState(false);
  const ended = useRef(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);

  const elapsed = running ? Math.min(running.seconds, Math.floor((now - running.start) / 1000)) : 0;
  const left = running ? running.seconds - elapsed : chosen * 60;

  useEffect(() => {
    if (running && left <= 0 && !ended.current) {
      ended.current = true;
      write(storageKey, null);
      setRunning(null);
      setDone(true);
      onEnd?.(running.seconds, true);
    }
  }, [left, running, storageKey, onEnd]);

  function start() {
    const value = { start: Date.now(), seconds: chosen * 60 };
    ended.current = false;
    write(storageKey, value);
    setRunning(value);
    setNow(value.start);
    setDone(false);
    onStart?.();
  }

  function stop() {
    ended.current = true;
    write(storageKey, null);
    setRunning(null);
    onEnd?.(elapsed, false);
  }

  return (
    <div className="text-center">
      <p className="text-5xl font-extrabold tabular-nums" aria-live="off">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </p>
      <p className="sr-only" role="status">
        {done ? "Tiden är slut." : running ? "Timern är igång." : ""}
      </p>
      {!running && minutes.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Välj längd">
          {minutes.map((m) => (
            <button
              key={m}
              type="button"
              className={`btn min-h-[44px] px-4 ${chosen === m ? "btn-pri" : ""}`}
              aria-pressed={chosen === m}
              onClick={() => setChosen(m)}
            >
              {m} min
            </button>
          ))}
        </div>
      )}
      <div className="mt-4">
        {running ? (
          <button type="button" className="btn" onClick={stop}>
            Avsluta
          </button>
        ) : (
          <button type="button" className="btn btn-pri" onClick={start}>
            {done ? "Starta igen" : startLabel}
          </button>
        )}
      </div>
      {done && <p className="mt-3 font-semibold text-deep">Klart. Bra gjort.</p>}
    </div>
  );
}
