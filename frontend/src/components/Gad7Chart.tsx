/**
 * GAD-7 över tid, med zonerna för de fyra banden (0–4, 5–9, 10–14, 15–21).
 * Zonerna har inga etiketter i grafen (D-024). En tabell med samma data finns för
 * skärmläsare och för den som vill läsa siffrorna.
 */
import type { Point } from "@/lib/schemas";

const W = 640;
const H = 240;
const M = { l: 34, r: 16, t: 14, b: 30 };
const ZONES: [number, number, string][] = [
  [0, 5, "var(--leaf)"],
  [5, 10, "color-mix(in srgb, var(--leaf) 50%, var(--acc))"],
  [10, 15, "color-mix(in srgb, var(--acc) 70%, var(--leaf))"],
  [15, 21, "var(--acc)"],
];
const dateFmt = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" });

export function Gad7Chart({ points }: { points: Point[] }) {
  const pw = W - M.l - M.r;
  const ph = H - M.t - M.b;
  const y = (v: number) => M.t + ph - (v / 21) * ph;
  const n = Math.max(points.length, 4);
  const x = (i: number) => M.l + (i * pw) / (n - 1);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.total)}`).join(" ");

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Graf över mätningarna över tid">
        {ZONES.map(([a, b, color]) => (
          <rect key={a} x={M.l} y={y(b)} width={pw} height={y(a) - y(b)} fill={color} opacity={0.13} />
        ))}
        {[0, 5, 10, 15, 21].map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="var(--line)" />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--mut)">
              {v}
            </text>
          </g>
        ))}
        {points.length > 1 && <path d={path} fill="none" stroke="var(--deep)" strokeWidth="3" />}
        {points.map((p, i) => (
          <g key={p.id}>
            <circle cx={x(i)} cy={y(p.total)} r="6" fill="var(--deep)" stroke="var(--bg)" strokeWidth="2" />
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--mut)">
              {dateFmt.format(new Date(p.taken_on))}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        <table>
          <caption>Mätningarna</caption>
          <thead>
            <tr>
              <th>Datum</th>
              <th>Poäng av 21</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.id}>
                <td>{p.taken_on}</td>
                <td>{p.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figcaption>
    </figure>
  );
}
