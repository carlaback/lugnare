/**
 * En lektion i kortformat (D-032): "Kort sagt" överst, sedan ett kort per skärm.
 * Läspositionen sparas på servern, så att användaren kommer tillbaka till samma kort.
 * Fördjupningen ligger hopfälld under "Läs mer". Allt går att lyssna på.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ReadAloud } from "@/components/ReadAloud";
import { api, ApiError } from "@/lib/api";
import { cardText, lessons, type Block, type Card } from "@/lib/content";
import { keys } from "@/lib/queries";
import { summaryText } from "@/lib/readAloud";
import { progressSchema } from "@/lib/schemas";

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.type === "list" ? (
          <ul key={i} className="mt-3 list-disc space-y-2 pl-5">
            {(b.items ?? []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : b.type === "note" ? (
          <p key={i} className="note note-ok mt-3">
            {b.text}
          </p>
        ) : (
          <p key={i} className="mt-3">
            {b.text}
          </p>
        ),
      )}
    </>
  );
}

function CardView({ card }: { card: Card }) {
  return (
    <>
      <h2>{card.title}</h2>
      <Blocks blocks={card.blocks} />
    </>
  );
}

export function Lesson() {
  const { key = "" } = useParams();
  const lesson = lessons[key];
  const qc = useQueryClient();
  const navigate = useNavigate();
  const progress = useQuery({
    queryKey: ["lesson-progress", key],
    queryFn: () => api("GET", `/api/lessons/${encodeURIComponent(key)}/progress`, progressSchema),
    enabled: Boolean(lesson),
    retry: false,
  });
  const [position, setPos] = useState<number | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const save = useMutation({
    mutationFn: (body: { position: number; completed?: boolean }) =>
      api("PUT", `/api/lessons/${encodeURIComponent(key)}/progress`, progressSchema, body),
    onSuccess: (data, body) => {
      qc.setQueryData(["lesson-progress", key], data);
      if (body.completed) {
        void qc.invalidateQueries({ queryKey: keys.home });
        void qc.invalidateQueries({ queryKey: keys.program });
      }
    },
  });

  if (!lesson || progress.error) {
    const closed = progress.error instanceof ApiError && progress.error.status === 404;
    return (
      <div className="wrap py-10">
        <h1>{closed ? "Lektionen är inte öppen än" : "Lektionen finns inte"}</h1>
        <Link to="/hem" className="btn mt-4">
          Till Hem
        </Link>
      </div>
    );
  }
  // Börja där användaren slutade. En läst lektion börjar om från första kortet.
  const saved = progress.data;
  const pos = position ?? (saved ? (saved.completed ? 0 : Math.min(saved.position, lesson.cards.length - 1)) : null);
  if (pos === null)
    return (
      <p className="wrap py-12 text-mut" role="status">
        Laddar …
      </p>
    );

  const card = lesson.cards[pos];
  const last = pos === lesson.cards.length - 1;
  function goTo(next: number) {
    setPos(next);
    save.mutate({ position: next });
    cardRef.current?.focus();
  }
  function finish() {
    save.mutate(
      { position: lesson!.cards.length, completed: true },
      { onSuccess: () => navigate("/hem", { state: { lessonDone: key } }) },
    );
  }

  return (
    <article className="wrap max-w-2xl py-8">
      <Link to="/hem" className="text-sm">
        ← Hem
      </Link>
      <p className="mt-4 text-sm text-mut">Ungefär {lesson.minutes} minuter</p>
      <h1 className="mt-1">{lesson.title}</h1>

      <section className="card mt-5 bg-sky" aria-labelledby="kort-sagt">
        <h2 id="kort-sagt" className="text-lg">
          Kort sagt
        </h2>
        <p className="mt-2 text-lg">{lesson.summary.join(" ")}</p>
        <div className="mt-3">
          <ReadAloud text={summaryText(lesson)} label="Lyssna på Kort sagt" />
        </div>
      </section>

      {card && (
        <section className="card mt-5 min-h-[260px]" aria-live="polite">
          <p className="text-sm font-semibold text-mut">
            Kort {pos + 1} av {lesson.cards.length}
          </p>
          <div ref={cardRef} tabIndex={-1} className="mt-2 outline-none">
            <CardView card={card} />
          </div>
          <div className="mt-4">
            <ReadAloud text={cardText(card)} />
          </div>
        </section>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {last ? (
          <button type="button" className="btn btn-pri" onClick={finish} disabled={save.isPending}>
            Klar, tillbaka till Hem
          </button>
        ) : (
          <button type="button" className="btn btn-pri" onClick={() => goTo(pos + 1)}>
            Nästa kort →
          </button>
        )}
        {pos > 0 && (
          <button type="button" className="btn" onClick={() => goTo(pos - 1)}>
            ← Förra
          </button>
        )}
      </div>

      {/* MDR: hänvisning till vården, inte en bedömning av användaren. */}
      {lesson.care.map((text) => (
        <p key={text} className="note mt-6">
          {text}
        </p>
      ))}

      {lesson.readMore.length > 0 && (
        <details className="card mt-8">
          <summary className="cursor-pointer font-bold">Läs mer</summary>
          {lesson.readMore.map((c) => (
            <div key={c.title} className="mt-4">
              <CardView card={c} />
            </div>
          ))}
        </details>
      )}
    </article>
  );
}
