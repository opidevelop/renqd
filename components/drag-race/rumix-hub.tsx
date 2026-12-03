"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ChevronDown, ChevronUp, Disc3, FileSpreadsheet, Headphones, Music2, Plus, Search, Sparkles, Trash2, RotateCcw, UploadCloud } from "lucide-react";
import { MusicPreviewButton } from "@/components/music-preview-button";

type Franchise = { id: string; name: string };
type Season = { id: string; name: string; season_number: number | null; year: number | null; franchise_id: string };
type Queen = { id: string; name: string; aliases?: string[]; image_url?: string | null };
type Participation = { queen_id: string; season_id: string };
type Song = {
  id: string; song_code: string; title: string; version_label: string; year: number;
  franchise_id: string; season_id: string; audio_status: string; audioAvailable: boolean;
  franchise: Franchise | null; season: Season | null; duration_seconds?: number | null;
};
type Verse = {
  id: string; song_id: string; queen_id: string; start_seconds: number; end_seconds: number; lyrics: string;
  song: { id: string; song_code: string; title: string; version_label: string; year: number; audio_status: string; audioAvailable: boolean } | null;
  queen: Queen | null; season: Season | null; franchise: Franchise | null;
};
type DeletedVerse = { id: string; start_seconds: number; end_seconds: number; deleted_at: string; song: { title: string; song_code: string }¶»§q«^