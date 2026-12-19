"use client";

import React, { useState } from "react";
import DevelopersPickView from "@/components/developers-pick/developers-pick-view";
import MediaModal from "@/components/ui/media-modal";

export default function DevelopersPickPage() {
  const [selectedMedia, setSelectedMedia] = useState<any | null>(null);

  return (
    <div style={{ width: "100%", minHeight: "100vh", background: "radial-gradient(ellipse at 18% 5%, #403058, transparent 70%), linear-gradient(140deg, #15121e, #1b2937)", padding: "24px 32px", boxSizing: "border-box", overflow: "hidden" }}>
      <DevelopersPickView onSelectMedia={setSelectedMedia} />
      
      <MediaModal 
        isOpen={!!selectedMedia} 
        onClose={() => setSelectedMedia(null)} 
        mediaId={selectedMedia?.id || null} 
        mediaType={selectedMedia?.mediaType || selectedMedia?.media_type || "movie"} 
      />
    </div>
  );
}