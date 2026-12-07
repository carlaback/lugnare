# Lugnare – plan

> **Obs:** stacken byttes 2026-12-06 till Vite + React och FastAPI (D-016). Avsnitt 1–2 beskriver den ursprungliga Next.js-planen; aktuell arkitektur finns i README.md. Datamodell, säkerhetsupplägg och milstolpar gäller fortfarande.

Status: **frågorna är besvarade 2026-12-06, se DECISIONS.md D-004 och D-011–D-015**. Hosting och e-postleverantör skjuts upp och blockerar inte milstolpe 1–4.

Underlag: `docs/reference/PROMPT_claude_code.md` (kraven), `prototyp.html`, `ovningar.md`, `genomgang.md`.
Där underlagen säger olika saker gäller kraven i prompten. Avvikelser är listade i avsnitt 8.

---

## 1. Arkitektur i korthet

```
Webbläsare (PWA)
  │  HTTPS, CSP med nonce, sessionscookie (HttpOnly, Secure, SameSite=Lax)
  ▼
Next.js (App Router, Node-runtime, standalone-build i Docker, icke-root)
  ├─ middleware.ts        → säkerhetsheaders, nonce, sessionskontroll, rate limit-hook
  ├─ app/(public)         → start, logga in, integritet, villkor
  ├─ app/(app)            → Hem, Program, Övningar, Dagbok, Mätningar, Läs mer, Mina uppgifter
  ├─ app/(admin)          → innehållsversioner, aggregerad statistik (kräver passkey)
  ├─ server actions       → alla mutationer, Zod-validerade, CSRF via Origin-kontroll + token
  └─ src/lib/
       ├─ safety/         → regelmotorn (ren TS, inga beroenden, 100 % täckning)
       ├─ scoring/        → GAD-7, PHQ-9, nivåer
       ├─ program/        → upplåsning av veckor, GAD-7-låsning, "nästa steg"
       ├─ crypto/         → envelope encryption, KMS-adapter (lokal + moln)
       ├─ auth/           → magisk länk, passkeys, adapterlager för BankID
       ├─ db/             → Drizzle-schema, repositories som alltid tar userId
       ├─ audit/          → revisionslogg
       └─ content/        → laddar och validerar innehåll från content/
  ▼
PostgreSQL 16 (EU), RLS påslaget på alla användartabeller
  roller: lugnare_migrator (DDL), lugnare_app (DML, RLS), lugnare_readonly (aggregat-vyer)
KMS (EU) → huvudnyckel (KEK). Lokalt: fil-/miljövariabelbaserad KEK bakom samma interface.
E-post: EU-leverantör (se fråga 3). Lokalt: Mailpit.
```

**Varför ett Next.js-monolit:** ett team, en driftsenhet, server components gör att hälsodata inte behöver skickas som JSON till klienten i onödan. Ingen separat API-server behövs i v1.

**Alternativ jag avstår från** (motiveras i DECISIONS.md): Prisma (Drizzle ger SQL-nära kontroll som behövs för RLS och `SET LOCAL`), Auth.js (se nedan), SPA + separat API (fler ytor att säkra), klientkryptering end-to-end (se 4.3 och fråga 1).

## 2. Teknikval (förslag)

| Område | Val | Kommentar |
|---|---|---|
| Ramverk | Next.js 15 App Router, TypeScript strict, `noUncheckedIndexedAccess` | Node-runtime, inte Edge, så att crypto/KMS-klienter fungerar |
| Databas | PostgreSQL 16, Drizzle ORM + drizzle-kit, versionerade SQL-migrationer | RLS-policies skrivs i migrationerna |
| Auth | **Better Auth** (magic link-plugin + passkey-plugin, sessioner i DB) | Inbyggt stöd för passkeys och 2FA; Auth.js passkey-stöd är fortfarande experimentellt. Se D-003 |
| Validering | Zod på alla server actions, route handlers, innehållsfiler och env | `src/env.ts` validerar miljövariabler vid start |
| UI | Tailwind CSS v4 + Radix-primitiver (Dialog, Collapsible, RadioGroup, Slider) | Designtokens från prototypen som CSS-variabler, Nunito självhostad (ingen Google Fonts-request) |
| PWA | Eget manifest + service worker (Serwist) | Cachar skal och publicerade lektioner, **aldrig** svar från `/api` eller sidor med hälsodata |
| Tester | Vitest (enhet + integration mot riktig Postgres i Testcontainers/Compose), Playwright + @axe-core/playwright | Täckningskrav 100 % på `src/lib/safety` i CI |
| CI | GitHub Actions: lint, typecheck, unit, integration, e2e (mobil + desktop), `npm audit`, CodeQL, gitleaks | Branch protection: inga merges med röd CI |
| Beroenden | npm + `package-lock.json`, Renovate eller Dependabot | Fråga 8 |
| Loggning | pino, JSON, redaction-lista, pseudonymt användar-id (HMAC av userId) | |
| Fel | Sentry EU (`de.sentry.io`) med `sendDefaultPii:false`, `beforeSend` som skrubbar, inga request bodies | Fråga 6 – kräver konto och DPA |

## 3. Datamodell (första version)

Alla tabeller med användardata har `user_id` och RLS-policy `user_id = current_setting('app.user_id')::uuid`.
Kolumner märkta 🔒 är fältkrypterade (AES-256-GCM, användarens DEK, `bytea` med version + nonce + tag). Metadata som behövs för logik (datum, poäng för regler?) – se not nedan.

| Tabell | Fält (urval) |
|---|---|
| `users` | id (uuid), email (unik, citext), created_at, role (`user`/`admin`), age_confirmed_at, deleted_at |
| `user_keys` | user_id, wrapped_dek (bytea), kek_id, created_at — **raderas vid kontoradering (crypto-shredding)** |
| `sessions`, `accounts`, `verifications`, `passkeys` | enligt Better Auth-schema (sessions med `last_active_at`, `expires_at`) |
| `consents` | id, user_id, kind (`health_data_art9`, `reminders_email`, `reminders_push`), text_version, granted_at, revoked_at — append-only |
| `profile` | user_id, start_date, goal 🔒, worry_time, intro_hidden, reminder_prefs |
| `assessments` | id, user_id, instrument (`GAD7`/`PHQ9`), taken_at, answers 🔒, function_answer 🔒, total 🔒, context (`onboarding`/`weekly`/`followup_1m`/`followup_3m`) |
| `safety_events` | id, user_id, rule_id, rule_version, triggered_at, acknowledged_at — vilken regel som slog till, inget innehåll |
| `lesson_progress` | user_id, lesson_key, content_version, read_at |
| `task_progress` | user_id, task_key, done_at |
| `journal_entries` | id, user_id, created_at, intensity 🔒, topic 🔒, kind 🔒, action 🔒, postponed (bool), resolved_at |
| `worry_sessions` | id, user_id, date, started_at, item_count |
| `problem_solving` | id, user_id, created_at, payload 🔒 (JSON: problem, mål, lösningar, val, första steg) |
| `uncertainty_experiments` | id, user_id, created_at, payload 🔒 (situation, beteende, förutsägelse, säkerhet), outcome 🔒, outcome_at |
| `worry_exposures` | id, user_id, created_at, scenario 🔒, distress_before 🔒, distress_after 🔒 |
| `relapse_plan` | user_id, tools 🔒, warning_signs 🔒, updated_at |
| `exercise_logs` | id, user_id, exercise_key, created_at, duration_s |
| `content_versions` | id, kind, key, version, body_json, status (`draft`/`in_review`/`published`), reviewed_by, reviewed_at, published_at |
| `audit_log` | id, at, actor_pseudonym, action, target_pseudonym, ip_hash, meta (utan hälsodata) — append-only, egen roll, ingen DELETE |
| `rate_limits` | key, window_start, count (eller Redis – fråga 2) |

**Not om krypterade poäng:** reglerna behöver poängen, men de körs på servern efter dekryptering i minnet, så poäng och svar kan ligga krypterade. `item9_positive` tas därför bort ur schemat. Regelutfallet sparas i stället i `safety_events` (bara regel-id och version, ingen poäng). Okrypterat ligger bara det logiken behöver för att fungera utan dekryptering: datum, `postponed`, lektions- och uppgiftsstatus. Aggregerad statistik för admin byggs av icke-hälsodata (antal aktiva, lektioner lästa, veckor klara) – **inte** av skattningar, eftersom admin inte ska kunna läsa dem. Se fråga 7.

## 4. Säkerhetsupplägg

### 4.1 Lager
1. **Transport:** HTTPS endast, HSTS `max-age=63072000; includeSubDomains; preload`, TLS ≥1.2 i lastbalanseraren.
2. **Headers (middleware):** CSP `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'nonce-…'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; upgrade-insecure-requests`, plus `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (allt av utom `publickey-credentials-get/create=(self)`), `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`.
3. **Sessioner:** opak token i DB, cookie `__Host-` prefix, `HttpOnly; Secure; SameSite=Lax`. Ny session vid inloggning. Inaktivitet 30 min, absolut max 12 h (förslag). Utloggning raderar sessionsraden.
4. **CSRF:** Server actions kontrollerar `Origin` (Next gör detta) + vi lägger en egen Origin/Host-kontroll på route handlers och en double-submit-token på formulär som inte går via server actions.
5. **Rate limiting:** per IP och per e-posthash: magisk länk (5/h), verifiering (10/15 min med exponentiell inbromsning), passkey, alla server actions (generös gräns). Samma svar oavsett om kontot finns ("Om adressen finns får du ett mejl").
6. **Åtkomst:** varje repository-funktion tar `userId` från sessionen, aldrig från input. Varje request kör i en transaktion med `SET LOCAL app.user_id = …` så att RLS slår till även om en fråga glömmer `where`. IDOR-tester i integrationstesterna.
7. **Kryptering:** se 4.3.
8. **DB-roller:** migrator (äger schemat), app (SELECT/INSERT/UPDATE/DELETE på egna tabeller, `NOBYPASSRLS`), readonly (bara aggregat-vyer). Appen ansluter aldrig som superuser.
9. **Hemligheter:** bara env/secrets manager, `.env.example` utan värden, gitleaks i CI och pre-commit.
10. **Loggning/revision:** pino med redaction; revisionslogg för inloggning, misslyckad inloggning, export, radering, samtycke, adminåtgärder.

### 4.2 Admin
Egen roll. Admin-ytan kräver att sessionen är skapad med passkey (inte bara magisk länk) – step-up om inte. Admin-koden har **ingen** import av `crypto/decrypt` och inget repository som returnerar krypterade fält; det kontrolleras med en ESLint-regel (`no-restricted-imports`) och ett test. Statistik läses via `lugnare_readonly`-rollen som bara ser aggregat-vyer.

### 4.3 Kryptering och vad "tekniskt omöjligt" betyder
- Varje användare får en DEK (256 bit). DEK krypteras (wrappas) med en KEK i KMS. Bara wrappad DEK lagras.
- Appen dekrypterar i minnet per request; DEK cachas kort (t.ex. 60 s) i processen.
- `KeyProvider`-interface: `LocalKeyProvider` (KEK från env, för dev/test) och moln-KMS (Azure Key Vault / Scaleway KMS / annat, beroende på hosting).
- Radering: `user_keys`-raden och alla rader tas bort; även om backup finns kan data inte läsas utan DEK, och DEK finns bara wrappad i samma backup – därför roteras/raderas inte KEK, men **backup-retention** dokumenteras (fråga 5).

**Ärlig begränsning:** med serverkryptering kan admin-*rollen i appen* inte läsa data, och den som bara har databasåtkomst kan inte heller. Men den som kontrollerar både produktionsservern och KMS-behörigheten (driftsansvarig) kan i teorin. Att göra det omöjligt även för driften kräver kryptering i klienten med nyckel som bara användaren har (t.ex. passkey-PRF), vilket krockar med magisk länk, export till PDF på servern och återställning om man tappar sin enhet. **Det här är fråga 1.**

## 5. Innehållsmodell

```
content/
  instruments/gad7.sv.json          (status: validated, källa Allgulander/Spitzer 2006)
  instruments/phq9.sv.json          (status: NEEDS_VALIDATION)
  program/week-1.sv.mdx … week-4    (frontmatter: version, reviewedBy, reviewedAt, lessons, tasks)
  exercises/<id>.sv.mdx             (whenHelps, why, how[], evidence, sources[], tool)
  library/books.json, links.json, sources.json
  crisis/lines.sv.json              (nummer + verifiedAt – visas inte om äldre än X dagar utan varning i admin)
```
Zod-schema validerar allt vid build. Ett test failar om publicerat innehåll saknar `reviewedBy`/`reviewedAt`. Opublicerade ändringar görs i admin som `draft` → `in_review` → `published` (fyra-ögon: den som granskar får inte vara den som skrev).

**MDR-markering:** alla texter och kodställen som påverkar regleringsstatus märks med kommentaren `// MDR:` (kod) eller frontmatter `mdrSensitive: true` (innehåll) och listas automatiskt i `docs/legal/MDR.md` av ett script.

## 6. Kärnlogik (rena funktioner, enhetstestade)

- `scoreGad7(answers) → { total, level }`, nivåer 0–4/5–9/10–14/15–21.
- `scorePhq9(answers) → { total, level, item9Positive }`.
- `safety/rules.ts` – varje regel `{ id, version, description, evaluate(ctx) → Finding | null }`:
  - `SR-001` PHQ-9 fråga 9 > 0 → kris direkt + återkommande stödrad på Hem, blockerar inte.
  - `SR-002` GAD-7 ≥ 15 → vårdkontakt i första hand.
  - `SR-003` GAD-7 10–14 eller funktionsfråga ≥ "Mycket" → rekommendera även vårdkontakt.
  - `SR-004` GAD-7 ökar tre mätningar i rad → vårdkontakt.
  - `SR-005` oroexponering: kräver GAD-7 senaste 7 dagarna + varning bekräftad.
- `program/unlock.ts` – vecka n öppen om vecka n-1:s lektioner är lästa **och** `idag ≥ start + 7·(n-1)` dagar.
- `program/gadLock.ts` – GAD-7 öppen om ingen mätning finns eller senaste är ≥ 7 dagar gammal. Uppföljning 1 och 3 mån efter programslut.
- `program/nextStep.ts` – ordning: kris → oläst lektion → veckans GAD-7 → dagens logg → orostid (vecka ≥2) → nästa ogjorda uppgift → klart.
- Tidszon: alla "dagar" räknas i `Europe/Stockholm`, inte serverns zon.

## 7. Milstolpar

Varje milstolpe = egen branch + PR, grön CI innan nästa börjar, små commits.

| # | Innehåll | Klart när |
|---|---|---|
| 1 Grund | Repo, ESLint/Prettier, Vitest, Playwright, CI, Docker Compose (app, Postgres, Mailpit), Drizzle + roller + RLS, säkerhetsheaders, Better Auth (magisk länk + passkey), åldersintyg + art. 9-samtycke, layout + navigering + krisvy | Kan registrera, logga in/ut, samtycka; headers verifierade i test; IDOR-test grönt |
| 2 Kärnan | Kryptering (KeyProvider, envelope), välkomstflöde (4 steg + andning), GAD-7/PHQ-9, regelmotor 100 %, Hem med nästa steg, dagbok, mätningar med låsning och graf | E2E: registrering → välkomstflöde → hem; GAD-7 låses; krisvy vid fråga 9 |
| 3 Programmet | Innehållsmodell, vecka 1–4, upplåsning, återfallsplan, fördjupning, TTS-förberedelse | E2E: en vecka i programmet |
| 4 Övningar | 16 övningar + interaktiva verktyg, ljudspelare med transkription | Alla verktyg sparar krypterat, axe utan fel |
| 5 GDPR + admin | Export JSON + PDF, radering med crypto-shredding, återkalla samtycke, påminnelser (e-post/push, neutral text), admin med passkey-krav | E2E: export och radering |
| 6 Härdning | ASVS L2-genomgång, STRIDE, a11y-granskning, Lighthouse ≥90, juridiska utkast, runbook, "kvar före lansering" | Alla dokument klara, CI grön |

## 8. Avvikelser mellan underlagen (och hur jag tolkar dem)

| Fråga | Prompt | Andra underlag | Min tolkning |
|---|---|---|---|
| Upplåsning av vecka | Lektioner lästa + 7 dagar | Genomgång: ≥5 dagar + veckans övning loggad | Prompten gäller (7 dagar, lektioner lästa) |
| De 16 övningarna | "Alla från ovningar.md" | ovningar.md: 16 inkl. *Konkret tänkande*, ingen separat *Snabbavslappning*. Prototypen: 16 inkl. *Snabbavslappning*, utan *Konkret tänkande* | Båda tas med: 17 övningar (D-013) |
| PSWQ | Nämns inte | Genomgången föreslår PSWQ vid start/slut | Villkorat: `NEEDS_VALIDATION` tills svensk version och licens är kontrollerade (D-014) |
| Lagring | Server, krypterat | Prototypen: "sparas bara i webbläsaren" | Prototyptexten skrivs om |
| Krisnummer | 112, 1177, 90101, 90390 | ovningar.md: "kontrollera före lansering" | Läggs i innehållsfil med `verifiedAt`, på listan "före lansering" |
| Konkret: PHQ-9-uppföljning | Efter vecka 4 | Genomgång: + PSWQ | Bara PHQ-9 |

## 9. Öppna frågor – behöver ditt beslut

Se svaret i chatten; besluten förs in i `DECISIONS.md` när de är tagna.
