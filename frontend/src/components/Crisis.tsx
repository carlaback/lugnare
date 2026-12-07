/**
 * Krisvyn ("Akut hjälp"). Nås med ett tryck från varje vy, även utan inloggning.
 * Byggd på det inbyggda <dialog>-elementet: fokus hamnar i dialogen, resten av
 * sidan blir inert och Escape stänger. Inga externa skript eller inline-stilar,
 * så den fungerar med en strikt CSP.
 */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { crisis, type CrisisLine } from "@/lib/crisis";
import { CrisisContext, useCrisis } from "@/lib/crisis-context";

function Line({ line }: { line: CrisisLine }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-line py-3">
      <span>
        <b className="block">{line.name}</b>
        <span className="block text-sm text-mut">{line.description}</span>
        <span className="block text-sm text-mut">{line.hours}</span>
      </span>
      <a
        className="btn shrink-0 text-lg font-extrabold"
        href={`tel:${line.tel}`}
        aria-label={`Ring ${line.name}, ${line.number}`}
      >
        {line.number}
      </a>
    </li>
  );
}

export function CrisisProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = useCallback(() => ref.current?.showModal(), []);
  const close = useCallback(() => ref.current?.close(), []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Klick på bakgrunden stänger.
    const onClick = (e: MouseEvent) => {
      if (e.target === dialog) dialog.close();
    };
    dialog.addEventListener("click", onClick);
    return () => dialog.removeEventListener("click", onClick);
  }, []);

  return (
    <CrisisContext.Provider value={{ open }}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="crisis-title"
        className="m-auto max-h-[90vh] w-[calc(100%-32px)] max-w-xl overflow-auto rounded-[22px] bg-bg p-6 text-ink"
      >
        <h2 id="crisis-title">Behöver du hjälp nu?</h2>
        <p className="mt-2">{crisis.intro}</p>
        <ul className="mt-2">
          {crisis.lines.map((l) => (
            <Line key={l.id} line={l} />
          ))}
        </ul>
        <h3 className="mt-5">På kvällen och natten</h3>
        <ul>
          {crisis.evening.map((l) => (
            <Line key={l.id} line={l} />
          ))}
        </ul>
        <p className="mt-4 text-sm text-mut">{crisis.footer}</p>
        <button type="button" className="btn btn-pri mt-2" onClick={close} autoFocus>
          Stäng
        </button>
      </dialog>
    </CrisisContext.Provider>
  );
}

export function CrisisButton({ className = "" }: { className?: string }) {
  const { open } = useCrisis();
  return (
    <button type="button" className={`btn btn-acc min-h-[44px] font-bold ${className}`} onClick={open}>
      Akut hjälp
    </button>
  );
}
