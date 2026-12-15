/**
 * Språkregler (D-024): appen är ett verktyg och ställer ingen diagnos.
 * Testet söker efter förbjudna ord i innehållet (content/) och i UI-texterna (src/).
 *
 * Undantag, där orden får förekomma:
 * - fält som heter readMore eller care i innehållsfilerna (Läs mer och hänvisning till vården)
 * - juridiska texter i content/legal/, där "behandling av personuppgifter" är en term i GDPR
 * - kod mellan kommentarerna språkregel-undantag:start och språkregel-undantag:slut
 * - kodkommentarer och testfiler
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const FORBIDDEN = [/diagnos/i, /behandling/i, /symtom/i, /patient/i, /du har gad/i, /din ångesttyp/i];
const ROOT = join(process.cwd(), "..");
const EXEMPT_KEYS = new Set(["readMore", "care", "note", "statusNote", "source", "sources", "reviewNote"]);

function files(dir: string, ext: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return files(p, ext);
    return p.endsWith(ext) ? [p] : [];
  });
}

/** Alla strängar i en JSON-struktur, utom under undantagna nycklar. */
function strings(value: unknown, path = ""): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => (EXEMPT_KEYS.has(k) ? [] : strings(v, `${path}.${k}`)));
  }
  return [];
}

/** Text i en TSX-fil som kan visas för användaren: utan kommentarer och undantagna block. */
function uiText(source: string): string {
  return source
    .replace(/\{?\/\*\s*språkregel-undantag:start[\s\S]*?språkregel-undantag:slut\s*\*\/\}?/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

function violations(text: string): string[] {
  return FORBIDDEN.filter((re) => re.test(text)).map((re) => re.source);
}

describe("språkregler", () => {
  it("innehållet i content/ använder inte förbjudna ord", () => {
    const found: string[] = [];
    for (const file of files(join(ROOT, "content"), ".json")) {
      const rel = relative(ROOT, file);
      if (rel.startsWith(join("content", "legal"))) continue;
      for (const s of strings(JSON.parse(readFileSync(file, "utf-8")))) {
        for (const word of violations(s.text)) found.push(`${rel}${s.path}: ${word}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("UI-texterna i src/ använder inte förbjudna ord", () => {
    const found: string[] = [];
    for (const file of files(join(process.cwd(), "src"), ".tsx")) {
      if (file.endsWith(".test.tsx")) continue;
      for (const word of violations(uiText(readFileSync(file, "utf-8")))) {
        found.push(`${relative(ROOT, file)}: ${word}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("hittar förbjudna ord och respekterar undantagen", () => {
    expect(violations("Du har GAD")).toEqual(["du har gad"]);
    expect(strings({ readMore: "diagnos", text: "symtom" })).toEqual([{ path: ".text", text: "symtom" }]);
    expect(uiText("a {/* språkregel-undantag:start */} diagnos {/* språkregel-undantag:slut */} b")).toBe("a  b");
  });
});
