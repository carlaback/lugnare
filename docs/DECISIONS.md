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

## D-004 Envelope encryption på applikationsnivå — ersatt av beslut nedan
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

---

## Beslut 2026-12-06 (svar på öppna frågor)

## D-004 Envelope encryption på applikationsnivå — **beslutat**
Svar på fråga 1: "best practice". Det tolkar jag som serverkryptering med separerade behörigheter, inte kryptering i webbläsaren:
- Fältkryptering (AES-256-GCM) med en DEK per användare. DEK:n wrappas av en KEK i en hanterad KMS. KEK:n lämnar aldrig KMS:en.
- Bara appens runtime-identitet får anropa `decrypt` i KMS:en. Admin-konton, databasroller och CI har inte den behörigheten.
- Admin-koden kan inte importera dekrypteringsmodulen. Det kontrolleras av en lint-regel och ett test.
- Alla KMS-anrop loggas hos KMS-leverantören. Larm vid ovanlig volym.
- Begränsningen skrivs ut öppet i THREAT_MODEL.md: den som kontrollerar både produktionsmiljön och KMS-behörigheten kan i teorin läsa data. Det motverkas med separerade roller (ingen enskild person har båda), revisionslogg och rutiner.
**Bortvalt:** kryptering i webbläsaren (E2E). Den krockar med magisk länk och PDF-export, och användaren förlorar sin data om enheten försvinner. Det kan bli aktuellt igen som tillval i en senare version.

## D-011 Hosting — **skjuts upp**, Fly.io är kandidat
Svar på fråga 2. Koden byggs så att den inte är bunden till en leverantör: en Docker-image, en `KeyProvider` för KMS och en vanlig Postgres-anslutningssträng.
Att utreda innan Fly.io väljs (finns i `docs/research/`):
- Fly.io är ett amerikanskt bolag. Data kan ligga i EU-regioner (t.ex. `arn` Stockholm, `fra`, `ams`), men leverantören omfattas av amerikansk lag (CLOUD Act). Det kräver DPA, överföringsgrund (SCC eller EU–US Data Privacy Framework) och en bedömning i DPIA:n. Kravet "all drift inom EU/EES" behöver därför tolkas av jurist.
- Fly.io har ingen egen KMS. Då behövs en extern KMS i EU, till exempel Scaleway Key Manager, AWS KMS `eu-north-1` eller Azure Key Vault Sweden Central.
- Om hanterad Postgres finns i en EU-region, och vad den kostar och hur backup fungerar.
- Lokalt och i CI används `LocalKeyProvider` och Postgres i Docker, så frågan blockerar inte milstolpe 1–4.

## D-012 Utskick av e-post — **skjuts upp**
Svar på fråga 3: appen måste skicka mejl, i första hand de magiska inloggningslänkarna och sedan frivilliga påminnelser. Det kräver en leverantör av transaktionsmejl och en avsändardomän med SPF, DKIM och DMARC.
- Lokalt fångar Mailpit alla mejl, så inget skickas på riktigt. Det blockerar inte utvecklingen.
- Kandidater i EU: Scaleway Transactional Email (Frankrike), Brevo (Frankrike) och Mailjet (Frankrike). Beslutas tillsammans med hosting och domän.
- Koden skickar via ett `Mailer`-interface (SMTP), så att leverantören kan bytas.

## D-013 Övningsbiblioteket: 17 övningar — **beslutat**
Svar på fråga 4: ta med båda om underlaget håller. Det gör det, enligt `ovningar.md`:
- **Snabbavslappning** är steg 5 i tillämpad avslappning (Öst). Evidensen är stark som del av metoden och svag som fristående övning, och kortet säger det.
- **Konkret tänkande** har måttlig evidens (Watkins, *concreteness training*), men främst vid depression och grubbel. Kortet märks som komplement och inte som kärnövning vid GAD.
Biblioteket får därmed 17 övningar i stället för 16. Källorna verifieras ytterligare enligt `docs/research/`.

## D-014 PSWQ — **föreslaget**, villkorat
PSWQ (Penn State Worry Questionnaire, Meyer m.fl. 1990, 16 frågor) mäter oro direkt och används vid start och efter vecka 4. Den behandlas som PHQ-9: innehållsfilen märks `NEEDS_VALIDATION` tills den svenska versionen och licensen för kommersiell digital användning är kontrollerade. Den byggs inte in förrän det är klart och visas inte för användare innan dess.

## D-015 Standardval för fråga 5–10 — **beslutat** (kan ändras)
- Backup: krypterad, 30 dagars retention, återställning testas varje kvartal.
- Felrapportering: Sentry i EU-region bakom en feature flag. Den är avstängd tills konto och DPA finns.
- Admin-statistik: bara användningsdata (aktiva användare, lästa lektioner, avklarade veckor). Inga skattningspoäng.
- GitHub `carlaback/lugnare`, Dependabot (inbyggt, inget extra konto).
- Session: 30 minuters inaktivitet, högst 12 timmar totalt.
- Krisnummer: kontrolleras via research-prompten och läggs i innehållsfil med `verifiedAt`.

## D-016 Ny stack: Vite + React och FastAPI — **beslutat** 2026-12-06
Ersätter D-001 (Next.js), D-002 (Drizzle) och D-003 (Better Auth). Projektägaren kan React och Python.
- Frontend: Vite, React och TypeScript som statisk SPA. Utan inline-skript räcker CSP `script-src 'self'`, vilket är striktare än en nonce.
- Backend: FastAPI, SQLAlchemy 2 och Alembic. Migrationerna skrivs i SQL för roller och RLS. `alembic check` kontrollerar att modellerna stämmer med databasen.
- Inloggningen byggs själv på välgranskade bibliotek (py_webauthn). Därför har den egna tester för engångslänkar, rotation, timeout och CSRF.

## D-018 Separata databasroller för inloggning och app — **beslutat**
Inloggningskoden (`lugnare_auth`) når bara schemat `auth`. Resten av API:t (`lugnare_app`) når `app` genom RLS och bara sin egen rad i `auth.users`. En bugg i appkoden kan alltså inte läsa sessioner eller passkeys. Ägarrollen omfattas av `FORCE ROW LEVEL SECURITY` och kan inte heller läsa användardata.

---

## Beslut 2026-12-07 (efter research, se docs/research/SAMMANSTALLNING.md)

## D-013 Övningsbiblioteket — **uppdaterat**
- **Konkret tänkande:** evidensnivån sänks till *Begränsad* vid GAD, eftersom det saknas publicerad RCT. Övningen visas som komplement och kortet påstår inte att den har stöd vid GAD.
- **Snabbavslappning:** visas som steg 5 i trappan för tillämpad avslappning. Kortet anger att stödet gäller hela metoden. Den finns kvar under "Jobbigt just nu".
- Antalet övningar är fortfarande 17.

## D-014 PSWQ — **ingår inte i v1**
Det finns ingen publicerad svensk validering, licensuppgiften bygger bara på andrahandskällor, och rättigheterna till den svenska översättningen är oklara. Kan tas med senare om skriftligt tillstånd finns.

## D-019 PHQ-9 med officiell text — **beslutat**
Texten hämtas från den officiella svenska versionen från PHQ Screeners (Pfizer). Där står att inget tillstånd krävs. Fråga 9 är kontrollerad mot två källor och ersätter prototypens formulering. Fråga 1–8 behåller `NEEDS_VALIDATION` tills de är kontrollerade ord för ord.

## D-020 Krisnummer i innehållsfil — **beslutat**
`content/crisis/lines.sv.json` innehåller 112, 1177, Mind Självmordslinjen 90101, Hjälplinjen 90390, Jourhavande medmänniska och Jourhavande präst, med källa och `verifiedAt` per linje. Ångestförbundet ligger under "Mer stöd". Krisvyn fungerar utan inloggning och utan nätverk, eftersom filen byggs in i frontend.

## D-011 Hosting — **rekommendation: Scaleway**, väntar på beslut
Fly.io saknar Managed Postgres i Stockholm. Där ligger kontrollplan och secrets i USA, volymsnapshots i us-east-1, kundhanterade nycklar saknas och det finns inget avtal om behandling enbart i EU. Scaleway har hanterad Postgres, Key Manager och transaktionsmejl inom EU hos ett EU-bolag. Region: Paris eller Amsterdam. Koden är fortfarande inte bunden till någon leverantör.

## D-012 E-post — **rekommendation: Scaleway TEM**, väntar på beslut
Bara region Paris, inga underbiträden utanför EU, omkring €1,20 i månaden för 5 000 mejl.

## D-021 Rate limiting i Postgres — **beslutat**
Fasta tidsfönster i `auth.rate_limits`, delat mellan alla API-instanser. Det räcker för den trafik appen väntas ha och kräver ingen extra tjänst. Byt till Redis om det blir en flaskhals. `RATE_LIMIT_MULTIPLIER` höjer gränserna i e2e-tester och är låst till 1 i staging och produktion.

## D-022 Accentfärgen mörkare än i prototypen — **beslutat**
Prototypens `#e07a4f` ger kontrasten 3,0:1 mot vit text och klarar inte WCAG AA. I ljust läge används `#b5501f` (5,1:1). Mörkt läge är oförändrat. axe kontrollerar kontrasten i e2e.

## D-023 Lokala portar — **beslutat**
Postgres använder 5433 och API:t 8010 lokalt, eftersom 5432 och 8000 redan används av andra projekt på utvecklingsdatorn.

---

## Beslut 2026-12-07 (tillägg om profil, teman och låg ork)

## D-024 Verktyg, aldrig diagnos — **beslutat**
Appen ställer inga diagnoser och sätter inga etiketter. Skattningar visas som "så har du mått", med poäng och graf. Banden 0–4, 5–9, 10–14 och 15–21 används bara för grafens zoner, för att välja en mening om hur mycket plats oron tagit och i säkerhetsreglerna.
- Ett test söker efter förbjudna ord i `content/` och i UI-texterna.
- Undantag: block märkta `readMore` eller `care` och de juridiska texterna. I GDPR är "behandling av personuppgifter" en term, och den kan inte bytas ut i samtyckestexten.
- *Avstod från:* en lintregel i oxlint. Den kan inte läsa JSON-innehållet, så ett test som läser båda är enklare.

## D-025 Teman — **beslutat**
De fem temana ligger i `content/themes/themes.sv.json` med nyckel, text och om de har ett program. Bara `worry` har program i v1. Användaren väljer själv, och appen föreslår aldrig ett tema utifrån svar. Valda teman lagras krypterade i profilen, eftersom valet i sig säger något om hälsan. Datamodellen är tema → program → veckor → lektioner och uppgifter, så ett nytt tema kräver bara nya innehållsfiler.

## D-026 18+ ligger kvar i samtyckessteget — **beslutat**
Tillägget placerar kryssrutan "18 år eller äldre" i profilen. Den måste vara ikryssad innan appen tar emot hälsodata, och samtyckessteget kommer före välkomstflödet. Därför ligger kryssrutan kvar där, sparas append-only som `age_18` och visas i profilen. Steg 2 i välkomstflödet frågar då bara efter namn. Ingen exakt ålder frågas efter.

## D-027 Fältkryptering — **beslutat**
Genomför D-004 (Best practice):
- En DEK per användare (AES-256), wrappad av en KEK genom ett `KeyProvider`-interface.
- AES-256-GCM med AAD som binder chiffertexten till tabell, användare och rad.
- Känsliga fält läggs i ett krypterat JSON-fält, `payload`, per rad. Klartext finns bara för det logiken behöver utan att dekryptera: datum, instrument, `postponed` och status för lektioner och uppgifter.
- `LocalKeyProvider` med KEK i env används bara i development och test. Appen startar inte i staging eller produktion utan en riktig KMS. Den kopplas in när hosting är vald.
- *Avstod från:* `pgcrypto`, eftersom nyckeln då skickas till databasen i varje fråga. Kryptering per kolumn är också bortvald: den ger fler nonce och större tabeller utan någon säkerhetsvinst.

## D-028 Ingen tabell för säkerhetshändelser — **beslutat**
Ändrar planen från milstolpe 1. Ett regel-id som `SR-001` i klartext skulle avslöja ett svar på PHQ-9 fråga 9. Reglerna räknas i stället fram ur de dekrypterade skattningarna vid varje anrop. Det är billigt, eftersom en användare har några tiotal skattningar.

## D-029 Bara en sak idag — **beslutat**
Inställningen har tre lägen: `auto`, `on` och `off`. `auto` är standard och betyder på de första 7 dagarna efter start, alltså vecka 1. Hem visar då bara hälsning, nästa steg och Akut hjälp, och resten ligger bakom "Visa mer".

## D-030 Påbörjade formulär sparas på servern — **beslutat**
Kraven säger både "spara påbörjade formulär" och "ingen hälsodata okrypterad i webbläsaren". Utkast sparas därför krypterade i `app.drafts` och raderas när formuläret skickas. Läsposition sparas i `lesson_progress`. Lokalt i webbläsaren sparas bara sådant som inte är hälsodata: när en timer startade och läsbarhetsinställningarna, så att sidan inte blinkar vid start.

## D-031 Uppläsning med Web Speech API — **beslutat**
Uppläsningen använder webbläsarens talsyntes med en svensk röst (`sv-SE`). Finns ingen svensk röst visas inte knappen, eftersom en engelsk röst som läser svenska är svår att förstå. Komponenten tar också en ljudfil med transkription, för inspelningar senare. Ljud med avstängd skärm fungerar bara med ljudfiler, inte med talsyntes. Det står i README.

## D-032 Lektioner som typade block i JSON — **beslutat**
Prompten tillåter MDX eller JSON. JSON valdes: ingen kod i innehållet, ingen rå HTML, och både Python och TypeScript kan validera samma schema. Varje lektion har `summary` ("Kort sagt", högst tre meningar), `cards` (en tanke per kort) och `readMore`.

---

## Beslut 2026-12-13 (milstolpe 4, övningarna)

## D-033 Övningarnas poster i en tabell — **beslutat**
Problemlösning, osäkerhetsexperiment och skriven oroexponering sparas i `app.exercise_entries` med ett krypterat `payload` per rad. Servern validerar innehållet med ett Pydantic-schema per övning. Sortering och uppskjuten oro sparas i dagboken, eftersom de är dagboksrader med en sort. Orostid och timer-övningar sparas bara som tid i `exercise_logs`.
*Avstod från:* en tabell per övning. Det ger fler migrationer och fler RLS-policyer för samma sak.

## D-034 Spärren för skriven oroexponering gäller på servern — **beslutat**
SR-005 kontrolleras när en ny exponering sparas. Varningen bekräftas en gång och sparas som `exposure_warning_ack_at` i inställningarna, eftersom den gäller användaren och inte en enskild post. En GAD-7 från de senaste 7 dagarna krävs varje gång. Frontend visar samma sak, men det är servern som stoppar.

## D-035 Övningarnas teman — **föreslaget**, ska granskas
Varje övning är taggad med de teman den passar för. Taggningen bygger på vad övningen riktar sig mot i `ovningar.md`. Den ska granskas av psykolog innan lansering, särskilt för temana utan program. Övningarna filtreras efter valda teman, men alla går att visa med "Visa alla".

---

## Beslut 2026-12-15 (milstolpe 5, GDPR och admin)

D-036 är reserverat för uppläsningen med inspelad röst, som ligger på en egen gren.

## D-037 PDF genom webbläsarens utskrift — **beslutat**
Prompten kräver export som PDF. Appen har en utskriftsvy (`/konto/utskrift`) med samma data som JSON-exporten och en knapp för "Skriv ut eller spara som PDF". Alla moderna webbläsare kan spara som PDF i utskriftsrutan. Skälen:
- Ingen PDF med hälsodata skapas eller mellanlagras på servern.
- Inget nytt beroende för PDF-generering i backend, alltså mindre att granska och uppdatera.
- Vyn är vanlig HTML och går därför att läsa med skärmläsare och förstora.

Nackdelen är att PDF:en ser lite olika ut beroende på webbläsare. Om en enhetlig fil behövs, till exempel för att skicka till en behandlare, kan en serverbyggd PDF läggas till senare.

## D-038 Radering med crypto-shredding — **beslutat**
`DELETE /api/me` raderar först användarens datanyckel i en egen transaktion och glömmer den i processens cache. Sedan tas kontot bort, och alla rader i `auth` och `app` följer med via `ON DELETE CASCADE`. Ett integrationstest stoppar raderingen mellan stegen och visar att den kvarvarande datan inte går att läsa och att användaren kan radera klart.

- Ingen frist. Bekräftelsen är en kryssruta och en knapp, utan att skriva något.
- Export och radering kräver inget samtycke, så den som har återkallat samtycket kan ändå ta ut och radera sin data.
- **Säkerhetskopior:** den wrappade nyckeln finns i samma databas och därmed i säkerhetskopiorna. Den som har både en säkerhetskopia och KMS-behörighet kan alltså läsa raderad data tills kopian är borta. Därför lovar appen att kopiorna sparas i högst 30 dagar. Det ska gälla hos den hosting som väljs (D-011). Starkare skydd, till exempel nycklar i en separat tjänst eller en nyckel per användare i KMS, kan läggas till om DPIA:n kräver det.
- Revisionsloggen behåller händelsen `account.deleted` med en pseudonym, inte e-postadressen.

## D-039 Påminnelser per mejl, inte web push — **beslutat**
Påminnelser är avstängda tills användaren slår på dem. Mejlet säger bara "Dags för din stund i Lugnare" och en länk till Hem. Det nämner aldrig hälsa, mående, program eller övningar, eftersom mejl kan läsas av andra och visas på låsskärmen. Ett test kontrollerar texten.

- Inställningen ligger i `auth.reminders`, eftersom utskicket behöver e-postadressen och bara inloggningsrollen når den.
- En egen process (`python -m lugnare_api.reminders`) skickar en gång i minuten, högst ett mejl per dag och bara inom en timme efter vald tid. `FOR UPDATE SKIP LOCKED` gör att flera processer inte skickar dubbelt.
- När samtycket återkallas stängs påminnelserna av.
- **Web push** väntar. Det kräver en service worker och VAPID-nycklar, och på iOS fungerar det bara för en installerad PWA. Det tas upp när PWA-delen byggs.

## D-040 Admin kan inte läsa användardata — **beslutat**
Prompten kräver att det ska vara tekniskt omöjligt för admin att läsa dagbok, skattningar och fritext, inte bara förbjudet. Det uppfylls på tre nivåer:
1. **Kod:** adminpaketet (`backend/src/lugnare_api/admin/`) importerar inte krypteringsmodulen. Ett test laddar paketet i en ny process och kontrollerar att `lugnare_api.crypto` och `cryptography` aldrig laddas, inte ens indirekt.
2. **Databas:** statistiken läses med rollen `lugnare_readonly`. Den får se datum, nycklar och status, men saknar behörighet till kolumnerna `payload`, `wrapped_dek` och `email`. Ett test visar att en direkt fråga mot dem nekas.
3. **Utdata:** bara antal, och grupper med färre än fem visas som "färre än 5".

Admin kräver rollen `admin` och en session som loggades in med passkey. En magisk länk räcker inte. Rollen ges med `python -m lugnare_api.admin promote`, som körs av den som driftar appen.

"Hantera innehållsversioner" tolkas som att admin ser version och granskningsstatus för varje innehållsfil, och vilka som väntar på validering (PHQ-9). Innehållet ändras genom en pull request, så att varje ändring granskas och syns i historiken. Ett redigeringsverktyg i admin vore ytterligare en väg att ändra kliniska texter utan granskning.

**Ärlig begränsning:** den som har både produktionsservern och KMS-behörighet kan fortfarande dekryptera, precis som i D-027. Det beskrivs i `docs/SECURITY.md` i milstolpe 6.
