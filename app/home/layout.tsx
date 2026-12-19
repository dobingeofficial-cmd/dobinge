"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

import CinemaStage from "@/components/home/cinema-stage";
import { TasteProvider } from "@/lib/recs/client";
import DeveloperFooter from "@/components/ui/developer-footer";
import FloatingNav from "@/components/ui/floating-nav";
import AiAssistantModal from "@/components/ui/ai-assistant-modal";
import MediaModal from "@/components/ui/media-modal";
import { SavedProvider } from "@/context/SavedContext";
import { ModalProvider, useModal } from "@/context/ModalContext";
import { AuthModalProvider } from "@/context/AuthModalContext";

function HomeLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const showFooter = useSelectedLayoutSegment() !== "swipe";
  const scrollPanel = React.useRef<HTMLDivElement>(null);
  const header = React.useRef<HTMLElement>(null);

  function backToTop() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    header.current?.focus({ preventScroll: true });
    scrollPanel.current?.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  }

  const supabase = createClient();
  const { selectedMedia, setSelectedMedia, isAiOpen, setIsAiOpen } = useModal();
  
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user || null);
    };
    fetchUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
    });

    return () => subscription.unsubscribe();
  }, [supabase.auth]);

  return (
    <TasteProvider key={user?.id || "guest"} uid={user?.id}>
    <CinemaStage>
      <div className="db-rail-slot">
        <FloatingNav />
      </div>

      <div className="db-scroll" ref={scrollPanel}>
        <header ref={header} className="home-header" tabIndex={-1}>
          <div 
            style={{
              width: "100%", maxWidth: "1600px", height: "48px",
              margin: "0 auto", 
              display: "flex", alignItems: "center", justifyContent: "space-between",
              paddingLeft: "var(--left)",
              paddingRight: "var(--right)",
              boxSizing: "border-box", position: "relative"
            }}
          >
            <button type="button" data-glass="brand" className="db-brand" onClick={() => router.push('/home')} aria-label="DoBinge home">
              Do<span>Binge</span>
            </button>

            {/* CENTER TEXT */}
            <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
              <span className="tagline" style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.25em", textTransform: "uppercase", color: "rgba(255, 255, 255, 0.79)", whiteSpace: "nowrap", alignItems: "center", gap: "8px" }}>
                SWIPE <span style={{ fontSize: "6px", color: "rgba(255,255,255,0.6)" }}>●</span>
                <span style={{ color: "#d8b4fe", textShadow: "0 0 12px rgba(168,85,247,0.6)", filter: "brightness(1.2)" }}>DISCOVER</span> 
                <span style={{ fontSize: "6px", color: "rgba(255,255,255,0.6)" }}>●</span> BINGE
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center" }}>
              <button
                type="button"
                data-glass="accent"
                className="db-account"
                onClick={() => user ? router.push('/home/profile') : router.push('/auth')}
              >
                {user ? (
                  <><svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> Profile</>
                ) : (
                  <><span style={{ fontSize: "14px", color: "#d8b4fe" }}>✦</span> Sign In</>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* ── THE CONTENT ── */}
        <main className="db-content" style={{
          width: "100%", 
          maxWidth: "1600px", 
          margin: "0 auto", 
          paddingBottom: showFooter ? "48px" : "120px",
          position: "relative",
          boxSizing: "border-box"
        }}>
          {children} 
        </main>
        {showFooter && <DeveloperFooter onBackToTop={backToTop} />}

      </div>

      <AiAssistantModal isOpen={isAiOpen} onClose={() => setIsAiOpen(false)} onSelectMedia={setSelectedMedia} />
      <MediaModal isOpen={selectedMedia !== null} onClose={() => setSelectedMedia(null)} mediaId={selectedMedia ? selectedMedia.id : null} mediaType={selectedMedia?.mediaType || "movie"} />
    </CinemaStage>
    </TasteProvider>
  );
}

export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthModalProvider>
      <SavedProvider>
        <ModalProvider>
          <HomeLayoutInner>{children}</HomeLayoutInner>
        </ModalProvider>
      </SavedProvider>
    </AuthModalProvider>
  );
}