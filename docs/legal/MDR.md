# MDR: vad som håller Lugnare som självhjälp

> **Utkast som ska granskas av jurist.** Det här är en teknisk sammanställning, inte en juridisk bedömning.

En app kan räknas som medicinteknisk produkt (EU 2017/745, MDR) om tillverkaren anger ett medicinskt syfte, till exempel att diagnostisera, behandla eller ta behandlingsbeslut för en enskild person. Lugnare ska vara självhjälp och information. Därför gäller följande regler.

## Det som håller appen som självhjälp

- Appen beskriver sig som **självhjälp**, aldrig som behandling eller vård. Den säger tydligt att den inte ställer diagnos och inte ersätter en behandlare.
- Skattningarna (GAD-7, PHQ-9) visas som "så har du mått", med poäng och graf. De visas **aldrig som en etikett** som "måttlig ångest" och ställer ingen diagnos. Gränsvärdena används bara för grafens zoner, meningen om hur mycket plats oron tagit och säkerhetsreglerna (D-024).
- **Användaren väljer själv vad hen vill ha hjälp med** (teman). Appen föreslår eller väljer aldrig ett tema utifrån svaren (D-025).
- Ett test söker efter ord som "diagnos", "behandling", "symtom" och "patient" i innehållet och UI-texterna. Undantagen är Läs mer, hänvisningar till vården och juridiska texter.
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
| `frontend/src/routes/Onboarding.tsx` | Välkomstflödet: vad appen är och inte är, sammanfattning utan etiketter |
| `frontend/src/components/CareNotes.tsx` | Texterna när en säkerhetsregel gäller |
| `backend/src/lugnare_api/safety/rules.py` | Säkerhetsreglerna SR-001 till SR-005 |
| `content/safety/rules.sv.json` | Texterna som hänvisar till vården |
| `content/instruments/*.sv.json` | Meningar som beskriver hur man mått, utan etiketter |
| `frontend/tests/language.test.ts` | Testet för förbjudna ord |

| `content/lessons/*.sv.json`, fältet `care` | Lektioner som hänvisar till vården, till exempel varningen före skriven oroexponering (vecka 3) och rådet efter programmet (vecka 4) |
| `content/exercises/exercises.sv.json` | Övningarnas texter, evidensnivå och varningen före skriven oroexponering |
| `frontend/src/components/tools/Entries.tsx` | Spärren för skriven oroexponering (SR-005) i UI:t |
