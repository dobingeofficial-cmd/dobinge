"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// The navigation and scroll panel are siblings. A single painting behind both
// keeps the colour continuous when the panel scrolls.
const SetBackdrop = createContext<(source: string) => void>(() => {});

export function useFeaturedBackdrop(source: string) {
  const show = useContext(SetBackdrop);
  useEffect(() => {
    if (source) show(source);
  }, [show, source]);
}

export default function CinemaStage({ children }: { children: ReactNode }) {
  const [source, show] = useState("");
  const [layers, setLayers] = useState<{ id: number; url: string }[]>([]);

  useEffect(() => {
    if (!source) return;
    let current = true;
    const artwork = new Image();
    artwork.src = source;

    // Keep the visible image through a slow load, a failure or rapid slide changes.
    // The foreground shares this URL, so the browser can reuse the download.
    artwork.decode().then(() => {
      if (!current) return;
      setLayers((old) => {
        const previous = old.at(-1);
        if (previous?.url === source) return old;
        // Re-selecting the outgoing slide must still start a new transition.
        const next = { id: (previous?.id ?? 0) + 1, url: source };
        return previous ? [previous, next] : [next];
      });
    }).catch(() => {
      // An unavailable image leaves the last good frame or the tinted fallback.
    });
    return () => { current = false; };
  }, [source]);

  return (
    <SetBackdrop.Provider value={show}>
      <div className="db-cinema">
        <div className="db-backdrop" aria-hidden="true">
          {layers.map(({ id, url }) => (
            <img
              key={id}
              alt=""
              src={url}
              onAnimationEnd={() => setLayers((old) =>
                old.length > 1 && old.at(-1)?.id === id ? [old[old.length - 1]] : old
              )}
            />
          ))}
        </div>
        {children}
      </div>
    </SetBackdrop.Provider>
  );
}
