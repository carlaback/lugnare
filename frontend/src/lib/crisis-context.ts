import { createContext, useContext } from "react";

export type CrisisContextValue = { open: () => void };
export const CrisisContext = createContext<CrisisContextValue | null>(null);

/** Öppnar krisvyn från valfri komponent, till exempel när en säkerhetsregel slår till. */
export function useCrisis(): CrisisContextValue {
  const ctx = useContext(CrisisContext);
  if (!ctx) throw new Error("useCrisis måste användas inom CrisisProvider");
  return ctx;
}
