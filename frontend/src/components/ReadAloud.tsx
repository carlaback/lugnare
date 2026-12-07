/**
 * Uppläsning (D-031). Använder webbläsarens talsyntes med en svensk röst. Finns ingen
 * svensk röst visas inte knappen, eftersom en engelsk röst som läser svenska är svår
 * att förstå. Med audioSrc spelas en inspelad fil i stället, med transkriptionen synlig.
 */
import { useEffect, useState } from "react";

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
  const voice = useSwedishVoice();
  const [speaking, setSpeaking] = useState(false);

  // Sluta läsa när användaren lämnar sidan eller texten byts.
  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [text]);

  if (audioSrc) {
    return (
      <figure className="mt-2">
        <audio controls preload="none" src={audioSrc} className="w-full">
          <track kind="captions" />
        </audio>
        <details className="mt-1 text-sm">
          <summary className="cursor-pointer">Visa texten</summary>
          <p className="mt-1">{text}</p>
        </details>
      </figure>
    );
  }
  if (!voice) return null;

  function toggle() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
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
    <button type="button" className="btn min-h-[40px] px-3.5 text-sm" onClick={toggle} aria-pressed={speaking}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        {speaking ? <path d="M7 6h3v12H7zM14 6h3v12h-3z" /> : <path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6" />}
      </svg>
      {speaking ? "Sluta läsa" : label}
    </button>
  );
}
