#!/usr/bin/env node
/**
 * Genererar inspelningar av appens fasta texter med ElevenLabs (D-036).
 *
 *   ELEVENLABS_API_KEY=... npm run audio            # skapa det som saknas
 *   npm run audio -- --dry-run                      # visa vad som skulle skapas, utan API-nyckel
 *   ELEVENLABS_API_KEY=... npm run audio -- --prune # ta också bort filer för texter som inte finns längre
 *
 * Texterna hämtas från src/lib/readAloud.ts via Vite, så att de blir exakt desamma som sidorna visar.
 * Bara fast innehåll skickas till ElevenLabs, aldrig något användaren har skrivit.
 * Rösten väljs med ELEVENLABS_VOICE (namn, standard "Kalle") och modellen med ELEVENLABS_MODEL.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const audioDir = fileURLToPath(new URL("../public/audio/", import.meta.url));
const manifestPath = fileURLToPath(new URL("../src/audio-manifest.json", import.meta.url));
const API = "https://api.elevenlabs.io";

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const prune = args.has("--prune");
const voiceName = process.env.ELEVENLABS_VOICE ?? "Kalle";
const model = process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2";
const apiKey = process.env.ELEVENLABS_API_KEY;

async function loadTexts() {
  const vite = await createServer({ root, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
  try {
    const mod = await vite.ssrLoadModule("/src/lib/readAloud.ts");
    return mod.allReadAloudTexts().map((text) => ({ text, key: mod.textKey(text) }));
  } finally {
    await vite.close();
  }
}

async function api(path, init = {}) {
  const res = await fetch(API + path, { ...init, headers: { "xi-api-key": apiKey, ...init.headers } });
  if (!res.ok) {
    // Svaret kan innehålla detaljer om kontot, men aldrig nyckeln. Skriv bara status och meddelande.
    const body = await res.text().catch(() => "");
    throw new Error(`ElevenLabs svarade ${res.status} på ${path.split("?")[0]}: ${body.slice(0, 300)}`);
  }
  return res;
}

async function findVoice() {
  const res = await api(`/v2/voices?search=${encodeURIComponent(voiceName)}&page_size=100`);
  const { voices } = await res.json();
  const match = voices.filter((v) => v.name.trim().toLowerCase() === voiceName.toLowerCase());
  if (match.length === 0) {
    const names = voices.map((v) => v.name).join(", ") || "inga";
    throw new Error(`Hittade ingen röst som heter "${voiceName}". Liknande: ${names}`);
  }
  if (match.length > 1) throw new Error(`Flera röster heter "${voiceName}". Byt namn på en av dem i ElevenLabs.`);
  return match[0];
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const texts = await loadTexts();
const wanted = new Set(texts.map((t) => t.key));
const todo = texts.filter((t) => manifest[t.key]?.voice !== voiceName || manifest[t.key]?.model !== model);
const stale = Object.keys(manifest).filter((k) => !wanted.has(k));
const chars = todo.reduce((n, t) => n + t.text.length, 0);

console.log(`${texts.length} texter, ${todo.length} saknar inspelning med ${voiceName} (${chars} tecken).`);
if (stale.length) console.log(`${stale.length} inspelningar hör till texter som har ändrats eller tagits bort.`);

if (dryRun) process.exit(0);
if (!apiKey) {
  console.error("Sätt ELEVENLABS_API_KEY i miljön. Nyckeln ska aldrig in i repot.");
  process.exit(1);
}

await mkdir(audioDir, { recursive: true });
if (todo.length) {
  const voice = await findVoice();
  for (const [i, t] of todo.entries()) {
    const res = await api(`/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text: t.text, model_id: model }),
    });
    const file = `${t.key}.mp3`;
    await writeFile(audioDir + file, Buffer.from(await res.arrayBuffer()));
    manifest[t.key] = { file, voice: voiceName, model, chars: t.text.length };
    // Spara efter varje fil, så att en avbruten körning inte behöver göras om från början.
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`${i + 1}/${todo.length} ${file}`);
  }
}

if (prune) {
  for (const k of stale) delete manifest[k];
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const keep = new Set(Object.values(manifest).map((e) => e.file));
  for (const f of await readdir(audioDir)) {
    if (f.endsWith(".mp3") && !keep.has(f)) await rm(audioDir + f);
  }
  console.log(`Tog bort ${stale.length} gamla inspelningar.`);
}
console.log("Klart.");
