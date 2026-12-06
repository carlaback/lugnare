# Beslutslogg

Format: id, status (föreslaget / beslutat / ersatt), vad, varför, alternativ som valdes bort.
Beslut märkta **föreslaget** väntar på godkännande.

---

## D-001 Next.js-monolit med server actions — föreslaget
**Val:** En Next.js-app (App Router, Node-runtime) med server actions för mutationer och route handlers för export, passkey-ceremonier och hälsokontroll.
**Varför:** Kraven pekar ut stacken; en driftsenhet ger färre ytor att säkra; server components gör att dekrypterad hälsodata renderas på servern i stället för att skickas som JSON-API.
**Bortvalt:** SPA + separat API (fler ytor, CORS, token-hantering), Remix/SvelteKit (ej i kraven).

## D-002 Drizzle ORM — föreslaget
**Val:** Drizzle + drizzle-kit med SQL-migrationer i repot.
**Varför:** RLS-policies, roller och `SET LOCAL app.user_id` skrivs närmast SQL; Drizzle döljer inte SQL och har litet runtime-beroende.
**Bortvalt:** Prisma (RLS kräver workarounds med `$extends`/raw SQL, tyngre motor-binär).

## D-003 Better Auth — föreslaget
**Val:** Better Auth med magic link-, passkey- och (för admin) 2FA-stöd, sessioner i Postgres.
**Varför:** Passkeys och magisk länk är förstklassiga plugins; sessioner i DB med server-side invalidering; går att bygga en BankID-provider (OIDC via Criipto/Signicat/Freja) som "generic OAuth"-plugin bakom vårt eget `IdentityProvider`-adapterlager.
**Bortvalt:** Auth.js v5 (passkey-stöd märkt experimentellt, sessionsrotation mindre styrbar), egen implementation (mer kod att granska).

## D-004 Envelope encryption på applikationsnivå — föreslaget, beror på fråga 1
**Val:** AES-256-GCM per fält med användarens DEK; DEK wrappad av KEK i KMS; `KeyProvider`-interface med lokal implementation för dev/test.
**Varför:** Kravet; möjliggör crypto-shredding; testbart utan moln.
**Bortvalt (preliminärt):** pgcrypto i databasen (nyckeln måste skickas till DB:n och syns i loggar/`pg_stat_statements`), klientkryptering E2E (krockar med magisk länk, server-PDF och återställning – se PLAN 4.3).

## D-005 Postgres RLS som andra lager — föreslaget
**Val:** RLS på alla användartabeller, `FORCE ROW LEVEL SECURITY`, appens roll `NOBYPASSRLS`, varje request i transaktion med `SET LOCAL app.user_id`.
**Varför:** Kravet; skyddar mot glömda `where`-villkor.
**Bortvalt:** Bara applikationsfilter (ett lager), en DB-roll per användare (opraktiskt).

## D-006 Självhostat typsnitt — föreslaget
**Val:** Nunito via `next/font/local` (OFL-licens), ingen request till Google Fonts.
**Varför:** Google Fonts skickar besökarens IP till Google (tredjelandsöverföring, jfr LG München 2022) och kräver CSP-undantag.

## D-007 Tidszon Europe/Stockholm för all dagslogik — föreslaget
**Varför:** "7 dagar", "dagens logg" och "orostid" ska följa användarens kalenderdag, inte serverns UTC.
**Senare:** användarvald tidszon om appen används utomlands.

## D-008 Ingen hälsodata i service worker-cache — föreslaget
**Val:** SW cachar bara statiska resurser och publicerade lektioner (offentligt innehåll). Sidor och svar som innehåller användardata får `Cache-Control: no-store` och undantas explicit.
**Varför:** Kravet "ingen hälsodata cachas okrypterat i webbläsaren". Dagbok offline ingår därför inte i v1.

## D-009 Prompten går före övriga underlag — beslutat (enligt uppdraget)
Där prototyp, ovningar.md eller genomgang.md avviker från kraven gäller kraven. Avvikelserna listas i PLAN.md avsnitt 8.

## D-010 Val av genomgang.md — föreslaget
I Downloads fanns fem versioner av genomgången. Jag har lagt den senaste och längsta, version "(4)" från 19:50, som `docs/reference/genomgang.md`. Säg till om det är fel fil.
