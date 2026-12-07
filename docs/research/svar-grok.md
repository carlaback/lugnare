# Faktaunderlag för Lugnare (svar från Grok Bot)

Sammanställt 6 december 2026 (Europe/Stockholm). Alla länkar öppnades eller söktes fram vid sammanställningen. "Källan säger" återger källan med mina egna ord. "Jag drar slutsatsen" är min bedömning och bör granskas av psykolog respektive jurist. "Hittade inte" och "ej verifierat" betyder precis det.

## Sammanfattning

**Viktigaste fynden**

1. **Concreteness training (CNT) vid GAD:** Ingen publicerad RCT med resultat i GAD. Stödet kommer från depression (Watkins m.fl. 2009 och 2012), en metaanalys i depression (g = 0,53 på repetitivt negativt tänkande) och experiment på oroare. En registrerad GAD-studie (NCT03205332, n = 121) är avslutad men har inga publicerade eller postade resultat. Min bedömning: evidensnivån för GAD är **begränsad**.
2. **Tillämpad avslappning (TA):** Väl stödd vid GAD i flera RCT:er och metaanalyser. Effekten liknar kognitiv terapi i flera jämförelser. Snabbavslappning (20-30 sekunder) är ett **sent steg** i metoden. Jag hittade ingen studie som utvärderar snabbavslappning fristående vid GAD.
3. **PSWQ:** 16 frågor, skala 1-5, poäng 16-80, fem omvända frågor (1, 3, 8, 10, 11). Det finns en svensk översättning (Breitholtz & Rondahl), men jag hittade ingen publicerad svensk valideringsstudie. Licensuppgiften ("public domain") bygger på en andrahandskälla.
4. **PHQ-9:** Den officiella svenska versionen finns som PDF hos PHQ Screeners. Där står att ingen tillåtelse krävs för att reproducera, översätta, visa eller distribuera. En svensk psykometrisk studie (Forsström m.fl. 2025, n = 4 958) fann problem med fråga 2 och fråga 9.
5. **Krisnummer:** Mind Självmordslinjen 90101 och Hjälplinjen 90390 är öppna dygnet runt enligt egna sidor. 112 vid akut fara. 1177 ger sjukvårdsrådgivning dygnet runt.
6. **Fly.io:** Stockholm (arn) finns som region men **inte** för Managed Postgres (MPG). MPG finns i EU i Amsterdam (ams) och Frankfurt (fra). Fly.io är DPF-certifierat. Kontrollplan, secrets och volymsnapshots ligger i USA. Inga kundhanterade nycklar.
7. **Mejl:** Alla tre tjänsterna lagrar data i EU och stöder DKIM, SPF och DMARC. Scaleway (Frankrike) och Brevo (Frankrike) är europeiska bolag. Mailjet ägs av svenska Sinch AB. Både Brevo och Mailjet använder Google Cloud som underbiträde, vilket är relevant för CLOUD Act.

**Öppna risker**

- CNT saknar direkt evidens i GAD. Appen bör inte påstå att övningen är "evidensbaserad vid GAD" utan förbehåll.
- Licensen för PSWQ saknar skriftligt besked från rättighetsinnehavaren. Det bör klaras ut innan kommersiell användning.
- PHQ-9 fråga 9 rör självmordstankar. Appen behöver en plan för vad som händer när någon svarar över 0.
- Fly.io lovar inte EU-only-behandling avtalsmässigt och omfattas som amerikanskt bolag av CLOUD Act. Det är en juridisk fråga för hälsodata.

---

## 1. Konkret tänkande (concreteness training) vid oro och GAD

### Källan säger

**Randomiserade studier om concreteness training**

| Studie | Design | n | Population | Huvudresultat |
|---|---|---|---|---|
| Watkins, Baeyens & Read 2009, J Abnorm Psychol | RCT (CNT mot skenträning mot väntelista) | 60 | Nedstämdhet (dysfori) | CNT gav större minskning av depressiva symtom än både skenträning och väntelista, och mindre grubbel än väntelista. Effektstorlek anges inte i abstract. https://pubmed.ncbi.nlm.nih.gov/19222314/ |
| Watkins & Moberly 2009, Behav Res Ther | Pilot-RCT (avslappning + CNT mot enbart avslappning) | 39 randomiserade, 36 i analys | Dysfori, mest studenter | Tillägg av CNT gav större minskning av depressiva symtom och marginellt större minskning av grubbel. https://pmc.ncbi.nlm.nih.gov/articles/PMC2807031/ |
| Watkins m.fl. 2012, Psychol Med | Fas II-RCT, tre armar (vanlig vård, + CNT, + avslappning) | 121 | Egentlig depression, primärvård | CNT plus vanlig vård var bättre än enbart vanlig vård: medelskillnad 4,28 poäng på HAMD (95 % KI 1,29-7,26). Ingen skillnad mot avslappning på symtom (1,98; KI -1,14 till 5,11), men CNT minskade grubbel och övergeneralisering mer. https://pubmed.ncbi.nlm.nih.gov/22085757/ |
| Funk m.fl. 2025, J Behav Ther Exp Psychiatry | RCT, tre armar (full app, CNT-app, väntelista) | 365 | 16-22 år med förhöjt repetitivt negativt tänkande | Ingen av apparna minskade depression, ångest eller repetitivt negativt tänkande jämfört med väntelista. https://pubmed.ncbi.nlm.nih.gov/39837216/ |

**Studier som gäller oro eller GAD**

| Studie | Design | n | Population | Huvudresultat |
|---|---|---|---|---|
| Watkins m.fl., NCT03205332 "Training Mental Habits" | Registrerad RCT (en träningssession plus daglig övning i 7 dagar mot ingen träning), PSWQ som utfallsmått | 121 (enligt registret) | Vuxna med oro på GAD-nivå | Registret anger att studien är avslutad 2019. Resultat är inte postade. Jag hittade ingen publicering. https://clinicaltrials.gov/study/NCT03205332 |
| Pawluck 2011 (avhandling, Ryerson/Toronto Metropolitan University) | Experiment (konkret mot abstrakt träning) | 47 | GAD | Konkret träning gav direkt efteråt mindre oro inför tvetydiga scenarier och bättre problemlösning. Skillnaderna var borta efter en vecka. https://doi.org/10.32920/ryerson.14660592 |
| Stöber & Borkovec 2002, Cognit Ther Res | Terapistudie, jämförelse | 11 GAD, 23 kontroller | GAD och friska | Oron var mindre konkret hos personer med GAD och blev mer konkret efter terapi. https://doi.org/10.1023/a:1013845821848 |
| Stokes & Hirsch 2010, Behav Res Ther | Experiment | Hittade inte n i abstract | Högoroare (icke-kliniska) | Oro i bildform minskade negativa påträngande tankar. Verbal oro ökade dem. https://pubmed.ncbi.nlm.nih.gov/20381014/ och https://pmc.ncbi.nlm.nih.gov/articles/PMC2996606/ |

**Metaanalyser**

- Spinhoven m.fl. 2018, Behav Res Ther: metaanalys av 36 RCT:er (3 307 deltagare) om KBT-behandlingar för depression och effekt på repetitivt negativt tänkande (grubbel, oro). CNT hade g = 0,53 (p < 0,05) mot kontroll. Populationen är depression, inte GAD, och utfallet är repetitivt negativt tänkande som helhet. https://pubmed.ncbi.nlm.nih.gov/29699700/
- Hittade inte någon metaanalys av CNT i GAD, och inte någon poolad effekt av CNT på PSWQ.

**Övningen steg för steg (enligt metodbeskrivningen i Watkins & Moberly 2009)**

Källan är metodavsnittet i https://pmc.ncbi.nlm.nih.gov/articles/PMC2807031/. Jag har inte kunnat läsa den bokförda manualen (Watkins bok om rumination-focused CBT, Guilford 2016/2018). Sammanfattning med egna ord:

1. Deltagaren får en förklaring till varför konkret tänkande kan hjälpa.
2. En kort avslappningsövning görs först.
3. Deltagaren läser ett kort vardagsscenario och föreställer sig det i första person, i nutid, som en "film" av hur händelsen utspelar sig.
4. Efter ungefär en minut får deltagaren frågor om vad hen ser, hör och känner, vad hen gör, och hur händelsen utvecklas ögonblick för ögonblick. Fokus ligger på "hur" och sinnesdetaljer, inte "varför".
5. Detta upprepas med många scenarier (i studien 30 kort, hälften positiva och hälften negativa), en minut per kort.
6. Samma stil används sedan på egna minnen: ett positivt, ett negativt och ett tillfälle av "flow".
7. Hemövning: en inspelning på cirka 30 minuter varje dag i 7 dagar.

Ett kort citat där ordalydelsen spelar roll: instruktionen ber deltagaren att "focus on how the event happened" och föreställa sig händelsen "as vividly and concretely as possible" (https://pmc.ncbi.nlm.nih.gov/articles/PMC2807031/).

### Jag drar slutsatsen

- De randomiserade studierna gäller depression och nedstämdhet. Den enda GAD-studien jag hittade (NCT03205332) saknar publicerade resultat. Det oro-specifika stödet kommer från experiment och en avhandling där effekten inte höll i en vecka.
- **Evidensnivå vid GAD: begränsad.** Kriteriet för måttlig ("enstaka RCT vid GAD eller starkt stöd i närliggande grupper") uppfylls inte helt: det finns ingen publicerad GAD-RCT, och stödet i depression är visserligen RCT-baserat men litet. App-RCT:n av Funk m.fl. 2025 talar dessutom emot att en fristående CNT-app räcker.
- Det är rimligt att erbjuda CNT som en kompletterande övning, men inte som en kärnkomponent med evidenspåstående för GAD.

---

## 2. Snabbavslappning som del av tillämpad avslappning (Öst)

### Källan säger

**Stegen i tillämpad avslappning**

Öst 1987 (Behav Res Ther) beskriver metoden och granskar kontrollerade studier. PubMed har inget abstract: https://pubmed.ncbi.nlm.nih.gov/3318800/. Stegbeskrivningen nedan bygger på översiktsartikeln av Hayes-Skelton, Roemer, Orsillo och Borkovec 2013, som uttryckligen följer Öst: https://pmc.ncbi.nlm.nih.gov/articles/PMC3797858/. En kortare procedurbeskrivning finns hos Common Language for Psychotherapy: https://www.commonlanguagepsychotherapy.org/assets/accepted_procedures/appliedrelaxation.pdf.

1. **Självobservation:** klienten registrerar tidiga tecken på ångest i vardagen (tankar, känslor, kroppsliga och beteendemässiga signaler).
2. **Progressiv muskelavslappning** med spänning och avslappning av muskelgrupper. Övningarna kortas efter hand genom att muskelgrupper slås ihop.
3. **Release-only:** avslappning utan att först spänna musklerna.
4. **Betingad (cue-controlled) avslappning:** klienten tänker ordet "slappna av" (i originalet "relaxing") vid varje utandning, så att ordet kopplas till avslappnat tillstånd.
5. **Differentierad avslappning:** slappna av i muskler som inte behövs medan man rör sig eller gör något, till exempel går eller skriver.
6. **Snabbavslappning (rapid relaxation):** ett djupt andetag, tänk ordet vid utandningen och skanna kroppen efter spänning som släpps. Målet är att det ska ta 20-30 sekunder. I början övas det 15-20 gånger per dag i lugna situationer, ofta kopplat till en påminnelse (till exempel att man tittar på mobilen).
7. **Tillämpning:** färdigheten används vid tidiga ångestsignaler i verkliga situationer.

Samma källa påpekar att många senare studier bara använt avslappningsdelarna och hoppat över tillämpningsträningen.

**Fristående snabbavslappning**

- Hittade inte någon studie som utvärderar snabbavslappning ensam, utan de tidigare stegen, vid GAD eller oro. Sökningen gav bara en klinisk artikel om tandvårdsrädsla utan kontrollgrupp (Lovas & Lovas 2007, https://pubmed.ncbi.nlm.nih.gov/17555655/), som inte är relevant för GAD.

**RCT:er om tillämpad avslappning vid GAD**

| Studie | Design | n | Population | Huvudresultat |
|---|---|---|---|---|
| Borkovec & Costello 1993, J Consult Clin Psychol | RCT: TA mot KBT mot icke-direktiv terapi | n framgår inte av PubMed-abstractet | GAD | TA och KBT likvärdiga och bättre än icke-direktiv terapi efter behandling. Vinsterna höll i sig, särskilt för KBT. https://pubmed.ncbi.nlm.nih.gov/8370856/ |
| Öst & Breitholtz 2000, Behav Res Ther | RCT: TA mot kognitiv terapi, 12 sessioner | 36 | GAD (DSM-III-R), öppenvård | Båda gav stora förbättringar. Ingen skillnad på något mått. Kliniskt signifikant förbättrade: 53 % (TA) och 62 % (KT) efter behandling, 67 % och 56 % vid ett år. https://pubmed.ncbi.nlm.nih.gov/10937426/ |
| Arntz 2003, Behav Res Ther | RCT: kognitiv terapi mot TA, 12 sessioner | 45 | GAD, öppenvårdsmottagning | Båda effektiva, effektstorlekar 0,53-1,14. Vid sex månader var 55 % (KT) och 53,3 % (TA) återhämtade på STAI-trait. https://pubmed.ncbi.nlm.nih.gov/12732372/ |
| Hoyer m.fl. 2009, Psychother Psychosom | RCT: oroexponering mot TA mot väntelista | 73 | GAD (DSM-IV) | Stora effekter före-efter (SMD > 1 på HAM-A). Ingen skillnad mellan behandlingarna. 56 % i TA nådde högt sluttillstånd. https://pubmed.ncbi.nlm.nih.gov/19218829/ |
| Dugas m.fl. 2010, Behav Ther | RCT: KBT (intolerans av osäkerhet) mot TA mot väntelista | 65 | GAD | Efter behandling var KBT klart bättre än väntelista, TA marginellt bättre än väntelista, och KBT marginellt bättre än TA. Under uppföljning likvärdiga, men bara KBT fortsatte förbättras. https://pubmed.ncbi.nlm.nih.gov/20171327/ |
| Wells m.fl. 2010, Behav Res Ther | Pilot-RCT: metakognitiv terapi mot TA | 20 | GAD | Metakognitiv terapi bättre vid alla mätpunkter. Återhämtning på oro: 80 % mot 10 % efter behandling. https://pubmed.ncbi.nlm.nih.gov/20060517/ |
| Hayes-Skelton, Roemer & Orsillo 2013, J Consult Clin Psychol | RCT: acceptansbaserad beteendeterapi mot TA, 16 sessioner | 81 | GAD | Stora förbättringar över tid (d = 1,27-1,61, bland annat på PSWQ) och ingen skillnad mellan behandlingarna (d = 0,002-0,20). https://pubmed.ncbi.nlm.nih.gov/23647281/ |
| Asselmann m.fl. 2024, J Mood Anxiety Disord | RCT: TA i 10 veckor mot enbart mätning | 277 (139 mot 138) | Vuxna med förhöjda symtom men utan diagnos | Undersöker mekanismer. Symtomminskningen gick delvis via mindre undvikande coping. https://pubmed.ncbi.nlm.nih.gov/40655922/ |

**Metaanalyser**

| Studie | Design | Underlag | Huvudresultat |
|---|---|---|---|
| Siev & Chambless 2007, J Consult Clin Psychol | Metaanalys | Studier som direkt jämför kognitiv terapi och avslappning vid GAD och panik | Vid GAD var kognitiv terapi och avslappning likvärdiga. https://pubmed.ncbi.nlm.nih.gov/17663606/ |
| Hunot m.fl. 2007, Cochrane | Systematisk översikt | Psykologisk behandling vid GAD | Cochrane-översikt som också tar upp avslappning. Jag läste bara PubMed-posten. https://pubmed.ncbi.nlm.nih.gov/17253466/ |
| Cuijpers m.fl. 2014, Clin Psychol Rev | Metaanalys | 41 studier, 2 132 patienter med GAD | Psykoterapi mot kontroll: g = 0,84. För få studier för att jämföra KBT med till exempel TA. https://pubmed.ncbi.nlm.nih.gov/24487344/ |
| Papola m.fl. 2024, JAMA Psychiatry | Nätverksmetaanalys | 65 RCT:er, 5 048 deltagare med GAD | Avslappningsterapi var bättre än kontroll (SMD cirka -0,59) men med låg tilltro till evidensen enligt CINeMA. https://pubmed.ncbi.nlm.nih.gov/37851421/ |

### Jag drar slutsatsen

- Tillämpad avslappning har stöd i **flera RCT:er och metaanalyser vid GAD**. Det motsvarar "stark" enligt er skala för metoden som helhet.
- Snabbavslappning är **inte** utvärderad fristående. En app som bara lär ut snabbavslappningen utan de tidigare stegen kan inte luta sig mot dessa studier. Om appen vill använda evidensen bör den följa trappan (eller en förenklad version) och betona tillämpning i vardagen.
- Flera senare studier (Dugas 2010, Wells 2010) tyder på att TA ofta är något svagare än aktiva KBT-varianter, särskilt på längre sikt. Det är en tolkning som psykologen bör väga.

---

## 3. PSWQ (Penn State Worry Questionnaire)

### Källan säger

**Originalkälla**

- Meyer, Miller, Metzger & Borkovec 1990, Behav Res Ther 28:487-495. Validering i studentgrupper och i 34 kliniska GAD-patienter. Formuläret har 16 frågor, hög intern konsistens och god test-retest-reliabilitet. https://pubmed.ncbi.nlm.nih.gov/2076086/
- Svarsskala 1-5 ("inte alls typiskt för mig" till "mycket typiskt för mig"), poängintervall 16-80, omvänd poängsättning på frågorna 1, 3, 8, 10 och 11. Källa: formuläret som det återges av McGill University: https://www.mcgill.ca/psy/files/psy/pswq.pdf. Detta är inte förlagets egen sida. Originalartikeln bakom betalvägg har jag inte läst i fulltext.

**Svensk översättning**

- Översättning av Breitholtz & Rondahl, kopplad till avhandlingsarbete vid Stockholms universitet. Uppgiften och den svenska PDF:en finns hos Per Carlbring: https://www.carlbring.se/fbanken/pswq/ och https://www.carlbring.se/wp/wp-content/uploads/2024/01/PSWQ_Svensk_Penn_State_Worry_Questionnaire.pdf
- En svensk psykologexamensuppsats skriver att det är okänt om svensk normering finns och redovisar reliabilitetssiffror (alfa 0,86-0,93) från originalet: https://www.diva-portal.org/smash/get/diva2:279528/FULLTEXT02
- **Hittade inte** någon publicerad svensk valideringsstudie med psykometriska data, och hittade inte avhandlingen online.

**Licens**

- Carlbrings sida återger ett mejl från Borkovec (2005) där formuläret beskrivs som "public domain": https://www.carlbring.se/fbanken/pswq/
- **Hittade inte** någon skriftlig licens eller rättighetsförklaring från Borkovec, Penn State eller Elsevier (förlaget för Behav Res Ther).

**Kortversioner och gränsvärden**

| Studie | Design | n | Population | Resultat |
|---|---|---|---|---|
| Hopko m.fl. 2003, Psychol Assess (PSWQ-A, 8 frågor) | Psykometrisk studie, faktoranalys | Hittade inte n i abstract | Äldre vuxna med GAD | Åtta frågor togs bort (de omvända). Bra passning, hög intern konsistens. https://pubmed.ncbi.nlm.nih.gov/12847777/ |
| Berle m.fl. 2011, Clin Psychol Psychother (PSWQ-3) | Psykometrisk studie | 225 | Patienter vid ångestmottagning | Tre frågor (hög frekvens, okontrollerbarhet, många områden) fungerade lika bra som hela PSWQ för screening av GAD och för att mäta förändring. https://pubmed.ncbi.nlm.nih.gov/20806422/ |
| Kertz, Lee & Björgvinsson 2014, Psychol Assess | Psykometrisk jämförelse | 272 | Heterogen klinisk grupp (partiell slutenvård) | Alla tre versionerna hade god intern konsistens och liknande sensitivitet och specificitet för GAD. https://pubmed.ncbi.nlm.nih.gov/24932640/ |
| Wilson m.fl. 2025, J Psychopathol Behav Assess | Jämförelse av lång och kort form | Hittade inte | Vuxna med GAD | Jämför PSWQ med kortformer. Jag kunde inte läsa tabellen med gränsvärden. https://link.springer.com/article/10.1007/s10862-025-10200-4 |
| Behar m.fl. 2003, J Behav Ther Exp Psychiatry | ROC-analys | Hittade inte i abstract | Klinisk GAD och analoga grupper | Föreslaget gränsvärde 45 (enligt Carlbrings sammanställning). Abstractet nämner inte siffran. https://pubmed.ncbi.nlm.nih.gov/12763391/ |

- Gränsvärde 62-65 för klinisk GAD tillskrivs Fresco m.fl. 2003 på Carlbrings sida. Ej verifierat i primärkällan.
- Hittade inte etablerade gränsvärden för PSWQ-A eller PSWQ-3 i primärkälla.
- Hittade inte vilka exakta tre frågor PSWQ-3 består av i primärkälla (abstractet beskriver bara innehållet).

### Jag drar slutsatsen

- PSWQ fungerar för att följa oro över tid. Den svenska översättningen används brett men är, så långt jag hittade, inte publicerat validerad.
- Licensläget är sannolikt fritt, men det vilar på en andrahandsuppgift. Inför kommersiell användning bör man be Borkovec eller Penn State om ett skriftligt besked.
- PSWQ-3 är attraktiv i en app (kort, inga omvända frågor) men saknar svensk version och svenska normer.

---

## 4. PHQ-9 på svenska

### Källan säger

**Officiell svensk version**

- PHQ Screeners (Pfizer) listar översättningar och har en svensk PDF "PHQ9_Swedish for Sweden": https://www.phqscreeners.com/select-screener. Den direkta PDF:en hämtades den 6 december 2026: https://www.phqscreeners.com/images/sites/g/files/g10060481/f/201412/PHQ9_Swedish%20for%20Sweden.pdf

**Licens**

- Den svenska PDF:en anger att upphovsrätten tillhör Pfizer Inc. och att ingen tillåtelse krävs för att reproducera, översätta, visa eller distribuera formuläret (samma PDF som ovan).
- Instruktionsdokumentet från PHQ Screeners: https://www.phqscreeners.com/images/sites/g/files/g10016261/f/201412/instructions.pdf
- Hittade inte några särskilda villkor för digitala appar utöver detta.

**Fråga 9, ordalydelse**

- I den officiella svenska PDF:en börjar fråga 9: "Tankar att det skulle vara bättre om du var död eller att du skulle skada dig på något sätt" (radbrytning i PDF:en efter "att du"). Källa: https://www.phqscreeners.com/images/sites/g/files/g10060481/f/201412/PHQ9_Swedish%20for%20Sweden.pdf
- Samma ordalydelse för fråga 9 finns hos Region Halland: https://terapirek.regionhalland.se/app/uploads/2020/01/PHQ-9.pdf
- Det finns en annan svensk version från Karolinska (Affektiva mottagningen) med annan text i fråga 2 men samma innebörd i fråga 9: https://kunskapsstodforvardgivare.se/download/18.51f49f9317c1158e1c254a64/1635339853621/PHQ-9_1.pdf

**Validering**

| Studie | Design | n | Population | Resultat |
|---|---|---|---|---|
| Forsström m.fl. 2025, BMC Psychiatry | Psykometrisk studie (Rasch och CFA), webbenkät | 4 958 | Personer med självrapporterad nuvarande eller tidigare psykisk ohälsa | Studien säger att den svenska översättningen inte tidigare utvärderats psykometriskt. Godtagbara egenskaper först efter att fråga 2 togs bort och mittkategorierna i fråga 9 slogs ihop. https://pubmed.ncbi.nlm.nih.gov/39806370/ och https://link.springer.com/article/10.1186/s12888-024-06417-4 |
| Pellas & Damberg 2021, Ups J Med Sci | Diagnostisk studie mot MINI-intervju | 113 | Äldre vuxna (65+) i samhället | AUC 0,95. Gränsvärde 10 gav specificitet 95 % men sensitivitet 71 %. Gränsvärde 5 gav sensitivitet 100 %. https://pubmed.ncbi.nlm.nih.gov/34754407/ |
| Hansson m.fl. 2009, Br J Gen Pract | Jämförelse HADS och PHQ-9 | 126 | Primärvårdspatienter i Västerbotten | Hög intern konsistens, men ingen diagnostisk guldstandard. https://bjgp.org/content/59/566/e283 |
| SBU 2018 | Systematisk översikt | - | Primärvård | Begränsat stöd för PHQ-9 som screeningverktyg för depression i primärvård. https://www.sbu.se/contentassets/f8d620e0134c4277aff8f4d8245057d5/sv_smf_phq9_webb.pdf |

### Jag drar slutsatsen

- Använd den officiella PDF:en från PHQ Screeners som textkälla och ändra inte ordalydelsen. Licensen tillåter användning, men jag rekommenderar att juristen läser villkoren.
- Den svenska versionen är bara delvis validerad, och fråga 9 hade svarsproblem i den stora svenska studien. Det talar för att svar på fråga 9 inte ska tolkas mekaniskt utan alltid utlösa en tydlig stödväg (krisnummer, uppmaning att kontakta vården).

---

## 5. Krisnummer i Sverige (läget december 2026)

### Källan säger

| Linje | Nummer och kanal | Öppettider | Vem driver den och för vem | Källa (egen webbplats) |
|---|---|---|---|---|
| Mind Självmordslinjen | 90101, chatt | Dygnet runt | Mind, för personer med självmordstankar och för närstående | https://mind.se/hitta-hjalp/sjalvmordslinjen/ |
| Hjälplinjen | 90390 | Dygnet runt | Region Stockholm på regeringens uppdrag, med stöd av Folkhälsomyndigheten. För vuxna över 18 år. Operatörsavgift kan tillkomma | https://hjalplinjen.se/om-hjalplinjen och https://hjalplinjen.se/kontakt |
| 1177 | 1177 (telefon) | Dygnet runt | Sjukvårdsrådgivning, regionerna | https://www.1177.se/om-1177/ |
| 112 | 112 | Dygnet runt | SOS Alarm, vid akut fara för liv | https://www.sosalarm.se/112/ |
| Jourhavande medmänniska | 08-702 16 80, chatt | Telefon kl. 21-06. Chatt kl. 21-24 lördag, söndag, måndag och tisdag | Ideell förening, för alla som vill prata | https://www.jourhavande-medmanniska.se/ring-oss/ |
| Jourhavande präst | Via 112, chatt | Telefon kl. 21-06. Chatt kl. 20-24 | Svenska kyrkan, för alla | https://www.svenskakyrkan.se/jourhavandeprast |
| Ångestförbundet | 0708-65 76 65 | Telefontid kl. 13-18 | Ångestförbundet (ÅSS), patientförening | http://angest.se/ |
| ÅSS Göteborg, jourtelefon | 031-13 70 91 | Vardagar kl. 13-15 | Lokal förening | http://angest.se/ |

**Psykiatrisk akutmottagning**

- 1177:s nationella sida om stöd och hjälp säger att man ska kontakta en psykiatrisk akutmottagning eller ringa 112 vid allvarliga självmordstankar eller självmordsplaner: https://www.1177.se/liv--halsa/psykisk-halsa/att-soka-stod-och-hjalp/
- Hittade inte någon nationell 1177-sida som listar psykiatriska akutmottagningar. Mottagningarna är regionala och hittas via 1177:s vårdsökning för respektive region. Exempel från Region Stockholm: https://www.psykiatri.regionstockholm.se/vard-hos-oss/akut-hjalp/
- Mind har haft dynamisk kö sedan våren 2025 enligt egen sida (samma källa som ovan).

### Jag drar slutsatsen

- För en app för vuxna med ångest är den minsta rimliga listan: 112, 1177, Mind Självmordslinjen 90101 och Hjälplinjen 90390. Jourhavande medmänniska och Jourhavande präst passar som kvällsalternativ. Ångestförbundet passar som stöd, inte i en akutlista, eftersom öppettiderna är begränsade.
- Öppettider ändras. Appen bör länka till organisationernas egna sidor och ha en rutin för att kontrollera dem regelbundet.

---

## 6. Fly.io som driftleverantör för hälsodata i EU

### Källan säger

**Regioner**

- EU-regioner: Amsterdam (ams), Stockholm (arn), Paris (cdg) och Frankfurt (fra). London (lhr) ligger utanför EU. https://fly.io/docs/reference/regions/
- Stockholm (arn) finns, men är **inte** markerad som MPG-region. MPG-regioner i EU är ams och fra (samma källa).

**Managed Postgres**

- MPG har automatiska backuper, hög tillgänglighet och kryptering i vila och under överföring: https://fly.io/docs/mpg/
- Pris per månad: Developer (delad 1x, 256 MB) 4 dollar inklusive lagring, Basic (delad 2x, 1 GB) 38 dollar, Starter (delad 2x, 2 GB) 72 dollar. Lagring på andra planer än Developer kostar 0,28 dollar per GB och 30-dagarsmånad: https://fly.io/docs/mpg/
- Flys säkerhetsenkät: MPG-backuper ligger i AWS S3 i samma geografiska område som klustret. Volymer krypteras med LUKS2 (AES-256-XTS) med en nyckel per volym, och nycklarna hålls av Fly. Det finns inget alternativ med kundhanterade nycklar (DATA-7). Volymsnapshots lagras i AWS S3 us-east-1 oavsett region (DATA-6). Kontrollplandata och secrets hålls i USA. Fly åtar sig inte avtalsmässigt EU-only-behandling (COMPLIANCE-35): https://fly.io/legal/security-questionnaire/

**DPA och överföringsgrund**

- DPA:n är försignerad och finns självbetjänat i Trust Center i Flys dashboard, enligt säkerhetsenkäten: https://fly.io/legal/security-questionnaire/. Dokumentöversikt: https://fly.io/documents/. Hittade inte någon publik direktlänk till själva DPA-texten.
- Överföringsgrund: EU-US Data Privacy Framework, med SCC som reserv (säkerhetsenkäten, COMPLIANCE-3).
- DPF-registret: Fly.io, Inc. är aktivt deltagande (deltagare 9027, ursprungligen certifierat 9 augusti 2024): https://www.dataprivacyframework.gov/participant/9027
- Underbiträden: https://fly.io/legal/sub-processors/
- DPF:s giltighet prövas i målet Latombe (överklagande C-703/25 P), enligt EUR-Lex: https://eur-lex.europa.eu/eli/C/2025/6610/oj

**KMS och secrets**

- Fly har "fly secrets" för miljövariabler. Enligt säkerhetsenkäten hålls secrets i kontrollplanet i USA.
- Fly KMS aviserades i communityforumet 2024 som kommande: https://community.fly.io/t/fly-kms/21825. Hittade inte någon produkt i dagens dokumentation.
- Hittade inte någon källa om vilka EU-KMS-tjänster som "vanligen" används ihop med Fly.io.

**Jämförelse med EU-ägda alternativ**

| | Hanterad Postgres | KMS | CLOUD Act |
|---|---|---|---|
| Scaleway (Frankrike) | Ja, bland annat Paris, Amsterdam och Warszawa. Kryptering i vila med nyckel som Scaleway hanterar. https://www.scaleway.com/en/docs/managed-databases-for-postgresql-and-mysql/concepts/ Priser: https://www.scaleway.com/en/pricing/managed-databases/ | Key Manager med kundhanterade nycklar, 0,06 euro per nyckelversion och månad: https://www.scaleway.com/en/key-manager/ | Scaleway påstår att de inte omfattas: https://www.scaleway.com/en/european-visa/ (bolagets eget påstående) |
| UpCloud (Finland) | Ja, bland annat Helsingfors och Stockholm. Kryptering i vila, backuper på annan plats i regionen, inga kundhanterade nycklar. https://upcloud.com/docs/products/managed-postgresql/backups/ och https://upcloud.com/docs/products/managed-postgresql/encryption/ | Hittade inte någon KMS-produkt | Bolagets eget resonemang: https://upcloud.com/global/blog/us-cloud-act-corporate-structure-matters-data-sovereignty/ |
| Hetzner (Tyskland) | Hittade inte hanterad Postgres i Hetzner Cloud. Postgres-dokumentationen gäller webbhotell: https://docs.hetzner.com/managed/databases/postgresql/ | Hittade inte | Hittade inte något uttalande |

- CLOUD Act, lagtext: leverantörer under amerikansk jurisdiktion ska lämna ut data som finns i deras "possession, custody, or control", oavsett var datan lagras: https://www.law.cornell.edu/uscode/text/18/2713

### Jag drar slutsatsen

- Fly.io är ett amerikanskt bolag och omfattas därför av CLOUD Act, även om datan ligger i Frankfurt eller Amsterdam. Detta är min tolkning av lagtexten och bör bedömas av juristen.
- För hälsodata talar tre saker emot Fly som enda lösning: inga kundhanterade nycklar, secrets och snapshots i USA, och inget avtal om EU-only. Om Fly används bör Postgres-volymsnapshots stängas av eller ersättas, och känslig data krypteras på applikationsnivå med en nyckel hos en EU-leverantör.
- Scaleway är det enda av de tre EU-alternativen där jag hittade både hanterad Postgres och kundhanterad KMS. UpCloud har Postgres i Stockholm men ingen KMS.

---

## 7. Transaktionsmejl inom EU

### Källan säger

| | Scaleway Transactional Email | Brevo | Mailjet |
|---|---|---|---|
| Datalagring | Endast region Paris (fr-par). Allt innehåll, metadata, loggar och backuper stannar i EU, och inga underbiträden utanför EU. https://www.scaleway.com/en/developers/api/transactional-email och https://www.scaleway.com/en/docs/transactional-email/faq/ | Databaser i EU: OVH i Frankrike och Tyskland, samt Google Cloud i Belgien. SMTP-reläer på flera platser lagrar inte data. https://help.brevo.com/hc/en-us/articles/360001005510-Data-storage-location och https://www.brevo.com/ai/own-infrastructure/ | Google Cloud Platform i Frankfurt (Tyskland) och Saint-Ghislain (Belgien). https://www.mailjet.com/legal/security-privacy/ och https://documentation.mailjet.com/hc/en-us/articles/360042712274-Where-is-my-personal-data-stored |
| Ägarskap | Scaleway SAS, Paris (enligt DPA:n). Hittade inte koncernuppgift i primärkälla | Brevo-koncernens moderbolag är ett franskt SAS i Paris. https://www.brevo.com/legal/privacypolicy/. Uppgift om nya ägare (bland annat amerikanska General Atlantic, december 2025) kommer bara från en andrahandskälla: https://eusovereigntyscore.eu/en/vendors/brevo (ej verifierat) | Sinch AB (publ), Sverige. Mailjet ingår i Sinch Email tillsammans med Mailgun. https://www.mailjet.com/legal/privacy-policy/ |
| DPA | https://www-uploads.scaleway.com/DPA_2024_ENG_b0abb5cc26.pdf (via https://www.scaleway.com/en/contracts/) | Bilaga 3 i användarvillkoren: https://www.brevo.com/legal/termsofuse/ | Sinch DPA version 8: https://sinch.com/legal/terms-and-conditions/other-sinch-terms-conditions/data-processing-agreement/ |
| Underbiträden | Inga utanför EU för TEM (FAQ ovan) | Google Cloud (enligt datalagringssidan) | Google Cloud France SARL för datacenter: https://sinch.com/legal/data-protection-agreement-sub-processors/ |
| Pris cirka 5 000 mejl per månad | 0,25 euro per 1 000 mejl efter 300 inkluderade: https://www.scaleway.com/en/transactional-email-tem/ | Gratisplan med 300 mejl per dag: https://www.brevo.com/pricing/ | Gratis upp till 6 000 per månad (max 200 per dag). Starter 8,10 dollar per månad för 8 000: https://www.mailjet.com/pricing/ |
| DKIM, SPF, DMARC | Stöds: https://www.scaleway.com/en/transactional-email-tem/ | Brevo-kod, DKIM och DMARC krävs vid domänautentisering. SPF behövs främst vid dedikerad IP. https://help.brevo.com/hc/de/articles/12163873383186-Authentifizieren-Sie-Ihre-Dom%C3%A4ne-mit-Brevo-Brevo-Code-DKIM-DMARC och https://help.brevo.com/hc/en-us/articles/115000240344-Set-up-your-dedicated-IP-in-Brevo | SPF och DKIM via DNS-poster, DMARC med rekommendation att börja med p=none: https://documentation.mailjet.com/hc/en-us/articles/37251169295003--Quick-Start-with-Mailjet och https://documentation.mailjet.com/hc/en-us/articles/20531905163419-Understanding-DMARC |

- Sinch skriver i sin integritetspolicy att överföringar från EU sker med SCC, eller DPF eller bindande företagsbestämmelser hos mottagaren: https://www.mailjet.com/legal/privacy-policy/

### Jag drar slutsatsen

- Kostnad för 5 000 mejl per månad (min uträkning): Scaleway cirka 1,2 euro ((5 000 - 300) / 1 000 × 0,25). Brevo och Mailjet ryms i gratisplanerna om utskicket är jämnt fördelat (Mailjets gräns på 200 per dag ger högst cirka 6 000 per månad). Gratisplanerna kan ha andra begränsningar som jag inte har kontrollerat.
- Scaleway TEM har den tydligaste EU-hållningen: bara Paris, inga underbiträden utanför EU och ett europeiskt bolag.
- Brevo och Mailjet är europeiska bolag men använder Google Cloud, vars moderbolag är amerikanskt. Det kan ge CLOUD Act-exponering via underbiträdet. Det är min slutsats och bör bedömas av juristen.
- Transaktionsmejl från en ångestapp kan i sig avslöja hälsoinformation (att någon är användare). Ämnesrader och innehåll bör hållas neutrala oavsett leverantör.

---

## Källkonflikter och öppna luckor

**Källkonflikter**

- Ångestförbundets telefontid: 13-18 för förbundets linje och 13-15 för Göteborgsföreningens jourtelefon. Båda uppgifterna stämmer, det är olika linjer.
- Scaleway KMS-pris: en tidig webbsökning gav 0,85 euro (troligen HSM-relaterat). Scaleways egen sida säger 0,06 euro per nyckelversion och månad. Jag använder Scaleways siffra.
- Pawluck: katalogposten är daterad 2021, men citeringen anger avhandlingsår 2011. Jag anger 2011.
- Två svenska PHQ-9-texter är i omlopp (Pfizer och Karolinska). De skiljer sig i fråga 2 men inte i innebörden av fråga 9.

**Öppna luckor (hittade inte eller ej verifierat)**

- Publicerade resultat från NCT03205332 (CNT vid GAD).
- Watkins publicerade manual (bok) har jag inte läst. Stegen bygger på en studies metodavsnitt.
- n i Borkovec & Costello 1993, Hopko 2003, Behar 2003 och Stokes & Hirsch 2010 framgår inte av de abstract jag läste.
- Svensk valideringsstudie för PSWQ och avhandlingen av Breitholtz & Rondahl.
- Skriftlig licens för PSWQ från rättighetsinnehavaren.
- Gränsvärden för PSWQ-A och PSWQ-3, samt vilka tre frågor PSWQ-3 består av.
- En nationell 1177-sida som listar psykiatriska akutmottagningar.
- Publik direktlänk till Fly.io:s DPA.
- Vilka EU-KMS-tjänster som vanligen används med Fly.io.
- Brevos nuvarande ägarstruktur i primärkälla.
- Scaleways koncerntillhörighet i primärkälla.

---

## Källtabell

| # | Källa | Typ | URL |
|---|---|---|---|
| 1 | Watkins, Baeyens & Read 2009 | RCT, PubMed | https://pubmed.ncbi.nlm.nih.gov/19222314/ |
| 2 | Watkins & Moberly 2009 | Pilot-RCT, PMC | https://pmc.ncbi.nlm.nih.gov/articles/PMC2807031/ |
| 3 | Watkins m.fl. 2012 | RCT, PubMed | https://pubmed.ncbi.nlm.nih.gov/22085757/ |
| 4 | Funk m.fl. 2025 | RCT, PubMed | https://pubmed.ncbi.nlm.nih.gov/39837216/ |
| 5 | NCT03205332 | Studieregister | https://clinicaltrials.gov/study/NCT03205332 |
| 6 | Pawluck 2011 | Avhandling | https://doi.org/10.32920/ryerson.14660592 |
| 7 | Stöber & Borkovec 2002 | Terapistudie | https://doi.org/10.1023/a:1013845821848 |
| 8 | Stokes & Hirsch 2010 | Experiment | https://pubmed.ncbi.nlm.nih.gov/20381014/ |
| 9 | Stokes & Hirsch 2010, fulltext | PMC | https://pmc.ncbi.nlm.nih.gov/articles/PMC2996606/ |
| 10 | Spinhoven m.fl. 2018 | Metaanalys | https://pubmed.ncbi.nlm.nih.gov/29699700/ |
| 11 | Öst 1987 | Metodbeskrivning och översikt | https://pubmed.ncbi.nlm.nih.gov/3318800/ |
| 12 | Hayes-Skelton, Roemer, Orsillo & Borkovec 2013 | Översikt, PMC | https://pmc.ncbi.nlm.nih.gov/articles/PMC3797858/ |
| 13 | Common Language for Psychotherapy, Applied relaxation | Procedurbeskrivning | https://www.commonlanguagepsychotherapy.org/assets/accepted_procedures/appliedrelaxation.pdf |
| 14 | Lovas & Lovas 2007 | Klinisk artikel | https://pubmed.ncbi.nlm.nih.gov/17555655/ |
| 15 | Borkovec & Costello 1993 | RCT | https://pubmed.ncbi.nlm.nih.gov/8370856/ |
| 16 | Öst & Breitholtz 2000 | RCT | https://pubmed.ncbi.nlm.nih.gov/10937426/ |
| 17 | Arntz 2003 | RCT | https://pubmed.ncbi.nlm.nih.gov/12732372/ |
| 18 | Hoyer m.fl. 2009 | RCT | https://pubmed.ncbi.nlm.nih.gov/19218829/ |
| 19 | Dugas m.fl. 2010 | RCT | https://pubmed.ncbi.nlm.nih.gov/20171327/ |
| 20 | Wells m.fl. 2010 | Pilot-RCT | https://pubmed.ncbi.nlm.nih.gov/20060517/ |
| 21 | Hayes-Skelton, Roemer & Orsillo 2013 | RCT | https://pubmed.ncbi.nlm.nih.gov/23647281/ |
| 22 | Asselmann m.fl. 2024 | RCT | https://pubmed.ncbi.nlm.nih.gov/40655922/ |
| 23 | Siev & Chambless 2007 | Metaanalys | https://pubmed.ncbi.nlm.nih.gov/17663606/ |
| 24 | Hunot m.fl. 2007 | Cochrane-översikt | https://pubmed.ncbi.nlm.nih.gov/17253466/ |
| 25 | Cuijpers m.fl. 2014 | Metaanalys | https://pubmed.ncbi.nlm.nih.gov/24487344/ |
| 26 | Papola m.fl. 2024 | Nätverksmetaanalys | https://pubmed.ncbi.nlm.nih.gov/37851421/ |
| 27 | Meyer m.fl. 1990 | Originalartikel PSWQ | https://pubmed.ncbi.nlm.nih.gov/2076086/ |
| 28 | PSWQ-formulär, McGill | Formulär (sekundär) | https://www.mcgill.ca/psy/files/psy/pswq.pdf |
| 29 | Carlbring, PSWQ | Svensk översättning och licensuppgift (sekundär) | https://www.carlbring.se/fbanken/pswq/ |
| 30 | Svensk PSWQ, PDF | Formulär | https://www.carlbring.se/wp/wp-content/uploads/2024/01/PSWQ_Svensk_Penn_State_Worry_Questionnaire.pdf |
| 31 | Psykologuppsats, DiVA | Uppsats (sekundär) | https://www.diva-portal.org/smash/get/diva2:279528/FULLTEXT02 |
| 32 | Hopko m.fl. 2003 | Psykometri | https://pubmed.ncbi.nlm.nih.gov/12847777/ |
| 33 | Berle m.fl. 2011 | Psykometri | https://pubmed.ncbi.nlm.nih.gov/20806422/ |
| 34 | Kertz, Lee & Björgvinsson 2014 | Psykometri | https://pubmed.ncbi.nlm.nih.gov/24932640/ |
| 35 | Wilson m.fl. 2025 | Psykometri | https://link.springer.com/article/10.1007/s10862-025-10200-4 |
| 36 | Behar m.fl. 2003 | ROC-analys | https://pubmed.ncbi.nlm.nih.gov/12763391/ |
| 37 | PHQ Screeners, välj formulär | Rättighetsinnehavare | https://www.phqscreeners.com/select-screener |
| 38 | PHQ-9 svensk officiell PDF | Rättighetsinnehavare | https://www.phqscreeners.com/images/sites/g/files/g10060481/f/201412/PHQ9_Swedish%20for%20Sweden.pdf |
| 39 | PHQ Screeners, instruktioner | Rättighetsinnehavare | https://www.phqscreeners.com/images/sites/g/files/g10016261/f/201412/instructions.pdf |
| 40 | Region Halland, PHQ-9 | Regional kopia | https://terapirek.regionhalland.se/app/uploads/2020/01/PHQ-9.pdf |
| 41 | Karolinska-versionen PHQ-9 | Regional version | https://kunskapsstodforvardgivare.se/download/18.51f49f9317c1158e1c254a64/1635339853621/PHQ-9_1.pdf |
| 42 | Forsström m.fl. 2025 | Psykometri, PubMed | https://pubmed.ncbi.nlm.nih.gov/39806370/ |
| 43 | Forsström m.fl. 2025 | Fulltext | https://link.springer.com/article/10.1186/s12888-024-06417-4 |
| 44 | Pellas & Damberg 2021 | Diagnostisk studie | https://pubmed.ncbi.nlm.nih.gov/34754407/ |
| 45 | Hansson m.fl. 2009 | Jämförande studie | https://bjgp.org/content/59/566/e283 |
| 46 | SBU 2018 | Systematisk översikt, myndighet | https://www.sbu.se/contentassets/f8d620e0134c4277aff8f4d8245057d5/sv_smf_phq9_webb.pdf |
| 47 | Mind Självmordslinjen | Organisationens sida | https://mind.se/hitta-hjalp/sjalvmordslinjen/ |
| 48 | Hjälplinjen, om | Organisationens sida | https://hjalplinjen.se/om-hjalplinjen |
| 49 | Hjälplinjen, kontakt | Organisationens sida | https://hjalplinjen.se/kontakt |
| 50 | 1177, om 1177 | Organisationens sida | https://www.1177.se/om-1177/ |
| 51 | 1177, att söka stöd och hjälp | Organisationens sida | https://www.1177.se/liv--halsa/psykisk-halsa/att-soka-stod-och-hjalp/ |
| 52 | Region Stockholm, akut psykiatri | Regionens sida | https://www.psykiatri.regionstockholm.se/vard-hos-oss/akut-hjalp/ |
| 53 | SOS Alarm, 112 | Organisationens sida | https://www.sosalarm.se/112/ |
| 54 | Jourhavande medmänniska | Organisationens sida | https://www.jourhavande-medmanniska.se/ring-oss/ |
| 55 | Svenska kyrkan, Jourhavande präst | Organisationens sida | https://www.svenskakyrkan.se/jourhavandeprast |
| 56 | Ångestförbundet | Organisationens sida | http://angest.se/ |
| 57 | Fly.io regioner | Leverantörens dokumentation | https://fly.io/docs/reference/regions/ |
| 58 | Fly.io Managed Postgres | Leverantörens dokumentation | https://fly.io/docs/mpg/ |
| 59 | Fly.io säkerhetsenkät | Leverantörens dokument | https://fly.io/legal/security-questionnaire/ |
| 60 | Fly.io dokument | Leverantörens sida | https://fly.io/documents/ |
| 61 | Fly.io underbiträden | Leverantörens sida | https://fly.io/legal/sub-processors/ |
| 62 | DPF-registret, Fly.io | Myndighetsregister (USA) | https://www.dataprivacyframework.gov/participant/9027 |
| 63 | EUR-Lex, C-703/25 P | EU:s officiella publikation | https://eur-lex.europa.eu/eli/C/2025/6610/oj |
| 64 | Fly KMS, community | Leverantörens forum | https://community.fly.io/t/fly-kms/21825 |
| 65 | Scaleway Managed Databases, koncept | Leverantörens dokumentation | https://www.scaleway.com/en/docs/managed-databases-for-postgresql-and-mysql/concepts/ |
| 66 | Scaleway, databaspriser | Leverantörens sida | https://www.scaleway.com/en/pricing/managed-databases/ |
| 67 | Scaleway Key Manager | Leverantörens sida | https://www.scaleway.com/en/key-manager/ |
| 68 | Scaleway, European visa (CLOUD Act) | Leverantörens påstående | https://www.scaleway.com/en/european-visa/ |
| 69 | UpCloud Postgres, backuper | Leverantörens dokumentation | https://upcloud.com/docs/products/managed-postgresql/backups/ |
| 70 | UpCloud Postgres, kryptering | Leverantörens dokumentation | https://upcloud.com/docs/products/managed-postgresql/encryption/ |
| 71 | UpCloud, CLOUD Act | Leverantörens blogg | https://upcloud.com/global/blog/us-cloud-act-corporate-structure-matters-data-sovereignty/ |
| 72 | Hetzner, Postgres (webbhotell) | Leverantörens dokumentation | https://docs.hetzner.com/managed/databases/postgresql/ |
| 73 | 18 U.S.C. § 2713 (CLOUD Act) | Lagtext | https://www.law.cornell.edu/uscode/text/18/2713 |
| 74 | Scaleway TEM API, regioner | Leverantörens dokumentation | https://www.scaleway.com/en/developers/api/transactional-email |
| 75 | Scaleway TEM FAQ | Leverantörens dokumentation | https://www.scaleway.com/en/docs/transactional-email/faq/ |
| 76 | Scaleway TEM produktsida | Leverantörens sida | https://www.scaleway.com/en/transactional-email-tem/ |
| 77 | Scaleway avtal | Leverantörens sida | https://www.scaleway.com/en/contracts/ |
| 78 | Scaleway DPA 2024 | Avtal | https://www-uploads.scaleway.com/DPA_2024_ENG_b0abb5cc26.pdf |
| 79 | Brevo datalagring | Leverantörens hjälpsida | https://help.brevo.com/hc/en-us/articles/360001005510-Data-storage-location |
| 80 | Brevo infrastruktur | Leverantörens sida | https://www.brevo.com/ai/own-infrastructure/ |
| 81 | Brevo villkor med DPA (bilaga 3) | Avtal | https://www.brevo.com/legal/termsofuse/ |
| 82 | Brevo integritetspolicy | Leverantörens sida | https://www.brevo.com/legal/privacypolicy/ |
| 83 | EU Sovereignty Score, Brevo | Andrahandskälla | https://eusovereigntyscore.eu/en/vendors/brevo |
| 84 | Brevo priser | Leverantörens sida | https://www.brevo.com/pricing/ |
| 85 | Brevo domänautentisering | Leverantörens hjälpsida | https://help.brevo.com/hc/de/articles/12163873383186-Authentifizieren-Sie-Ihre-Dom%C3%A4ne-mit-Brevo-Brevo-Code-DKIM-DMARC |
| 86 | Brevo dedikerad IP (SPF) | Leverantörens hjälpsida | https://help.brevo.com/hc/en-us/articles/115000240344-Set-up-your-dedicated-IP-in-Brevo |
| 87 | Mailjet säkerhet och integritet | Leverantörens sida | https://www.mailjet.com/legal/security-privacy/ |
| 88 | Mailjet, var lagras data | Leverantörens hjälpsida | https://documentation.mailjet.com/hc/en-us/articles/360042712274-Where-is-my-personal-data-stored |
| 89 | Mailjet/Sinch integritetspolicy | Leverantörens sida | https://www.mailjet.com/legal/privacy-policy/ |
| 90 | Sinch DPA v8 | Avtal | https://sinch.com/legal/terms-and-conditions/other-sinch-terms-conditions/data-processing-agreement/ |
| 91 | Sinch underbiträden | Leverantörens sida | https://sinch.com/legal/data-protection-agreement-sub-processors/ |
| 92 | Mailjet priser | Leverantörens sida | https://www.mailjet.com/pricing/ |
| 93 | Mailjet snabbstart (SPF, DKIM) | Leverantörens hjälpsida | https://documentation.mailjet.com/hc/en-us/articles/37251169295003--Quick-Start-with-Mailjet |
| 94 | Mailjet DMARC | Leverantörens hjälpsida | https://documentation.mailjet.com/hc/en-us/articles/20531905163419-Understanding-DMARC |
