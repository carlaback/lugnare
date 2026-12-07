/**
 * Visar vad säkerhetsreglerna säger, med texter från content/safety/rules.sv.json.
 * MDR: texterna hänvisar till vården och ställer ingen diagnos (docs/legal/MDR.md).
 */
import { safetyTexts } from "@/lib/content";
import { useCrisis } from "@/lib/crisis-context";
import type { Finding } from "@/lib/schemas";

export function CareNotes({ findings }: { findings: Finding[] }) {
  const { open } = useCrisis();
  if (findings.length === 0) return null;
  return (
    <div className="space-y-3">
      {findings.map((f) => {
        const t = safetyTexts[f.rule_id]?.care;
        if (!t) return null;
        return (
          <div key={f.rule_id} className="note" role={f.severity === "crisis" ? "alert" : undefined}>
            <b className="block">{t.title}</b>
            <p className="mt-1">{t.text}</p>
            {f.severity === "crisis" && (
              <button type="button" className="btn btn-acc mt-3" onClick={open}>
                {t.button ?? "Visa stödlinjer"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
