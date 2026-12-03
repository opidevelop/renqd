"use client";

import { useState } from "react";
import { BookOpenText, ChevronDown, ChevronUp } from "lucide-react";

export function RumixLyricsDisclosure({ lyrics, label = "Leggi le lyrics" }: { lyrics?: string | null; label?: string }) {
  const [open, setOpen] = useState(false);
  if (!lyrics?.trim()) return null;
  return (
    <div className="rumix-lyrics-disclosure">
      <button type="button" className="rumix-lyrics-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-label={open ? "Nascondi lyrics" : label} title={label}>
        <BookOpenText size={15}/>
        <span>Lyrics</span>
        {open ? <ChevronUp size={13}/> : <ChevronDown size={13}/>}
      </button>
      {open && <div className="rumix-lyrics-content" role="region">{lyrics}</div>}
    </div>
  );
}
