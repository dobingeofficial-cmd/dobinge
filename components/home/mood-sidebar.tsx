"use client";

import React from "react";
import { ChevronRight } from "lucide-react";

interface MoodType {
  id: string;
  emoji: string;
  query: string;
  subtitle: string;
}

interface MoodSidebarProps {
  sortedMoods: MoodType[];
  selectedMood: MoodType;
  handleMoodSelect: (mood: MoodType) => void;
  featuredMoodBg: { backdrop_path: string | null } | null;
  titleCount: number;
  getBackdropUrl: (path: string | null) => string;
}

export default function MoodSidebar({
  sortedMoods,
  selectedMood,
  handleMoodSelect,
  featuredMoodBg,
  titleCount,
  getBackdropUrl
}: MoodSidebarProps) {
  return (
    <aside className="db-moods" aria-label="Browse by mood">
      <h3>What's Your Mood?</h3>
      <div className="db-mood-list" key={selectedMood.id}>
        <div className="db-current-mood" data-glass="current">
          {featuredMoodBg?.backdrop_path && (
            <img src={getBackdropUrl(featuredMoodBg.backdrop_path)} alt="" />
          )}
          {selectedMood.id !== "All" && (
            <span className="db-mood-count" data-glass="chip">{titleCount} loaded</span>
          )}
          <span data-glass="orb" aria-hidden="true">{selectedMood.emoji}</span>
          <div>
            <h4>{selectedMood.id}</h4>
            <p>{selectedMood.subtitle}</p>
          </div>
        </div>
        {sortedMoods.filter((m) => m.id !== selectedMood.id).map((mood) => (
          <button key={mood.id} type="button" data-glass="mood" onClick={() => handleMoodSelect(mood)}>
            <span aria-hidden="true">{mood.emoji}</span>
            <span>{mood.id}<small>{mood.subtitle}</small></span>
            <ChevronRight size={16} aria-hidden />
          </button>
        ))}
      </div>
    </aside>
  );
}
