# Lugnare – plan

Underlag: `docs/reference/PROMPT_claude_code.md` (kraven, uppdaterad 2026-12-07 med profil, teman och låg ork), `TILLAGG_profil_och_lag_ork.md`, `prototyp.html`, `ovningar.md` och `genomgang.md`. Där underlagen säger olika saker gäller kraven i prompten (avsnitt 9).

Beslut och skäl står i [DECISIONS.md](DECISIONS.md). Den här filen beskriver hur appen är byggd och vad som återstår.

---

## 1. Grundprinciper

1. **Säkerhet och integritet först.** Hälsouppgifter krypteras på fältnivå, varje fråga avgränsas till inloggad användare och RLS är ett andra skyddslager.
2. **Verktyg, aldrig diagnos.** Appen ställer inga diagnoser, sätter inga etiketter och väljer aldrig tema åt användaren. Skattningar visas som "så har du mått". Nivågränserna används bara internt och i säkerhetsreglerna (D-024).
3. **Låg ork är ett krav.** En fråga eller ett beslut per skärm i välkomstflödet, "Kort sagt" först, uppläsning, högst tre huvudval per skärm och att appen kommer ihåg var man slutade (avsnitt 6).
4. **Självhjälp, inte vård.** Formuleringar som påverkar MDR-bedömningen märks med `MDR:` i koden och listas i `docs/legal/MDR.md`.

## 2. Arkitektur

```
Webbläsare (PWA)
  │  https, strikt CSP (script-src 'self'), sessionskaka HttpOnly + SameSite=Lax
  ▼
nginx (frontend/)      Vite-bygget som statiska filer, säkerhetsheaders, /api vidare
  ▼
FastAPI (backend/)     inloggning, sessioner, CSRF, rate limiting, samtycke, profil,
  │                    skattningar, säkerhetsregler, dagbok, program, revisionslogg
  │  krypterar och dekrypterar fält i minnet med användarens nyckel (DEK)
  ├────────────► KMS   huvudnyckel (KEK) som bara wrappar DEK. Lokalt: nyckel i env.
  ▼
PostgreSQL 16          schema auth (bara inloggningskoden), schema app (alltid RLS)
```

| Område | Val |
|---|---|
| Frontend | Vite, React 19, TypeScript strict, React Router, TanStack Query, Tailwind v4, Zod för alla API-svar |
| Backend | FastAPI, SQLAlchemy 2 (async), Alembic med SQL-migrationer, Pydantic, py_webauthn, `cryptography` |
| Databas | PostgreSQL 16, roller `migrator`, `auth`, `app` och `readonly` (D-018) |
| Tester | pytest mot riktig Postgres, Vitest + Testing Library, Playwright + axe på mobil och desktop |
| CI | GitHub Actions, CodeQL, gitleaks, Dependabot, pip-audit, npm audit |

Varför den här stacken: D-016. Varför rate limiting i Postgres: D-021.

## 3. Innehåll är data

```
content/
  legal/samtycke.sv.json            samtyckestext med version (UTKAST)
  crisis/lines.sv.json              krisnummer med källa och verifiedAt
  themes/themes.sv.json             de fem temana, vilket som har program
  instruments/gad7.sv.json          GAD-7 (Allgulander), status validated
  instruments/phq9.sv.json          PHQ-9, status NEEDS_VALIDATION (fråga 9 kontrollerad)
  program/worry.sv.json             programmet för temat worry: veckor, lektioner, uppgifter
  lessons/<nyckel>.sv.json          en lektion: Kort sagt, kort, Läs mer, reviewedBy/reviewedAt
  exercises/…                       milstolpe 4
```

- Både backend och frontend läser samma filer. Frontend bygger in dem, så att lektioner och krisvyn fungerar offline.
- Ingen rå HTML i innehållet. Lektioner består av typade block (stycke, rubrik, notis, lista).
- Varje fil har `version`. Lektioner har `reviewedBy` och `reviewedAt`. Ett test kontrollerar schemat.
- **Språktest:** ett test söker efter förbjudna ord (`diagnos`, `behandling`, `symtom`, `patient`, `du har GAD`, `din ångesttyp`) i `content/` och i UI-texterna. Undantag: block märkta `readMore` eller `care` och juridiska texter, där "behandling av personuppgifter" är en term i GDPR (D-024).

## 4. Datamodell

🔒 = krypterat med användarens DEK. Allt i `app` har RLS: `user_id = app.current_user_id()`.

| Tabell | Fält |
|---|---|
| `auth.users`, `auth.sessions`, `auth.magic_links`, `auth.passkeys`, `auth.webauthn_challenges`, `auth.rate_limits` | Milstolpe 1 |
| `app.consents` | append-only: kind (`age_18`, `health_data_art9`), action, text_version, created_at |
| `app.audit_log` | insert-only, pseudonymt id, inga hälsodata |
| `app.user_keys` | user_id, kek_id, wrapped_dek, created_at. **Raderas vid kontoradering (crypto-shredding).** |
| `app.profiles` | user_id, payload 🔒 `{name, themes, goal}`, onboarded_at, program_started_at, updated_at |
| `app.settings` | user_id, text_size (0–2), reduced_motion, high_contrast, one_thing_mode (`auto`/`on`/`off`), intro_hidden, worry_time, exposure_warning_ack_at |
| `app.assessments` | id, user_id, instrument (`gad7`/`phq9`), context (`onboarding`/`weekly`/`followup`), taken_at, payload 🔒 `{answers, function}` |
| `app.journal_entries` | id, user_id, created_at, updated_at, postponed, payload 🔒 `{intensity, topic, kind, action}` |
| `app.lesson_progress` | user_id, lesson_key, position, completed_at, content_version |
| `app.task_progress` | user_id, task_key, done_at |
| `app.drafts` | user_id, key, payload 🔒, updated_at — påbörjade formulär (D-030) |
| `app.relapse_plans` | user_id, payload 🔒 `{signs, tools, actions}`, updated_at — Din plan framåt |
| `app.exercise_entries` | id, user_id, exercise_key (`problem`/`osakerhet`/`exponering`), created_at, updated_at, payload 🔒 (D-033) |
| `app.exercise_logs` | id, user_id, exercise_key, created_at, duration_s |

Teman ligger krypterade i profilen, eftersom valet "Plötsliga ångestattacker" i sig säger något om hälsan. Instrument och datum ligger i klartext, eftersom låsningen av GAD-7 behöver dem och de inte avslöjar svaren.

Det finns ingen tabell för säkerhetshändelser. Reglerna räknas fram ur de dekrypterade skattningarna vid varje anrop, så att ett regel-id i klartext inte avslöjar till exempel ett svar på PHQ-9 fråga 9 (D-028).

## 5. Säkerhet

### 5.1 Lager (milstolpe 1, oförändrat)
- https, HSTS, strikt CSP utan inline-skript, COOP, CORP, Permissions-Policy.
- Sessioner på servern: 30 min inaktivitet, högst 12 h, rotation vid inloggning, `__Host-`-kaka på https.
- Origin-kontroll och CSRF-token bunden till sessionen.
- Rate limiting per IP och hashad e-post, med inbromsning. Inga svar som avslöjar om ett konto finns.
- Separata databasroller, `FORCE ROW LEVEL SECURITY`, revisionslogg som appen bara kan skriva till.

### 5.2 Fältkryptering (D-027)
- Varje användare får en slumpad DEK på 256 bitar när den behövs första gången.
- DEK wrappas av en `KeyProvider`. Lokalt och i test: `LocalKeyProvider` med KEK i miljövariabeln `LOCAL_KEK`. I staging och produktion vägrar appen starta med den lokala providern. Molnleverantörens KMS kopplas in när hosting är vald (D-011).
- Fält krypteras med AES-256-GCM. Formatet är `version (1 byte) | nonce (12) | chiffertext + tagg`.
- Associerad data (AAD) binder chiffertexten till tabell, användare och rad. En krypterad dagbokspost kan därför inte flyttas till en annan rad eller användare utan att dekrypteringen misslyckas.
- DEK cachas i processens minne i högst 60 sekunder och rensas vid radering.
- **Ärlig begränsning:** admin-rollen i appen och den som bara har databasen kan inte läsa data. Den som har både produktionsservern och KMS-behörighet kan i teorin. Det dokumenteras i `docs/SECURITY.md` (milstolpe 6).

### 5.3 Admin (milstolpe 5)
Egen roll med passkey som krav. Admin-koden får inte importera krypteringsmodulen, vilket ett test kontrollerar. Statistik bygger bara på användningsdata.

## 6. Låg ork

| Krav | Så byggs det |
|---|---|
| En fråga per skärm | Välkomstflödet och GAD-7/PHQ-9 visar en fråga i taget. Ett svar tar användaren vidare direkt. |
| Kort sagt först | Varje lektion börjar med "Kort sagt" (högst tre meningar, kontrolleras i test). Sedan kort med en tanke var. "Läs mer" är hopfällt. |
| Lyssna | Uppläsningsknapp på varje lektion och övning, med Web Speech API och svensk röst. Knappen syns inte om webbläsaren saknar svensk röst. Komponenten tar också en ljudfil, för inspelningar senare (D-031). |
| Bara en sak idag | `one_thing_mode`: `auto` betyder på de första 7 dagarna. Hem visar då bara hälsning, nästa steg och Akut hjälp. Resten ligger bakom "Visa mer" (D-029). |
| Få val | Högst tre huvudval per skärm, ett tydligt primärt. |
| Fortsätt där du slutade | Läsposition i lektioner och påbörjade formulär sparas krypterat på servern. Timerns starttid sparas lokalt, eftersom den inte är hälsodata (D-030). |
| Läsbarhet | Textstorlek i tre steg, minskad rörelse och högkontrast, sparade på kontot och satta som attribut på `<html>`. |
| Mikrotexter | Knappar säger vad som händer, du-tilltal, inga dubbla negationer. |
| Test | E2E: dagens nästa steg nås med högst tre tryck från Hem. |

## 7. Kärnlogik (rena funktioner, enhetstestade)

Ligger i `backend/src/lugnare_api/core/` och `backend/src/lugnare_api/safety/`. Alla datum räknas i `Europe/Stockholm`.

- `scoring`: GAD-7 (0–21, band 0–3 vid 5/10/15) och PHQ-9 (0–27). Banden används för grafens zoner, texten "så har du mått" och säkerhetsreglerna, aldrig som etikett.
- `safety` (100 % täckning i CI, varje regel har id, version, beskrivning och tester):
  - `SR-001` PHQ-9 fråga 9 > 0: krisvyn direkt och en återkommande stödrad på Hem. Blockerar inte appen.
  - `SR-002` GAD-7 ≥ 15: rekommendera vårdkontakt i första hand.
  - `SR-003` GAD-7 10–14, eller funktionsfrågan Mycket eller Påtagligt störande: rekommendera även vårdkontakt.
  - `SR-004` GAD-7 ökar tre mätningar i rad: rekommendera vårdkontakt.
  - `SR-005` oroexponering: varning först, och en GAD-7 från de senaste 7 dagarna krävs.
- `program`: veckan öppnas när föregående veckas lektioner är lästa och `7·(n−1)` dagar har gått sedan start.
- `measurements`: GAD-7 öppen om ingen mätning finns eller den senaste är minst 7 dagar gammal. PHQ-9 vid start och efter vecka 4. Uppföljning 1 och 3 månader efter programmet.
- `next_step`: krisstöd → oläst lektion → veckans GAD-7 → dagens logg → orostiden (från vecka 2) → nästa ogjorda uppgift → klart för idag. Lektioner och uppgifter ingår bara om användaren valt ett tema med program.

## 8. Milstolpar

| # | Innehåll | Status |
|---|---|---|
| 1 Grund | Repo, CI, Docker, databas med RLS, magisk länk + passkeys, samtycke, layout, krisvy | Klar, PR #1 |
| 2 Kärnan | Fältkryptering, profil och teman, välkomstflöde med GAD-7 och PHQ-9 (en fråga per skärm), andning dag 1, lektionsformatet med Kort sagt och uppläsning (vecka 1), Bara en sak idag, läsbarhetsinställningar, säkerhetsregler, Hem med nästa steg, dagbok, mätningar med låsning och graf, språktest | Klar, PR #4 |
| 3 Programmet | Lektioner vecka 2–4, uppgifter, upplåsning i UI, återfallsplan (`app.relapse_plans`, krypterad) | Klar, PR #13 |
| 4 Övningar | 17 övningar med interaktiva verktyg, taggade med teman, ljudspelare med transkription | Klar, PR #24 |
| 5 GDPR och admin | Export JSON och PDF, radering med crypto-shredding, påminnelser, admin med passkey | Klar |
| 6 Härdning | ASVS L2, STRIDE, tillgänglighet, prestanda, juridiska utkast, runbook | |

**Klart för milstolpe 2:** e2e från registrering via välkomstflödet till Hem, GAD-7 låses, krisvyn öppnas vid PHQ-9 fråga 9 > 0, dagboken sparar och tar bort, nästa steg nås med högst tre tryck, IDOR-test och krypteringstest gröna.

## 9. Avvikelser mellan underlagen

| Fråga | Prompt | Andra underlag | Tolkning |
|---|---|---|---|
| 18+ | Kryssruta i profilen | Milstolpe 1 har den i samtyckessteget | Kryssrutan ligger kvar i samtyckessteget, före all hälsodata, och visas i profilen (D-026) |
| Välkomstflöde | 6 steg, en fråga per skärm | Prototypen: allt på en sida, etiketter som "Måttlig ångest" | Prompten gäller. Inga etiketter. |
| Lektionstext | "Kort sagt" + kort, inga diagnosord utanför Läs mer | Prototypen: löptext, "Oro, ångest och GAD" | Lektionerna skrivs om i kortformat |
| Upplåsning | Lektioner lästa + 7 dagar | Genomgång: ≥ 5 dagar + övning | Prompten gäller |
| Övningar | 16 | ovningar.md och prototypen har olika uppsättningar | 17 (D-013) |
| PSWQ | Nämns inte | Genomgången föreslår | Inte i v1 (D-014) |
| Lagring | Server, krypterat | Prototypen: bara i webbläsaren | Prototypens text skrivs om |
