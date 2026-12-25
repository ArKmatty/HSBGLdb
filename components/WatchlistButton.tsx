"use client";

import { Heart } from "lucide-react";
import { useWatchlist } from "@/lib/watchlist";
import { useTranslations } from "@/lib/locale";

export default function WatchlistButton({ playerName }: { playerName: string }) {
  const { isInWatchlist, toggleWatchlist } = useWatchlist();

  const t = useTranslations();
  const isWatched = isInWatchlist(playerName);

  const handleClick = () => {
    toggleWatchlist(playerName);
  };

  return (
    <button
      className="btn-ghost watch-btn action-btn"
      onClick={handleClick}
      aria-pressed={isWatched}
      
    >
      <Heart size={14} fill={isWatched ? "var(--accent)" : "none"} aria-hidden="true" />
      {isWatched ? t.watching : t.watch}
    </button>
  );
}
