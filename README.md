# Lugnare

Ett självhjälpsprogram på svenska för vuxna med lindrig till måttlig oro och ångest, med fokus på generaliserat ångestsyndrom (GAD). Programmet bygger på KBT-tekniker med stöd i forskningen: orostid, praktisk kontra hypotetisk oro, problemlösning, osäkerhetsträning, skriven oroexponering, tillämpad avslappning och mindfulness.

> Lugnare är självhjälp. Det är inte vård, ställer ingen diagnos och ersätter inte krisstöd. Vid akut fara: ring 112.

## Status

| Milstolpe | Innehåll | Status |
|---|---|---|
| 1. Grund | Repo, CI, Docker, databas med RLS, inloggning (magisk länk + passkeys), samtycke, layout, krisvy | Klar |
| 2. Kärnan | Fältkryptering, välkomstflöde, GAD-7/PHQ-9, säkerhetsregler, Hem, dagbok, mätningar | Nästa |
| 3. Programmet | Innehållsmodell, vecka 1–4, upplåsning, återfallsplan | Ej påbörjad |
| 4. Övningar | 17 övningar med interaktiva verktyg | Ej påbörjad |
| 5. GDPR och admin | Export, radering, crypto-shredding, påminnelser, admin med passkey | Ej påbörjad |
| 6. Härdning | OWASP ASVS L2, hotmodell, tillgänglighet, prestanda, juridiska utkast | Ej påbörjad |

## Arkitektur

```
Webbläsare
   │  https, strikt CSP, sessionskaka (HttpOnly, SameSite=Lax)
   ▼
nginx (frontend/)          serverar Vite-bygget, sätter säkerhetsheaders, skickar /api vidare
   │
   ▼
FastAPI (backend/)         inloggning, sessioner, CSRF, rate limiting, samtycke, revisionslogg
   │  två anslutningar med olika roller
   ▼
PostgreSQL 16              schema auth (bara inloggningskoden) och app (alltid med RLS)
```

- **Frontend:** Vite, React 19, TypeScript i strict-läge, React Router, TanStack Query, Tailwind CSS och Zod för alla API-svar. Appen byggs till statiska filer utan inline-skript, så CSP kan vara `script-src 'self'`.
- **Backend:** FastAPI, SQLAlchemy 2, Alembic, Pydantic och py_webauthn. Python 3.13 med mypy i strict-läge.
- **Databas:** fyra roller med minsta behörighet. Ingen av dem är superuser eller får kringgå RLS. App-rollen når bara rader för den inloggade användaren, även om en fråga skulle glömma att filtrera.
- **Säkerhet:**
  - Inloggning utan lösenord, med magiska länkar som är engångs och bara lagras som hash, samt passkeys som kräver användarverifiering.
  - Sessioner på servern: utloggning efter 30 minuters inaktivitet, högst 12 timmar, ny session vid varje inloggning.
  - Origin-kontroll och CSRF-token på alla anrop som ändrar något.
  - Rate limiting med inbromsning efter misslyckade försök.
  - Loggar utan personuppgifter.

Besluten och skälen bakom dem finns i [docs/DECISIONS.md](docs/DECISIONS.md). Planen finns i [docs/PLAN.md](docs/PLAN.md).

## Kör lokalt

Kräver Docker. Hela appen startar med ett kommando:

```bash
docker compose up --build
```

- Appen: http://localhost:8080
- Mejl (inloggningslänkar): http://localhost:8025 (Mailpit)
- Postgres: localhost:5433

### Utveckling med snabb omladdning

Kräver även [uv](https://docs.astral.sh/uv/) och Node 24.

```bash
cp .env.example .env   # fyll i värdena, se kommentarerna i filen
docker compose up -d db mailpit
```

```bash
cd backend && uv sync && uv run alembic upgrade head
uv run uvicorn lugnare_api.main:app --reload --port 8010
```

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Tester

| Vad | Kommando |
|---|---|
| Backend: enhets- och integrationstester mot riktig Postgres | `cd backend && uv run pytest` |
| Backend: lint, format, typer | `uv run ruff check src tests && uv run mypy` |
| Backend: modellerna stämmer med databasen | `uv run alembic check` |
| Frontend: enhetstester | `cd frontend && npm test` |
| Frontend: lint och typer | `npm run lint && npm run typecheck` |
| E2E med Playwright och axe, mobil och desktop | `RATE_LIMIT_MULTIPLIER=100 docker compose up -d --build` och sedan `cd frontend && npx playwright test` |

Integrationstesterna använder databasen `lugnare_test`. Migrera den först:

```bash
DATABASE_URL_MIGRATOR=postgresql://lugnare_migrator:dev-migrator@localhost:5433/lugnare_test uv run alembic upgrade head
```

CI (GitHub Actions) kör allt ovan, plus `pip-audit`, `npm audit`, CodeQL och gitleaks. Dependabot håller beroendena uppdaterade.

## Driftsättning

Ingen produktionsmiljö är driftsatt ännu. Rekommendationen är Scaleway: hanterad Postgres, Key Manager och transaktionsmejl inom EU (se [docs/research/SAMMANSTALLNING.md](docs/research/SAMMANSTALLNING.md)). Beslutet är inte taget.

Imagerna byggs från repots rot:

```bash
docker build -f backend/Dockerfile -t lugnare-api .
```

```bash
docker build -f frontend/Dockerfile -t lugnare-web .
```

Vid deploy körs migrationerna först, som ett separat steg med rollen `lugnare_migrator`: `alembic upgrade head`. API:t startar inte i staging eller produktion med http, utvecklingsnycklar eller höjda rate limit-gränser.

## Kvar före skarp lansering

- Klinisk granskning av alla texter av legitimerad psykolog
- Kontroll av PHQ-9 ord för ord mot den officiella svenska versionen
- Juridisk granskning av samtycke, integritetspolicy och villkor, samt DPIA
- Val av hosting och e-postleverantör, med DPA
- Penetrationstest
- BankID, om det behövs
- Kontroll av krisnummer och öppettider

## Dokumentation

- [docs/PLAN.md](docs/PLAN.md): arkitektur, datamodell, säkerhet och milstolpar
- [docs/DECISIONS.md](docs/DECISIONS.md): beslut, skäl och bortvalda alternativ
- [docs/research/](docs/research/): faktaunderlag om övningar, formulär, krisnummer och leverantörer
- [docs/legal/MDR.md](docs/legal/MDR.md): vad som håller appen som självhjälp
- [docs/reference/](docs/reference/): kravspecifikation, prototyp och underlag
