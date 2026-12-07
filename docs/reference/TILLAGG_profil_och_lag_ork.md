# Tillägg till uppdraget: profil, teman och låg ork

Använd det här om du redan har börjat bygga utifrån PROMPT_claude_code.md. Den uppdaterade versionen av den filen innehåller samma sak i sin helhet. Läs den igen och uppdatera `docs/PLAN.md` innan du ändrar kod.

## 1. Verktyg, aldrig diagnos
- Appen ställer inga diagnoser, sätter inga etiketter på användaren och väljer aldrig tema åt användaren utifrån svar.
- Skattningar (GAD-7, PHQ-9) visas som "så har du mått de senaste två veckorna", med en graf över tid. Nivågränser används bara internt och i säkerhetsreglerna.
- Språkregler: skriv "verktyg", "övningar", "hjälp", "det du vill ha hjälp med". Undvik "diagnos", "behandling", "symtom", "patient", "du har GAD" och "din ångesttyp", utom i Läs mer och vid hänvisning till vården. Lägg ett test som söker efter förbjudna ord i innehåll och UI-text.

## 2. Profil
- Namn eller smeknamn (frivilligt), kryssrutan "18 år eller äldre" (ingen exakt ålder) och valda teman. Allt kan ändras under Profil.

## 3. Teman
- Användaren väljer ett eller flera: Oro som inte släpper (`worry`), Plötsliga ångestattacker (`panic`), Oro i sociala situationer (`social`), Oro för min hälsa (`health`), Sömn och grubbel (`sleep`).
- Bara `worry` har fullt 4-veckorsprogram nu. Övriga visar taggade övningar och läsning, och texten "Fler verktyg för det här kommer".
- Datamodell: tema → program → veckor → lektioner och uppgifter. Övningar har taggar med teman. Hem och Övningar filtreras efter valda teman, men allt finns kvar och kan användas fritt.

## 4. Låg ork (krav, inte extra)
- Välkomstflöde med en fråga eller ett beslut per skärm. GAD-7 visas en fråga i taget.
- Varje lektion börjar med "Kort sagt" (högst tre meningar). Sedan kommer kort med en tanke per skärm och "Läs mer" för fördjupning. Högst 5 minuter per lektion.
- Uppläsning på varje lektion och övning (Web Speech API, svensk röst) och stöd för inspelat ljud senare.
- Läget "Bara en sak idag", på som standard de första dagarna: Hem visar bara hälsning, nästa steg och Akut hjälp.
- Högst tre huvudval per skärm. Appen sparar läsposition, påbörjade formulär och timers.
- Inställningar för textstorlek, minskad rörelse och högkontrast, sparade på kontot.
- E2E-test: dagens nästa steg ska nås med högst tre tryck från Hem.

Säkerhetsreglerna, krisknappen och alla säkerhetskrav gäller oförändrat.
