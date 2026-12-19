"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import {
  emptyVault,
  type Title,
  type List,
  lists,
  normalize,
  genreMap,
  keyOf,
  unique,
} from "./model";
import { activeSnoozes, makeTaste, night, type Snoozes } from "./taste";

const proxy = process.env.NEXT_PUBLIC_TMDB_PROXY_URL;
export async function requestCatalogue(route: string) {
  if (!proxy) throw new Error("Catalogue is unavailable.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(proxy + "/api/" + route, {
      signal: controller.signal,
    });
    if (!res.ok) throw Error("No catalogue response.");
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
export function parseTitle(raw: any): Title | null {
  try {
    if (typeof raw === "string") raw = JSON.parse(raw);
    if (typeof raw === "string") raw = JSON.parse(raw);
    return normalize(raw);
  } catch {
    return null;
  }
}
export function webTitle(t: Title) {
  return {
    id: t.id,
    title: t.kind === "movie" ? t.name : undefined,
    name: t.kind === "tv" ? t.name : undefined,
    media_type: t.kind,
    poster_path: t.poster,
    backdrop_path: t.backdrop,
    vote_average: t.rating,
    overview: t.plot,
    original_language: t.lang,
    release_date: t.kind === "movie" ? t.year : undefined,
    first_air_date: t.kind === "tv" ? t.year : undefined,
    genre_ids: t.genres
      .map((g) =>
        Number(Object.keys(genreMap).find((k) => genreMap[Number(k)] === g)),
      )
      .filter(Boolean),
  };
}
const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
};
const empty = () => ({
  vault: emptyVault(),
  counts: { liked: 0, watched: 0, disliked: 0, watchlist: 0 },
  genres: [] as string[],
  ids: [] as string[],
  related: [] as Title[],
});
function useReader(uid: string | undefined) {
  const [data, setData] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const [version, bump] = useState(0);
  const [hidden, setHidden] = useState<Snoozes>({});
  const [notice, setNotice] = useState("");
  const scope = "dobinge:tonight:1:" + (uid || "guest");
  useEffect(() => {
    const sync = () => setHidden(activeSnoozes(read(scope)));
    sync();
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === scope) sync();
      if (
        !uid &&
        (!e.key || e.key === "dobinge_guest" || e.key === "dobinge_guest_data")
      )
        bump((n) => n + 1);
    };
    const refresh = () => bump((n) => n + 1);
    window.addEventListener("storage", onStorage);
    window.addEventListener("dobinge:taste", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("dobinge:taste", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [scope, uid]);
  useEffect(() => {
    const expires = Math.min(...Object.values(hidden));
    if (isFinite(expires)) {
      const timer = setTimeout(
        () => setHidden((old) => activeSnoozes(old)),
        Math.max(0, expires - Date.now()) + 30,
      );
      return () => clearTimeout(timer);
    }
  }, [hidden]);
  useEffect(() => {
    let live = true;
    const run = async () => {
      const next = empty();
      let rows: any[] = [];
      if (uid) {
        const db = createClient();
        for (let offset = 0; ; offset += 250) {
          const { data, error } = await db
            .from("interactions")
            .select("*")
            .eq("user_id", uid)
            .in("interaction_type", [...lists])
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(offset, offset + 249);
          if (error) throw error;
          if (!live) return;
          rows.push(...(data || []));
          if (!data || data.length < 250) break;
        }
      } else {
        const guest = read("dobinge_guest_data");
        rows = [
          read("dobinge_guest")?.interactions,
          guest?.interactions,
        ].flatMap((r) => (Array.isArray(r) ? r : []));
        const genres = guest?.favorites?.genres;
        if (Array.isArray(genres))
          next.genres = genres.filter((g) =>
            Object.values(genreMap).includes(g),
          );
      }
      const missing = new Map<string, { id: number; kind: "tv" | "movie" }>();
      const seen = new Set<string>();
      const signals = rows.flatMap((row) => {
        const list = row?.interaction_type as List;
        const id = Number(row?.media_id);
        if (!lists.includes(list) || !Number.isSafeInteger(id) || id <= 0)
          return [];
        const saved = parseTitle(row?.media_data);
        const kind: "movie" | "tv" =
          row.media_type === "tv" || (!row.media_type && saved?.kind === "tv")
            ? "tv"
            : "movie";
        const key = keyOf({ id, kind });
        if (seen.has(key + list)) return [];
        seen.add(key + list);
        next.ids.push(key);
        next.counts[list]++;
        if (list === "watched") return [];
        const item = saved && keyOf(saved) === key ? saved : null;
        if (!item && missing.size < 16) missing.set(key, { id, kind });
        return [{ key, list, item }];
      });
      if (!live) return;
      const assemble = (lookups: Map<string, Title>) => {
        const vault = emptyVault();
        for (const row of signals) {
          const t = row.item || lookups.get(row.key);
          if (t) vault[row.list].push(t);
        }
        return { ...next, vault };
      };
      const lookups = new Map<string, Title>();
      setData(assemble(lookups));
      setLoaded(true);
      const pairs = [...missing];
      // Bound requests for older saved rows that contain only an ID.
      for (let i = 0; i < pairs.length && live; i += 4) {
        await Promise.allSettled(
          pairs.slice(i, i + 4).map(async ([key, t]) => {
            const raw = await requestCatalogue(
              t.kind +
                "/" +
                t.id +
                "?language=en-US&append_to_response=credits",
            );
            const item = normalize(raw, t.kind);
            if (item && keyOf(item) === key) lookups.set(key, item);
          }),
        );
      }
      if (!live) return;
      const full = assemble(lookups);
      setData(full);
      const seed = unique([...full.vault.liked, ...full.vault.watchlist]).slice(
        0,
        2,
      );
      const related = await Promise.allSettled(
        seed.map(async (t) => {
          const raw = await requestCatalogue(
            t.kind + "/" + t.id + "/recommendations?language=en-US",
          );
          return (Array.isArray(raw?.results) ? raw.results : [])
            .slice(0, 12)
            .flatMap((r: any) => {
              const hit = normalize(r, t.kind);
              return hit?.poster ? [{ ...hit, relatedTo: [keyOf(t)] }] : [];
            }) as Title[];
        }),
      );
      if (live)
        setData({
          ...full,
          related: related.flatMap((r) =>
            r.status === "fulfilled" ? r.value : [],
          ),
        });
    };
    run().catch(() => {
      if (live) {
        setLoaded(true);
        setNotice("Couldn’t refresh your taste. Showing available picks.");
      }
    });
    return () => {
      live = false;
    };
  }, [uid, version]);
  const taste = useMemo(
    () =>
      makeTaste(data.vault, data.genres, [...data.ids, ...Object.keys(hidden)]),
    [data, hidden],
  );
  const snooze = useCallback(
    (key?: string) => {
      const updated = key
        ? { ...activeSnoozes(hidden), [key]: Date.now() + night }
        : {};
      setHidden(updated);
      try {
        localStorage.setItem(scope, JSON.stringify(updated));
        setNotice(
          key
            ? "Hidden for 12 hours. Taste unchanged."
            : "Skipped titles restored.",
        );
      } catch {
        setNotice("Changes will only last for this visit.");
      }
    },
    [scope, hidden],
  );
  const rank = useCallback(
    <T,>(items: T[], includeRelated = false) => {
      const index = new Map<string, T>();
      const incoming = items.flatMap((raw) => {
        const t = parseTitle(raw);
        if (!t || !t.poster) return [];
        index.set(keyOf(t), raw);
        return [t];
      });
      const candidates = includeRelated
        ? [...incoming, ...data.related]
        : incoming;
      return taste
        .rank(candidates)
        .map((t) => ({
          item: index.get(keyOf(t)) || (webTitle(t) as T),
          title: t,
          reason: taste.why(t),
        }));
    },
    [taste, data],
  );
  return { taste, rank, snooze, hidden, notice, loaded, counts: data.counts };
}
const Context = createContext<ReturnType<typeof useReader> | null>(null);
export function TasteProvider({
  uid,
  children,
}: {
  uid?: string;
  children: ReactNode;
}) {
  const value = useReader(uid);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useTaste() {
  const t = useContext(Context);
  if (!t) throw Error("Missing taste provider");
  return t;
}
export function refreshTaste() {
  window.dispatchEvent(new Event("dobinge:taste"));
}
export function WhyTitle({ raw }: { raw: unknown }) {
  const ctx = useContext(Context);
  const t = parseTitle(raw);
  if (!t || !ctx || ctx.taste.exclude.has(keyOf(t))) return null;
  return (
    <div
      style={{
        padding: "15px 18px",
        margin: "14px 0",
        borderRadius: 16,
        background: "#a16ae019",
        border: "1px solid #c999fd30",
        fontSize: 14,
        lineHeight: 1.65,
        color: "#e4dbf1",
      }}
    >
      <strong style={{ color: "#c9a6f4", display: "block", marginBottom: 3 }}>
        Why this pick?
      </strong>
      {ctx.taste.why(t)}
    </div>
  );
}
