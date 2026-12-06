# Research-prompt: underlag till Lugnare

Klistra in allt under strecket i Grok och i Claude i webbläsaren (med webbsökning påslagen). Låt dem arbeta var för sig och jämför svaren. Där de är oense gäller den som har en primärkälla. Spara svaren som `docs/research/svar-grok.md` och `docs/research/svar-claude.md`.

---

Du hjälper till med faktaunderlag till en svensk självhjälpsapp för vuxna med lindrig till måttlig oro och generaliserat ångestsyndrom (GAD). Appen bygger på KBT. Underlaget ska granskas av en psykolog och en jurist, så noggrannhet går före omfång.

## Regler för svaret

1. **Varje påstående behöver en källa** med fullständig URL. Föredra primärkällor: originalartikel, PubMed/PMC, förlagets eller upphovsrättsinnehavarens egen sida, myndighetens egen sida.
2. **Skilj tydligt på** "källan säger" och "jag drar slutsatsen". Hitta du inte något, skriv "hittade inte". Gissa aldrig.
3. **Citera inte långa stycken.** Sammanfatta med egna ord. Ett kort citat på högst en mening är okej när ordalydelsen spelar roll.
4. Ange för varje studie: författare, år, design (RCT, metaanalys, experiment, pilot), antal deltagare, population (GAD, depression, friska, studenter) och huvudresultat med effektstorlek om den finns.
5. Svara på svenska, ett avsnitt per fråga, och avsluta med en tabell över alla källor.

## Frågor

### 1. Konkret tänkande (concreteness training) vid oro och GAD
- Vilka randomiserade studier finns om *concreteness training* eller konkret jämfört med abstrakt tänkande (Watkins m.fl.)? Gäller någon av dem **oro eller GAD**, inte bara depression och grubbel?
- Finns metaanalyser? Vad blev effekten på oro, mätt till exempel med PSWQ?
- Hur går övningen till steg för steg i den publicerade manualen? Sammanfatta stegen, kopiera dem inte.
- Vilken evidensnivå är rimlig vid GAD: stark, måttlig eller begränsad (stark = flera RCT:er eller metaanalyser vid GAD, måttlig = enstaka RCT vid GAD eller starkt stöd i närliggande grupper, begränsad = experiment, pilotstudier eller klinisk praxis)?

### 2. Snabbavslappning som del av tillämpad avslappning (Öst)
- Beskriv stegen i tillämpad avslappning enligt Öst (1987) och senare manualer, särskilt snabbavslappningen (*rapid relaxation*, 20–30 sekunder).
- Finns studier som utvärderar snabbavslappning **fristående**, utan de tidigare stegen? Eller bara som del av hela metoden?
- Vilka RCT:er och metaanalyser stöder tillämpad avslappning vid GAD? Inkludera Borkovec och Costello 1993, Arntz 2003 och Dugas m.fl. 2010 om de är relevanta, plus nyare.

### 3. PSWQ (Penn State Worry Questionnaire)
- Originalkälla (Meyer, Miller, Metzger och Borkovec 1990): antal frågor, svarsskala, omvänt poängsatta frågor, poängintervall.
- Finns en **validerad svensk översättning**? Vem gjorde den, var är den publicerad och vilka psykometriska egenskaper har den? Länka till publikationen.
- **Licens:** får PSWQ användas fritt i en kommersiell eller gratis digital app? Vem äger upphovsrätten och finns ett krav på tillstånd? Ange källan för licensuppgiften.
- Finns en kortversion (till exempel PSWQ-8 eller PSWQ-3) med stöd i forskningen? Vilka gränsvärden föreslås, om några?

### 4. PHQ-9 på svenska
- Var finns den **officiella svenska versionen** av PHQ-9 (Pfizer/PHQ Screeners eller annan utgivare)? Länka till källan.
- Licens för användning i en digital app.
- Är den svenska versionen validerad? Ange studie.
- Hur formuleras fråga 9 i den officiella svenska versionen? Ange källan, så att den kan jämföras ord för ord. Skriv inte av hela formuläret.

### 5. Krisnummer i Sverige (aktuellt läge december 2026)
Kontrollera på varje organisations egen webbplats och ange öppettider:
- Mind Självmordslinjen: nummer 90101, chatt, öppettider.
- Hjälplinjen 90390: vem driver den, för vem och öppettider.
- 1177 Vårdguiden på telefon, och var man hittar närmaste psykiatriska akutmottagning.
- 112.
- Finns andra linjer som bör finnas med i en app för vuxna med ångest (till exempel Jourhavande medmänniska, Jourhavande präst eller Ångestförbundets stödtelefon)?

### 6. Fly.io som driftleverantör för hälsodata i EU
- Vilka EU-regioner har Fly.io idag? Finns Stockholm (`arn`)?
- Erbjuder Fly.io hanterad Postgres i EU-regioner? Hur fungerar backup och kryptering i vila, och vad kostar en liten instans?
- Fly.io:s **DPA**: länk. Vilken överföringsgrund används för överföring till USA (SCC, EU–US Data Privacy Framework)? Är Fly.io certifierat under DPF? Kontrollera på dataprivacyframework.gov.
- Har Fly.io en egen KMS eller secrets-lösning som kan hålla en huvudnyckel? Om inte, vilka KMS-tjänster i EU används vanligen ihop med Fly.io?
- Jämför kort med ett EU-ägt alternativ (Scaleway, UpCloud eller Hetzner) när det gäller hanterad Postgres, KMS och om leverantören omfattas av CLOUD Act.

### 7. Transaktionsmejl inom EU
- Jämför Scaleway Transactional Email, Brevo och Mailjet: var datan lagras, ägarskap (EU eller USA), länk till DPA, pris för cirka 5 000 mejl per månad och stöd för DKIM/SPF/DMARC.
