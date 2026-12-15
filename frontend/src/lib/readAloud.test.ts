import { describe, expect, it } from "vitest";
import manifest from "@/audio-manifest.json";
import { exercises, lessons } from "@/lib/content";
import { allReadAloudTexts, audioFor, exerciseText, introText, summaryText, textKey } from "@/lib/readAloud";

describe("uppläsning", () => {
  it("ger samma nyckel för samma text och olika för olika texter", () => {
    expect(textKey("Kort sagt.")).toBe(textKey("Kort sagt."));
    expect(textKey("Kort sagt.")).not.toBe(textKey("Kort sagt"));
    expect(textKey("å")).toMatch(/^[0-9a-f]{14}$/);
  });

  it("samlar alla texter som har en Lyssna-knapp", () => {
    const texts = allReadAloudTexts();
    expect(texts).toContain(introText());
    for (const lesson of Object.values(lessons)) expect(texts).toContain(summaryText(lesson));
    for (const e of exercises) expect(texts).toContain(exerciseText(e));
    expect(new Set(texts.map(textKey)).size).toBe(texts.length);
  });

  it("har en ljudfil för varje inspelning i manifestet", () => {
    const files = Object.keys(import.meta.glob("../../public/audio/*.mp3")).map((p) => p.split("/").pop());
    for (const entry of Object.values(manifest as Record<string, { file: string }>)) {
      expect(files).toContain(entry.file);
    }
  });

  it("faller tillbaka på talsyntes när en text saknar inspelning", () => {
    expect(audioFor("En text som aldrig har spelats in.")).toBeNull();
  });
});
