export function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className="h-[30px] w-[30px]">
      <circle cx="16" cy="16" r="15" fill="var(--sky)" />
      <path d="M5 19c4-5 7-5 11 0s7 5 11 0" fill="none" stroke="var(--deep)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16" cy="11" r="3" fill="var(--acc)" />
    </svg>
  );
}

/** Mjuka kullar i toppen, som i prototypen. */
export function Hills() {
  return (
    <svg className="block h-16 w-full" viewBox="0 0 1200 64" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 30C150 6 300 6 450 24S750 48 900 26 1100 8 1200 20V64H0z"
        fill="color-mix(in srgb,var(--leaf) 35%,var(--sky))"
      />
      <path d="M0 44C200 26 380 30 560 44S900 60 1200 38V64H0z" fill="color-mix(in srgb,var(--leaf) 60%,var(--sky))" />
      <path d="M0 56C260 46 520 50 760 58S1050 60 1200 54V64H0z" fill="var(--bg)" />
    </svg>
  );
}

export function Hero({ children }: { children: React.ReactNode }) {
  return (
    <section className="bg-sky">
      <div className="wrap pt-8 pb-4 md:pt-11">{children}</div>
      <Hills />
    </section>
  );
}
