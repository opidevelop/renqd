"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

type RateAQueenItem = { id: string; title: string; public_slug: string | null; mode: string; settings: Record<string, unknown> | null };
const modeLabels: Record<string, string> = { RENQ: "Renq", BATTLE_RENQ: "Battle Renq", SPEED_RENQ: "Speed Renq", GRADE: "Grade" };

export function RateAQueenProfileList({ items, publicView = false }: { items: RateAQueenItem[]; publicView?: boolean }) {
  if (!items.length) return null;
  return (
    <section className="dra-profile-subsection rate-a-queen-profile-section">
      <div className="dra-profile-subhead"><span>RATE-A-QUEEN</span><strong>Le tue classifiche</strong></div>
      <div className="rate-a-queen-profile-grid">
        {items.map((item) => {
          const settings = item.settings ?? {};
          const rateAQueen = settings.rateAQueen && typeof settings.rateAQueen === "object" ? settings.rateAQueen as Record<string, unknown> : {};
          const seasonLabels = Array.isArray(rateAQueen.seasonLabels) ? rateAQueen.seasonLabels.filter((value): value is string => typeof value === "string") : [];
          const cover = typeof settings.coverImageUrl === "string" ? settings.coverImageUrl : typeof settings.defaultCoverImageUrl === "string" ? settings.defaultCoverImageUrl : null;
          return <Link key={item.id} href={(publicView ? "/r/" : "/renq/") + (item.public_slug || item.id)} className="rate-a-queen-profile-card">
            <div className="rate-a-queen-profile-art" style={cover ? { backgroundImage: "linear-gradient(0deg,rgba(15,12,10,.78),rgba(15,12,10,.05)),url(" + cover + ")" } : undefined}>
              <span>RATE-A-QUEEN</span><small>{modeLabels[item.mode] ?? item.mode.replaceAll("_", " ")}</small>
            </div>
            <strong>{item.title}</strong>
            <small>{seasonLabels.join(" · ") || "Drag Race"}</small>
            <i>Apri Renq <ArrowUpRight size={14} /></i>
          </Link>;
        })}
      </div>
    </section>
  );
}
