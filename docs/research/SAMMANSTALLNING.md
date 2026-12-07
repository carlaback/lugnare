# Sammanställning av research 2026-12-06

Underlag: [svar-claude.md](svar-claude.md) och [svar-grok.md](svar-grok.md), framtagna var för sig med samma prompt ([PROMPT_research.md](PROMPT_research.md)).

Här jämförs svaren: var de är överens, var de skiljer sig och vad det betyder för appen. Besluten står i [DECISIONS.md](../DECISIONS.md) (D-011–D-014 och D-019–D-021). Allt nedan ska granskas av psykolog respektive jurist innan lansering.

## 1. Konkret tänkande (CNT)

**Överens:** Det finns ingen publicerad RCT vid GAD. Den enda registrerade studien (NCT03205332, n = 121) är avslutad men saknar publicerade resultat. Stödet kommer från depression och dysfori: Watkins 2009 och 2012, samt Spinhovens metaanalys 2018 med g = 0,53 på repetitivt negativt tänkande. **Båda bedömer evidensnivån vid GAD som begränsad.**

**Bara i ett av svaren:**
- *Claude:* Watkins 2012 mätte GAD-7 som sekundärt utfall, med d = 0,85 för CNT jämfört med vanlig vård.
- *Grok:* Funk m.fl. 2025 (n = 365) fann att en fristående CNT-app inte hade någon effekt jämfört med väntelista. Pawlucks experiment vid GAD (n = 47) gav en effekt som var borta efter en vecka.

**För appen:** Övningen tas med som komplement med evidensnivån **Begränsad**. Kortet får inte säga att den har stöd vid GAD. Ändrar D-013.

## 2. Tillämpad avslappning och snabbavslappning

**Överens:** Hela metoden (Öst) har stark evidens vid GAD: flera RCT:er (Borkovec & Costello 1993, Öst & Breitholtz 2000, Arntz 2003, Dugas 2010, Hayes-Skelton 2013) och metaanalyser. **Ingen studie har utvärderat snabbavslappning fristående.** Den är ett av de sista stegen i en trappa.

**Bara i ett av svaren:**
- *Grok:* fler studier, bland annat Hoyer 2009, Wells 2010 och Papola 2024. Den sistnämnda är en nätverksmetaanalys som ger avslappning SMD −0,59 men låg tilltro till evidensen. Grok påpekar också att tillämpad avslappning ofta är något svagare än aktiva KBT-varianter på lång sikt.
- *Claude:* Flückiger 2022 fann försumbara skillnader mot KBT.

**Att kontrollera:** Uppgiften "20–30 sekunder" kommer från sekundärkällor i båda svaren och behöver bekräftas i Öst 1987.

**För appen:** Snabbavslappning visas som ett steg i trappan för tillämpad avslappning, inte som en fristående övning med egen evidens. Kortet säger: "Stödet gäller hela metoden. Snabbavslappning fungerar bäst när du har övat de tidigare stegen." Den finns ändå kvar under "Jobbigt just nu", eftersom den är kort. Se D-013.

## 3. PSWQ

**Överens:** 16 frågor, skala 1–5 och poäng 16–80. **Ingen publicerad svensk valideringsstudie** hittades. Uppgiften om att formuläret är "public domain" kommer från andrahandskällor (ett mejl från Borkovec som återges hos Carlbring respektive CamCOPS).

**Konflikt:**
- *Grok* anger de omvända frågorna som 1, 3, 8, 10 och 11 (källa: McGill).
- *Claude* kunde inte bekräfta numren i en primärkälla.

Översättare enligt *Grok*: Breitholtz & Rondahl. *Claude* hittade inte vem som översatt.

**För appen:** PSWQ tas **inte** med i v1. GAD-7 och PHQ-9 räcker för att följa förloppet och för säkerhetsreglerna. Den kan tas med senare om två saker är klara: skriftligt tillstånd från rättighetsinnehavaren, och rättigheterna till den svenska översättningen eller en egen översättning. Se D-014.

## 4. PHQ-9

**Överens:**
- Den officiella svenska versionen kommer från PHQ Screeners (Pfizer). Enligt PDF:en krävs inget tillstånd för att reproducera, översätta, visa eller distribuera formuläret.
- Fråga 9 lyder i den officiella versionen: *"Tankar att det skulle vara bättre om du var död eller att du skulle skada dig på något sätt"*. Båda svaren bekräftar ordalydelsen, Grok dessutom mot Region Hallands kopia.
- Forsström m.fl. 2025 (n = 4 958): den svenska versionen fungerade först efter att fråga 2 togs bort och mittkategorierna i fråga 9 slogs ihop.

**För appen:**
- Prototypens fråga 9 skiljer sig från den officiella texten och byts ut.
- De övriga åtta frågorna är bara kontrollerade mot prototypens utkast, inte ord för ord mot PDF:en. Innehållsfilen behåller därför statusen `NEEDS_VALIDATION`, med fråga 9 märkt som kontrollerad.
- Ett svar på fråga 9 tolkas aldrig mekaniskt till en "nivå". Varje värde > 0 utlöser krisvyn (säkerhetsregel SR-001).

## 5. Krisnummer

**Överens:**

| Linje | Nummer | Öppettider |
|---|---|---|
| 112 | 112 | Dygnet runt |
| 1177 | 1177 | Dygnet runt (Grok). Claude kunde inte hämta sidan |
| Mind Självmordslinjen | 90101, även chatt | Dygnet runt |
| Hjälplinjen | 90390 | Dygnet runt, för vuxna 18+ |
| Jourhavande medmänniska | 08-702 16 80 | 21–06 |
| Jourhavande präst | Via 112 | 21–06, chatt 20–24 |

**Skillnader:**
- *Claude* nämner även numret 0202-90390 till Hjälplinjen.
- *Grok* noterar att Mind har haft dynamisk kö sedan våren 2025.
- Minds chattider är bekräftade på Minds egen svenska sida bara i Groks svar.

**För appen:** Uppgifterna ligger i `content/crisis/lines.sv.json` med `verifiedAt: 2026-12-06` och källa per linje. Ångestförbundet kommer under "Mer stöd", inte i akutlistan, eftersom öppettiderna är korta. Alla öppettider kontrolleras igen före lansering.

## 6. Hosting: Fly.io

**Överens:**
- Stockholm (`arn`) finns, men **utan Managed Postgres**. MPG finns i EU bara i Amsterdam och Frankfurt.
- Kontrollplan och secrets ligger i USA.
- Volymsnapshots hamnar i AWS us-east-1 om de inte stängs av.
- Det går inte att använda kundhanterade nycklar.
- Fly.io lovar inte avtalsmässigt att data bara behandlas i EU.
- Bolaget är DPF-certifierat. Grok har bekräftat det i registret (deltagare 9027).
- Som amerikanskt bolag omfattas Fly.io av CLOUD Act.

**Bara hos Grok:** DPF prövas i målet Latombe (C-703/25 P).

**Jämförelse:**
- **Scaleway** är det enda EU-alternativet med både hanterad Postgres (Paris, Amsterdam, Warszawa) och kundhanterad KMS (Key Manager). Det erbjuder dessutom transaktionsmejl (TEM) i EU.
- **UpCloud** har hanterad Postgres i Stockholm men ingen KMS.
- **Hetzner** saknar hanterad Postgres.

**Konflikt:** priset för Scaleway Key Manager anges till €0,04 (Claude) respektive €0,06 (Grok) per nyckelversion och månad. Kontrollera vid beställning. Det rör sig om några kronor i månaden oavsett.

**För appen:** Min rekommendation är **Scaleway**: Postgres, KMS och mejl hos ett EU-bolag i samma region, under ett DPA. Det ersätter Fly.io som kandidat. Beslutet är ditt (D-011). Om Fly.io ändå väljs behövs tre åtgärder:
- stänga av volymsnapshots,
- lägga KMS hos en EU-leverantör,
- låta juristen bedöma CLOUD Act och DPF.

## 7. Transaktionsmejl

**Överens:**
- Scaleway TEM har tydligast EU-hållning: bara Paris och inga underbiträden utanför EU. Det kostar omkring €1,20 i månaden för 5 000 mejl.
- Brevo och Mailjet använder Google Cloud som underbiträde.

**Skillnad:** Grok påpekar att mejl från en ångestapp i sig kan avslöja att någon använder appen. Det stöder redan valda D-012: neutrala ämnesrader och neutral text. Det testas i `test_magic_link_mail_is_neutral`.

**För appen:** rekommendationen är **Scaleway TEM**.

## Öppna luckor att ta med till granskning

- Öst 1987 i fulltext: stegen och tiden för snabbavslappning.
- PHQ-9: kontroll ord för ord av fråga 1–8 mot den officiella PDF:en.
- PSWQ: licens och svensk översättning, om den ska tas med senare.
- Krisnummer: kontrollera öppettiderna igen före lansering.
- Juridik: CLOUD Act och DPF för vald leverantör. Brevos ägarstruktur om Brevo blir aktuellt.
