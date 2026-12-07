# MDR: vad som håller Lugnare som självhjälp

> **Utkast som ska granskas av jurist.** Det här är en teknisk sammanställning, inte en juridisk bedömning.

En app kan räknas som medicinteknisk produkt (EU 2017/745, MDR) om tillverkaren anger ett medicinskt syfte, till exempel att diagnostisera, behandla eller ta behandlingsbeslut för en enskild person. Lugnare ska vara självhjälp och information. Därför gäller följande regler.

## Det som håller appen som självhjälp

- Appen beskriver sig som **självhjälp**, aldrig som behandling eller vård. Den säger tydligt att den inte ställer diagnos och inte ersätter en behandlare.
- Skattningarna (GAD-7, PHQ-9) visar poäng och nivå enligt publicerade gränsvärden. De **ställer ingen diagnos** och anpassar inte "behandlingen".
- Säkerhetsreglerna **rekommenderar kontakt med vården** och visar krisnummer. De fattar inga individuella behandlingsbeslut.
- Programmet är detsamma för alla. Veckorna låses upp efter tid och lästa lektioner, inte efter klinisk bedömning.
- Inga påståenden om effekt utan källa.

## Det som skulle kunna göra appen till en medicinteknisk produkt

- Formuleringar som "behandlar", "botar", "terapi" eller "diagnos" om användaren.
- Automatisk tolkning av skattningar som "du har GAD".
- Att programmets innehåll eller dosering anpassas automatiskt efter skattningar (individuella behandlingsbeslut).
- Marknadsföring som behandling av ångestsyndrom.

## Markerade ställen i koden

Kodkommentarer som börjar med `MDR:` pekar ut texter som påverkar bedömningen. Sök i repot:

```bash
grep -rn "MDR:" frontend/src backend/src content
```

| Plats | Vad |
|---|---|
| `frontend/src/routes/Start.tsx` | "Vad Lugnare är, och inte är" |
| `frontend/src/components/Layout.tsx` | Sidfoten: självhjälp, inte vård |

Listan byggs ut i milstolpe 2 (resultattexter för skattningar och säkerhetsregler) och milstolpe 3 (lektioner).
