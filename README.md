# Lugnare

Ett självhjälpsprogram på svenska för vuxna med lindrig till måttlig oro och ångest, med fokus på generaliserat ångestsyndrom (GAD). Programmet bygger på KBT-tekniker med stöd i forskningen: orostid, praktisk kontra hypotetisk oro, problemlösning, osäkerhetsträning, skriven oroexponering, tillämpad avslappning och mindfulness.

> Lugnare är självhjälp. Det är inte vård, ställer ingen diagnos och ersätter inte krisstöd. Vid akut fara: ring 112.

## Status

**Planeringsfas.** Arkitektur, datamodell och säkerhetsupplägg är beskrivna, men ingen appkod finns än. Arbetet sker i sex milstolpar, se [docs/PLAN.md](docs/PLAN.md).

| Milstolpe | Innehåll | Status |
|---|---|---|
| 1. Grund | Repo, CI, Docker, databas, auth (magisk länk + passkeys), samtycke, layout, krisvy | Ej påbörjad |
| 2. Kärnan | Välkomstflöde, GAD-7/PHQ-9, säkerhetsregler, Hem, dagbok, mätningar | Ej påbörjad |
| 3. Programmet | Innehållsmodell, vecka 1–4, upplåsning, återfallsplan | Ej påbörjad |
| 4. Övningar | 16 övningar med interaktiva verktyg | Ej påbörjad |
| 5. GDPR och admin | Export, radering, crypto-shredding, påminnelser, admin med 2FA | Ej påbörjad |
| 6. Härdning | OWASP ASVS L2, hotmodell, tillgänglighet, prestanda, juridiska utkast | Ej påbörjad |

## Planerad teknik

Next.js (App Router) och TypeScript i strict-läge, PostgreSQL 16 med Drizzle och Row Level Security, Better Auth med magisk länk och passkeys, fältkryptering med envelope encryption och KMS, Tailwind och Radix, PWA. All drift sker inom EU.

## Dokumentation

- [docs/PLAN.md](docs/PLAN.md): arkitektur, datamodell, säkerhet och milstolpar
- [docs/DECISIONS.md](docs/DECISIONS.md): tekniska beslut, skälen bakom dem och alternativ som valdes bort
- [docs/reference/](docs/reference/): kravspecifikation, klickbar prototyp, övningsunderlag och genomgång av befintliga program
