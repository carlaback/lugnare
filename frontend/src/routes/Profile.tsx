/**
 * Profil: namn, teman, mål, läsbarhet och "Bara en sak idag". Allt går att ändra när som
 * helst. Kontot (passkeys, samtycke, utloggning) ligger under /konto.
 */
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ThemePicker } from "./Onboarding";
import { useProfile, useSettings, useUpdateProfile, useUpdateSettings } from "@/lib/queries";
import type { Profile as ProfileData, Settings } from "@/lib/schemas";

function Details({ profile }: { profile: ProfileData }) {
  const [name, setName] = useState(profile.name ?? "");
  const [goal, setGoal] = useState(profile.goal ?? "");
  const [themes, setThemes] = useState(profile.themes);
  const [saved, setSaved] = useState(false);
  const update = useUpdateProfile();
  function submit(e: FormEvent) {
    e.preventDefault();
    update.mutate(
      { name: name.trim() || null, goal: goal.trim() || null, themes },
      { onSuccess: () => setSaved(true) },
    );
  }
  return (
    <form className="card" onSubmit={submit}>
      <h2>Om dig</h2>
      <label htmlFor="p-name" className="mt-4 block font-semibold">
        Namn eller smeknamn <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id="p-name"
        className="field mt-1"
        value={name}
        maxLength={40}
        onChange={(e) => {
          setName(e.target.value);
          setSaved(false);
        }}
      />
      <p className="mt-4 font-semibold">Ålder</p>
      <p className="mt-1 text-mut">
        {profile.age_18 ? "Du har intygat att du är 18 år eller äldre." : "Du har inte intygat din ålder."}
      </p>
      <h3 className="mt-6">Vad vill du ha hjälp med?</h3>
      <div className="mt-2">
        <ThemePicker
          value={themes}
          onChange={(v) => {
            setThemes(v);
            setSaved(false);
          }}
        />
      </div>
      <label htmlFor="p-goal" className="mt-6 block font-semibold">
        Ditt mål <span className="font-normal text-mut">(frivilligt)</span>
      </label>
      <input
        id="p-goal"
        className="field mt-1"
        value={goal}
        maxLength={200}
        onChange={(e) => {
          setGoal(e.target.value);
          setSaved(false);
        }}
      />
      <button type="submit" className="btn btn-pri mt-5" disabled={themes.length === 0 || update.isPending}>
        Spara ändringarna
      </button>
      {themes.length === 0 && <p className="mt-2 text-sm text-mut">Välj minst ett tema.</p>}
      <p className="mt-2 font-semibold text-deep" role="status">
        {saved ? "Sparat." : ""}
      </p>
    </form>
  );
}

function Option<T extends string | number>({
  name,
  value,
  current,
  label,
  onPick,
}: {
  name: string;
  value: T;
  current: T;
  label: string;
  onPick: (v: T) => void;
}) {
  return (
    <label className="card flex min-h-[44px] cursor-pointer items-center gap-3 p-3">
      <input
        type="radio"
        name={name}
        className="h-5 w-5 accent-deep"
        checked={current === value}
        onChange={() => onPick(value)}
      />
      <span>{label}</span>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="card flex min-h-[44px] cursor-pointer items-center gap-3 p-3">
      <input
        type="checkbox"
        className="h-6 w-6 accent-deep"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

function Readability({ settings: saved }: { settings: Settings }) {
  const update = useUpdateSettings();
  // Valet syns direkt i formuläret och sparas sedan på kontot.
  const [settings, setSettings] = useState(saved);
  const set = (body: Parameters<typeof update.mutate>[0]) => {
    setSettings((s) => ({ ...s, ...body }));
    update.mutate(body);
  };
  return (
    <section className="card" aria-labelledby="read-title">
      <h2 id="read-title">Läsa och se</h2>
      <p className="mt-1 text-sm text-mut">Sparas på ditt konto och gäller på alla enheter.</p>
      <fieldset className="mt-4">
        <legend className="font-semibold">Textstorlek</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(["Normal", "Större", "Störst"] as const).map((label, i) => (
            <Option
              key={label}
              name="text-size"
              value={i}
              current={settings.text_size}
              label={label}
              onPick={(v) => set({ text_size: v })}
            />
          ))}
        </div>
      </fieldset>
      <div className="mt-4 grid gap-2">
        <Toggle label="Mindre rörelse" checked={settings.reduced_motion} onChange={(v) => set({ reduced_motion: v })} />
        <Toggle label="Högre kontrast" checked={settings.high_contrast} onChange={(v) => set({ high_contrast: v })} />
      </div>
      <fieldset className="mt-6">
        <legend className="font-semibold">Bara en sak idag</legend>
        <p className="mt-1 text-sm text-mut">
          Hem visar bara ditt nästa steg och Akut hjälp. Resten finns bakom &quot;Visa mer&quot;.
        </p>
        <div className="mt-2 grid gap-2">
          <Option
            name="one-thing"
            value="auto"
            current={settings.one_thing_mode}
            label="Den första veckan (förval)"
            onPick={(v) => set({ one_thing_mode: v })}
          />
          <Option
            name="one-thing"
            value="on"
            current={settings.one_thing_mode}
            label="Alltid"
            onPick={(v) => set({ one_thing_mode: v })}
          />
          <Option
            name="one-thing"
            value="off"
            current={settings.one_thing_mode}
            label="Aldrig, visa allt"
            onPick={(v) => set({ one_thing_mode: v })}
          />
        </div>
      </fieldset>
    </section>
  );
}

export function Profile() {
  const profile = useProfile();
  const settings = useSettings();
  if (!profile.data || !settings.data)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );
  return (
    <div className="wrap max-w-2xl py-8">
      <h1>Profil</h1>
      <div className="mt-6 space-y-5">
        <Details profile={profile.data} />
        <Readability settings={settings.data} />
        <section className="card">
          <h2>Konto och samtycke</h2>
          <p className="mt-1 text-mut">Passkeys, ditt samtycke och utloggning.</p>
          <Link to="/konto" className="btn mt-3">
            Till kontot
          </Link>
        </section>
      </div>
    </div>
  );
}
