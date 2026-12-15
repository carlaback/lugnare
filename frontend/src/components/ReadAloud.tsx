/**
 * Uppläsning (D-031, D-036). Finns en inspelning av texten spelas den, med samma knapp. Annars
 * används webbläsarens talsyntes med en svensk röst. Finns ingen svensk röst visas inte knappen,
 * eftersom en engelsk röst som läser svenska är svår att förstå.
 */
import { useEffect, useRef, useState } from "react";
import { audioFor } from "@/lib/readAloud";

function swedishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang === "sv-SE") ?? voices.find((v) => v.lang.startsWith("sv")) ?? null;
}

function useSwedishVoice() {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(() => swedishVoice());
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoice(swedishVoice());
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  return voice;
}

export function ReadAloud({ text, audioSrc, label = "Lyssna" }: { text: string; audioSrc?: string; label?: string }) {
  const src = audioSrc ?? audioFor(text);
  const voice = useSwedishVoice();
  const [speaking, setSpeaking] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  // Sluta läsa när användaren lämnar sidan eller texten byts.
  useEffect(() => {
    return () => {
      audio.current?.pause();
      audio.current = null;
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setSpeaking(false);
    };
  }, [text]);

  if (!src && !voice) return null;

  function toggle() {
    if (speaking) {
      audio.current?.pause();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    if (src) {
      // En ny spelare varje gång, så att uppläsningen alltid börjar från början.
      const a = new Audio(src);
      a.addEventListener("ended", () => setSpeaking(false));
      a.addEventListener("error", () => setSpeaking(false));
      audio.current = a;
      void a.play().catch(() => setSpeaking(false));
      setSpeaking(true);
      return;
    }
    const synth = window.speechSynthesis;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice?.lang ?? "sv-SE";
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" className="btn min-h-[40px] px-3.5 text-sm" onClick={toggle} aria-pressed={speaking}>
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          {speaking ? <path d="M7 6h3v12H7zM14 6h3v12h-3z" /> : <path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6" />}
        </svg>
        {speaking ? "Sluta läsa" : label}
      </button>
      {/* AI-förordningen art. 50: syntetiskt ljud ska gå att känna igen som AI-genererat. */}
      {src && <span className="text-xs text-mut">AI-genererad röst</span>}
    </span>
  );
}
