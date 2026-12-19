"use client";
import { useState, useEffect, useRef } from "react";
import {
  Clock3,
  Moon,
  Sparkles,
  X,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { requestCatalogue, useTaste, webTitle } from "@/lib/recs/client";
import {
  type Title,
  type Category,
  categories,
  moods,
  keyOf,
} from "@/lib/recs/model";
import {
  type Filters,
  pickTonight,
  budgets,
  company,
  services,
  runtime,
} from "@/lib/recs/picker";
import styles from "./taste-panel.module.css";

export function TasteDNA() {
  const {
    taste: { dna },
    hidden,
    snooze,
    loaded,
  } = useTaste();
  return (
    <section data-glass="panel" className={styles.dna}>
      <h3>
        <Sparkles size={18} aria-hidden /> Taste DNA
      </h3>
      {!loaded ? (
        <p>Reading your lists…</p>
      ) : dna.count ? (
        <>
          <p>
            Based on {dna.count} distinct {dna.count === 1 ? "title" : "titles"}{" "}
            you liked or saved. Counts can overlap across genres.
          </p>
          {dna.genres.map(([name, n]) => (
            <div className={styles.bar} key={name}>
              <span>{name}</span>
              <span aria-hidden>
                <i style={{ width: (100 * n) / dna.genres[0][1] + "%" }} />
              </span>
              <b>{n}</b>
            </div>
          ))}
          <div className={styles.chips}>
            {dna.themes.map(([name]) => (
              <span key={name}>{name}</span>
            ))}
          </div>
        </>
      ) : (
        <p>
          Like a film or add one to your watchlist to discover your favourite
          genres and themes.
        </p>
      )}
      {Object.keys(hidden).length > 0 && (
        <button data-glass="button" className={styles.button} onClick={() => snooze()}>
          <RotateCcw size={16} />
          Restore skipped titles ({Object.keys(hidden).length})
        </button>
      )}
    </section>
  );
}

export function Tonight({
  pool,
  open,
}: {
  pool: Title[];
  open: (title: ReturnType<typeof webTitle>) => void;
}) {
  const { taste, hidden, snooze, notice, loaded } = useTaste();
  const [expanded, expand] = useState(false);
  const [filters, set] = useState<Filters>({
    type: "All",
    feeling: "Any mood",
    limit: 0,
    service: 0,
    region: "US",
    group: "Just me",
  });
  const [seen, remember] = useState<string[]>([]);
  const [pick, choose] = useState<Title>();
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const sequence = useRef(0);
  function change(part: Partial<Filters>) {
    sequence.current++;
    set((old) => ({ ...old, ...part }));
    remember([]);
    choose(undefined);
    say("");
    wait(false);
  }
  useEffect(() => {
    function sync() {
      try {
        const region = localStorage.getItem("dobinge_active_region");
        if (region && /^[A-Z]{2}$/.test(region)) change({ region });
      } catch {}
    }
    sync();
    window.addEventListener("dobinge:region", sync);
    return () => {
      sequence.current++;
      window.removeEventListener("dobinge:region", sync);
    };
  }, []);
  async function draw() {
    const id = ++sequence.current;
    wait(true);
    say("");
    try {
      const next = await pickTonight(
        pool,
        filters,
        taste,
        seen,
        requestCatalogue,
      );
      if (id !== sequence.current) return;
      if (!next) {
        say("No more verified matches. Try another mood, time or service.");
        return;
      }
      choose(next);
      remember((items) => [...items, keyOf(next)]);
    } catch (e) {
      if (id === sequence.current)
        say(e instanceof Error ? e.message : "Couldn’t check those filters.");
    } finally {
      if (id === sequence.current) wait(false);
    }
  }
  const result = pick && !taste.exclude.has(keyOf(pick)) ? pick : null;
  const count = Object.keys(hidden).length;
  return (
    <section data-glass="panel" className={styles.panel} aria-label="Pick for me">
      <div className={styles.head}>
        <div className={styles.icon}>
          <Sparkles size={23} />
        </div>
        <div style={{ flex: 1 }}>
          <h3>Pick for me</h3>
          <p>
            {taste.dna.count
              ? "Your taste, your plans, one pick."
              : "Tell us what fits tonight. We’ll choose one title."}
          </p>
        </div>
        <button data-glass="button"
          className={styles.button}
          aria-expanded={expanded}
          onClick={() => {
            if (!expanded) {
              try {
                change({
                  region: localStorage.getItem("dobinge_active_region") || "US",
                });
              } catch {}
            }
            expand(!expanded);
          }}
        >
          {expanded ? (
            <>
              <X size={16} />
              Close
            </>
          ) : (
            <>
              <SlidersHorizontal size={16} />
              Choose filters
            </>
          )}
        </button>
      </div>
      {expanded && (
        <div className={styles.body}>
          <div className={styles.inputs}>
            <label>
              Format
              <select data-glass="input"
                value={filters.type}
                onChange={(e) => change({ type: e.target.value as Category })}
              >
                {categories.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Mood
              <select data-glass="input"
                value={filters.feeling}
                onChange={(e) => change({ feeling: e.target.value })}
              >
                {Object.keys(moods).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Time available
              <select data-glass="input"
                value={filters.limit}
                onChange={(e) => change({ limit: +e.target.value })}
              >
                {budgets.map((n) => (
                  <option value={n} key={n}>
                    {n ? "Up to " + n + " min" : "Any length"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Watching with
              <select data-glass="input"
                value={filters.group}
                onChange={(e) => change({ group: e.target.value })}
              >
                {Object.keys(company).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Streaming in {filters.region}
              <select data-glass="input"
                value={filters.service}
                onChange={(e) => change({ service: +e.target.value })}
              >
                {services.map(([id, n]) => (
                  <option key={id} value={id}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!!filters.limit && (
            <p>For a series the time limit applies to one episode.</p>
          )}
          {filters.group === "Family" && (
            <p>
              Family favours shared genres. Check age ratings before watching.
            </p>
          )}
          <div aria-live="polite">
            {result && (
              <div className={styles.result}>
                {result.poster && (
                  <img
                    src={"https://image.tmdb.org/t/p/w342" + result.poster}
                    alt=""
                  />
                )}
                <div>
                  <h3>{result.name}</h3>
                  <p>
                    {[
                      result.year,
                      result.kind === "movie" ? "Movie" : "Series",
                      runtime(result)
                        ? runtime(result) +
                          " min" +
                          (result.kind === "tv" ? " per episode" : "")
                        : "",
                      result.genres.slice(0, 2).join(" · "),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p>
                    <b>Why this pick? </b>
                    {taste.why(result)}
                  </p>
                  <button data-glass="button"
                    className={styles.button}
                    onClick={() => open(webTitle(result))}
                  >
                    View details
                  </button>
                </div>
              </div>
            )}
            {message && <p>{message}</p>}
          </div>
          <div className={styles.actions}>
            <button data-glass="selected"
              className={styles.primary}
              disabled={busy || !loaded}
              onClick={draw}
            >
              {busy ? <Clock3 size={17} /> : <Sparkles size={17} />}
              {busy
                ? "Checking titles…"
                : result
                  ? "Pick another"
                  : "Find my pick"}
            </button>
            {result && (
              <button data-glass="button"
                className={styles.button}
                disabled={busy}
                onClick={() => {
                  snooze(keyOf(result));
                  choose(undefined);
                  say("");
                }}
              >
                <Moon size={16} />
                Not tonight
              </button>
            )}
          </div>
        </div>
      )}
      {(count > 0 || notice) && (
        <div className={styles.actions}>
          <p role="status">{notice || count + " hidden for tonight"}</p>
          {count > 0 && (
            <button data-glass="button"
              className={styles.button}
              onClick={() => {
                snooze();
                remember([]);
              }}
            >
              Restore skipped titles
            </button>
          )}
        </div>
      )}
    </section>
  );
}
