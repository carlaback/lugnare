# Uppdrag: bygg Lugnare, en webbapp för självhjälp vid oro och GAD

Du ska bygga en produktionsklar webbapp från grunden till ett läge där den kan driftsättas öppet på internet. Appen hanterar känsliga hälsouppgifter, så säkerhet och integritet väger tyngst i varje beslut, före funktioner och design.

## Så vill jag att du arbetar

1. **Läs referenserna först** (se nedan). Skriv sedan en kort plan i `docs/PLAN.md`: arkitektur, datamodell, säkerhetsupplägg och milstolpar. Ställ de frågor du behöver innan du börjar koda.
2. **Bygg i milstolpar** (se längst ner). Gör små commits med tydliga meddelanden. Varje milstolpe ska fungera för sig, med gröna tester, innan nästa påbörjas.
3. **Dokumentera besluten** i `docs/DECISIONS.md`: vad du valde, varför och vilka alternativ du avstod från.
4. **Hitta inte på.** Om något i kraven är oklart eller kräver mitt beslut (till exempel leverantör, domän eller kostnad), stanna och fråga. Gissa inte.

## Referenser i repot

Lägg filerna i `docs/reference/` om de inte redan ligger där:

- `prototyp.html`: klickbar prototyp med flöde, texter, övningar, logik och design. Den visar **hur appen ska fungera och kännas**. Den är inte kod att återanvända.
- `ovningar.md`: alla övningar med teori, evidensnivå, steg-för-steg-instruktioner och källor.
- `genomgang.md`: genomgång av befintliga svenska och internationella program, med luckor som appen ska fylla.

## Produkten

**Vad:** Ett självhjälpsprogram på svenska för vuxna (18+) med lindrig till måttlig oro och ångest, med fokus på generaliserat ångestsyndrom (GAD). Det bygger på KBT med stöd i forskningen: orostid, praktisk kontra hypotetisk oro, problemlösning, osäkerhetsträning, skriven oroexponering, tillämpad avslappning, mindfulness och metakognitiva tekniker.

**Vad den inte är:** Vård, diagnos eller krisstöd. Det ska stå tydligt vid start och i sidfoten. Appen ska bete sig som självhjälp och inte påstå att den behandlar, så att den inte blir en medicinteknisk produkt (MDR) av misstag. Markera i koden och i `docs/` alla ställen där formuleringar påverkar det.

**Ton och design:** Lugn, varm och icke-klinisk. Den ska inte kännas som 1177 eller ett sjukhus. Färger, typsnitt och komponenter tar du från prototypen: grön palett, typsnittet Nunito, mjuka kullar i toppen. Utgå från mobilen och gör det som en PWA. Ljust och mörkt läge.

## Funktioner

### 1. Konto och start
- Registrering och inloggning utan lösenord: magisk länk via e-post plus passkeys (WebAuthn). Bygg ett adapterlager så att BankID kan läggas till senare via en svensk leverantör, till exempel Criipto, Signicat eller Freja, utan omskrivning.
- Åldersintyg 18+ och uttryckligt samtycke till behandling av hälsouppgifter (GDPR art. 9.2 a). Samtycket ska vara separat, går att återkalla och loggas med version och tidpunkt.
- Välkomstflöde i fyra steg: (1) vad appen är och inte är, (2) GAD-7, (3) PHQ-9, (4) resultat och personligt mål. Direkt efteråt kommer en 3 minuters andningsövning, så att användaren har något att göra dag 1.

### 2. Skattningar
- **GAD-7** med exakt denna text (översättning Christer Allgulander, Spitzer m.fl. 2006):
  - Instruktion: "Har du under de senaste två veckorna besvärats av något av detta:"
  - Frågor: Känt mig nervös, orolig, spänd / Inte kunnat låta bli att ängslas / Ängslats för mycket om olika saker / Haft svårt att koppla av / Varit så rastlös att det varit svårt att sitta still / Varit retlig och lättstörd / Varit rädd, som om något förfärligt skulle hända
  - Svar: Inte alls (0), Flera dagar (1), Flertalet dagar (2), Dagligen (3)
  - Funktionsfråga, ingår inte i poängen: "Om något av detta förekommit, hur påverkade det din arbetsförmåga, hemsysslor och relationer?" med svaren Inte alls / Lite / Mycket / Påtagligt störande
  - Nivåer: 0–4 obetydlig, 5–9 lindrig, 10–14 måttlig, 15–21 svår
- **PHQ-9** vid start och efter vecka 4. Texten i prototypen är ett utkast. Lägg den i en innehållsfil som är tydligt markerad `NEEDS_VALIDATION` och visa en varning i admin tills den är verifierad mot den validerade svenska versionen.
- **Hur ofta:** GAD-7 en gång var sjunde dag, sedan låst. Låsskärmen förklarar varför: att mäta ofta kan bli ett sätt att söka lugn. Den visar datum för nästa mätning, länkar till dagboken och har knappen "Mår du mycket sämre?" som öppnar krisvyn. Uppföljning 1 och 3 månader efter programmet.
- Graf över GAD-7 över tid med zonerna för de fyra nivåerna.

### 3. Säkerhetsregler (regelmotor, testad till 100 %)
- PHQ-9 fråga 9 > 0: visa krisvyn direkt med 112, 1177, Mind Självmordslinjen 90101 och Hjälplinjen 90390, och lägg en återkommande rad om stöd på Hem. Blockera inte appen.
- GAD-7 ≥ 15: rekommendera vårdkontakt i första hand.
- GAD-7 10–14, eller funktionsfrågan Mycket eller Påtagligt störande: rekommendera även vårdkontakt.
- GAD-7 ökar tre mätningar i rad: rekommendera vårdkontakt.
- Oroexponering: visa först en varning (inte vid trauma, självmordstankar eller svår nedstämdhet). Kräv en GAD-7 från de senaste 7 dagarna.
- Knappen "Akut hjälp" finns i varje vy och nås med ett tryck.
- Lägg reglerna i en ren, väl kommenterad modul, `src/lib/safety/`, som en kliniker kan granska. Varje regel ska ha ett id, en version och tester.

### 4. Hem
- **Ditt nästa steg:** ett kort med en stor knapp och en sak i taget, i den här ordningen: krisstöd om regeln slagit till, oläst lektion, veckans GAD-7, dagens logg, orostiden (från vecka 2), nästa ogjorda uppgift, annars "klart för idag".
- **Veckans plan:** lektioner och uppgifter i samma lista, märkta Läs, Öva, Logga, Mät eller Skriv, med en stapel som visar hur många som är klara.
- En snabb skattning "Hur stark är oron just nu?" 0–10 med valfritt ämne och knappen "Skjut upp till orostiden".
- "Jobbigt just nu?" med övningarna för stunden, senaste GAD-7 med förändring och användarens mål.
- En förklaring i tre steg (Lär dig, Öva, Följ upp) som kan stängas.

### 5. Programmet: 4 veckor
Innehåll och lektionstexter finns i prototypen. Varje vecka har två lektioner på 5–7 minuter och 3–4 uppgifter.
1. Förstå din oro
2. Sortera och skjut upp
3. Leva med osäkerhet
4. Livet bortom oron, med en återfallsplan
- En vecka låses upp när föregående veckas lektioner är lästa och 7 dagar har gått sedan start.
- Lektioner har valfri fördjupning (hopfällbar) och en knapp för att lyssna (ljud eller TTS, kan komma i en senare milstolpe).
- Innehållet är **data, inte kod**: MDX eller JSON i `content/` med versionsnummer. Varje text har fältet `reviewedBy` och `reviewedAt`. Opublicerade ändringar kräver granskning.

### 6. Övningar (16 st)
Alla från `ovningar.md`. Varje övning har en rad "Hjälper när …", varför, hur, evidensnivå och källor. Sektioner: Jobbigt just nu, Veckans övningar, och sedan alla grupperade. Interaktiva verktyg, som i prototypen:
- Långsam andning med animerad cirkel (in 4 s, ut 6 s, 3 min). Respektera `prefers-reduced-motion`.
- Orostid: fast tid, lista över uppskjuten oro, sortering i praktisk eller släpp, 20 min timer, sparad session.
- Praktisk eller hypotetisk oro: två frågor, resultat sparas i dagboken.
- Problemlösning i fem steg, sparas.
- Osäkerhetsexperiment: situation, säkerhetsbeteende som släpps, förutsägelse, säkerhet 0–100 %, och utfallet fylls i efteråt.
- Skriven oroexponering: scenario, obehag före och efter, 20 min timer, historik.
- Snabbavslappning, jordning 5-4-3-2-1, defusion och timer för mindfulness och uppmärksamhetsträning.
- Ljudfiler för avslappning och uppmärksamhetsträning kommer senare. Förbered en ljudspelare med transkription.

### 7. Dagbok
- En post innehåller styrka 0–10, ämne, sort (praktisk eller hypotetisk, från vecka 2), vad jag gjorde och om den är uppskjuten.
- Översikt över 14 dagar och andelen hypotetisk oro, med en tolkning i en mening.
- Användaren kan redigera och ta bort poster.

### 8. Läs mer
Böcker med kort beskrivning och vecka: Orosboken (Andersson och Wahlund), Hantera oro och ovisshet med KBT (Robichaud och Dugas), Släpp ångesten, fånga livet och Lev mer, tänk mindre (Callesen). Dessutom externa länkar, en sida för närstående, när man ska söka vård och forskningen bakom med källor.

### 9. Mina uppgifter (GDPR)
- Exportera all egen data som JSON och PDF (art. 15 och 20).
- Radera kontot och all data, med bekräftelse och utan frist i appen. Backup-retention dokumenteras (art. 17).
- Återkalla samtycke.
- Påminnelser är frivilliga, via e-post eller web push, och avstängda som standard. Hälsoinnehåll får aldrig skickas i notiser, bara neutral text som "Dags för din stund i Lugnare".

### 10. Admin (minimal)
- Separat roll med 2FA (passkey) som krav.
- Kan hantera innehållsversioner och se aggregerad, anonymiserad statistik.
- **Kan aldrig läsa användares dagbok, skattningar eller fritext.** Det ska vara tekniskt omöjligt, inte bara förbjudet (se kryptering).

## Teknik

Föreslå gärna alternativ i PLAN.md, men utgå från:
- **Next.js (App Router) + TypeScript i strict-läge**, server actions och route handlers, och React Server Components där det passar.
- **PostgreSQL 16** med **Drizzle ORM** (eller Prisma) och versionerade migrationer.
- **Auth:** Auth.js eller Better Auth, med magisk länk och passkeys och sessioner i databasen.
- **Validering:** Zod på alla in- och utdata över gränser.
- **UI:** Tailwind CSS och tillgängliga komponenter (Radix eller shadcn/ui), samt designtokens från prototypen.
- **PWA:** manifest, service worker för skal och offline-läsning av lektioner. Ingen hälsodata cachas okrypterat i webbläsaren.
- **E-post:** en EU-leverantör med DPA.
- **Lokal utveckling:** Docker Compose (app, Postgres, Mailpit).

## Säkerhet: icke förhandlingsbart

Målnivå: **OWASP ASVS nivå 2**. Lägg en checklista i `docs/SECURITY.md` med status per krav.

- **Transport:** endast HTTPS, HSTS med preload, TLS 1.2 eller senare.
- **Headers:** strikt CSP med nonce och utan `unsafe-inline` för script, `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` som stänger av allt som inte används, COOP och CORP.
- **Sessioner:** cookies `HttpOnly`, `Secure`, `SameSite=Lax` eller `Strict`, rotation vid inloggning, utloggning efter inaktivitet (30 min) och absolut maxlängd. Utloggning ogiltigförklarar sessionen på servern.
- **CSRF-skydd** på alla muterande anrop.
- **Rate limiting** på inloggning, magiska länkar, formulär och API, med inbromsning vid upprepade misslyckanden. Upplys aldrig om ett konto finns eller inte.
- **Åtkomstkontroll:** varje fråga mot databasen avgränsas till inloggad användare. Använd dessutom **Postgres Row Level Security** som andra skyddslager. Skriv tester som försöker läsa någon annans data (IDOR).
- **Kryptering:**
  - I vila hos leverantören.
  - **Fältkryptering på applikationsnivå** för all fritext och alla skattningar (dagbok, scenarier, experiment, mål, plan), med envelope encryption: en dataklassnyckel per användare, krypterad med en huvudnyckel i en KMS. Gör det utbytbart och testbart lokalt.
  - Radering av konto förstör användarens nyckel (crypto-shredding).
- **Databas:** separata roller för migrationer, appen (minsta behörighet) och läsning. Inga superuser-anslutningar från appen.
- **Hemligheter** bara i miljövariabler eller en secrets manager, aldrig i repot. Lägg en `.env.example` utan värden och använd secret scanning i CI.
- **Loggning:** strukturerad, utan personuppgifter eller hälsodata. Pseudonyma användar-id. Separat **revisionslogg** för säkerhetshändelser: inloggning, export, radering, ändrat samtycke, adminåtgärder.
- **Felrapportering**, till exempel Sentry med EU-region, med PII-skrubbning och utan att skicka request bodies.
- **Inga tredjepartsspårare, ingen reklam och ingen analys utan samtycke.** Om analys behövs: självhostad, cookiefri och aggregerad (till exempel Plausible eller Umami i EU).
- **Beroenden:** låsfil, Dependabot eller Renovate, `npm audit` och CodeQL i CI. Undvik onödiga paket.
- **Fil- och textinmatning:** längdgränser, escaping och ingen rå HTML från användare.
- **Backup:** krypterad, testad återställning, dokumenterad retention.
- **Hotmodell:** gör en kort STRIDE-analys i `docs/THREAT_MODEL.md`.

## Integritet och regelverk

- All drift och lagring sker inom EU/EES. Ange leverantörer och var deras DPA finns.
- Dataminimering: samla bara in det som funktionerna kräver. Inget personnummer förrän BankID behövs.
- Skriv utkast till: integritetspolicy, användarvillkor, samtyckestext, utkast till konsekvensbedömning (DPIA) och registerförteckning, i `docs/legal/`. Markera dem tydligt som **utkast som ska granskas av jurist**.
- Notera i `docs/legal/MDR.md` vilka formuleringar och funktioner som håller appen som självhjälp, och vad som skulle göra den till en medicinteknisk produkt (till exempel automatisk "diagnos" eller individuella behandlingsbeslut).

## Tillgänglighet och kvalitet

- **WCAG 2.2 AA:** tangentbordsnavigering, synligt fokus, skärmläsare, kontrast, minst 44 px tryckytor och textstorlek som går att förstora. Kör automatiska kontroller med axe i e2e.
- **Prestanda:** Lighthouse 90+ på mobil.
- **Svenska överallt:** klarspråk, korta meningar och du-tilltal. Ingen gamification som skapar press, till exempel streaks som bryts.

## Tester

- **Enhetstester** för poängräkning, säkerhetsregler, upplåsning av veckor, låsning av GAD-7 och logiken för "nästa steg". Säkerhetsreglerna ska ha full täckning.
- **Integrationstester** för åtkomstkontroll (en användare får aldrig se en annans data), kryptering och dekryptering samt radering.
- **E2E med Playwright:** registrering till välkomstflöde, en vecka i programmet, dagbok, GAD-7 med låsning, krisvy, export och radering. Kör på mobil och desktop.
- **CI med GitHub Actions:** lint, typkontroll, tester, e2e, audit och CodeQL. Inga merges med röd CI.

## Drift

- Dockerfile för produktion (multi-stage, icke-root-användare) och `docker-compose.yml` för utveckling.
- Miljöerna dev, staging och prod. Demoläge och seed med exempeldata får **bara** finnas i dev och staging.
- Föreslå hosting i EU med motivering, kostnad och DPA. Exempel: Azure Sweden Central, Scaleway, Hetzner eller UpCloud, med hanterad Postgres i EU. Driftsätt ingenting skarpt utan mitt godkännande.
- Hälsokontroll, migrering vid deploy och rollback-instruktion i `docs/RUNBOOK.md`.

## Milstolpar

1. **Grund:** repo, verktyg, CI, Docker, databas, migrationer, säkerhetsheaders, autentisering med magisk länk och passkeys, samtyckesflöde, layout med navigering och krisvy.
2. **Kärnan:** välkomstflöde med GAD-7 och PHQ-9, säkerhetsregler, Hem med nästa steg, dagbok och mätningar med låsning och graf.
3. **Programmet:** innehållsmodell, vecka 1–4 med lektioner och uppgifter, upplåsning och återfallsplan.
4. **Övningar:** alla 16, med de interaktiva verktygen.
5. **GDPR och admin:** export, radering, crypto-shredding, påminnelser och minimal admin med 2FA.
6. **Härdning:** genomgång mot ASVS-checklistan, hotmodell, tillgänglighetsgranskning, prestanda, juridiska utkast och runbook.

## Klart betyder

- Alla milstolpar är klara med grön CI.
- `docs/SECURITY.md` har status för varje ASVS-krav på nivå 2.
- Appen kan startas lokalt med ett kommando (`docker compose up`) med seed-data.
- README beskriver arkitektur, hur man kör, testar och driftsätter.
- En lista över **vad som återstår före skarp lansering**: klinisk granskning av texter, validering av PHQ-9, juridisk granskning, val av hosting, BankID, penetrationstest och DPIA.

## Gör inte

- Kopiera inga texter från 1177, Livanda, Psykporten eller andra. Skriv eget innehåll, med prototypen som grund.
- Ingen AI-chatt som ger terapeutiska råd.
- Inga påståenden om effekt utan källa.
- Inga mörka mönster: inga skuldkännande påminnelser och inga hinder för att radera kontot.
