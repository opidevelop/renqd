"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import {
  ArrowUpRight,
  Download,
  Crown,
  FileSpreadsheet,
  Upload,
  Music2,
  Trophy,
  Users,
  Gamepad2,
  Sparkles,
  Star,
} from "lucide-react";

type CatalogReview = { id: string; entity_type: string; candidate_key: string; records: Record<string, unknown>; status: string; resolution: string | null };
type LegacyCrosswalkReview = { id: string; legacy_id: string; legacy_label: string; candidate_catalog_ids: string[]; candidates: { id: string; name: string }[] };

type Props = {
  canManageCatalog: boolean;
  isOwner: boolean;
  latestImport: { status: string; created_at: string; franchise_count?: number; season_count?: number; queen_count?: number; participation_count: number; duplicate_count: number; error_count?: number } | null;
  catalogFranchises: Array<{id:string;name:string;country_code:string|null}>;
};

const modules = [
  {
    title: "Season Simulator",
    eyebrow: "CREA IL TUO SHOW",
    desc: "Crea il cast, assegna le challenge e vivi una stagione tutta tua.",
    tags: ["CREA", "SIMULA"],
    icon: Users,
    href: "/drag-race/season-simulator",
    status: "Gioca",
    tone: "rose",
  },
  {
    title: "Track Record",
    eyebrow: "SCRIVI LA STORIA",
    desc: "Costruisci la tua storia episodio dopo episodio e celebra le vincitrici.",
    tag¶»§q«^