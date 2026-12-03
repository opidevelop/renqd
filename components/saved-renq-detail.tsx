"use client";

import { useRef, useState } from "react";
import { useConfirmDialog } from "@/components/confirm-dialog";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Disc3, Heart, MessageCircle, Pencil, Play, Plus, RotateCcw, Send, Share2, Trophy, Trash2, Users, X } from "lucide-react";
import { MusicPreviewButton } from "@/components/music-preview-button";
import { RenqCoverPicker } from "@/components/renq-cover-picker";
import { highQualityImageUrl } from "@/lib/image-quality";
import { RenqReveal } from "@/components/renq-reveal";
import { RenqSortableList, getRenqRankPositions } from "@/components/renq-ranking-ui";
import { searchCatalog } from "@/lib/catalog/registry";
import type { CatalogCategory, CatalogEntity } from "@/lib/catalog/types";

type SavedItem = {
  id: string;
  title: string;
  image_url?: string | null;
  description?: string | null;
  rank_position?: number | null;
  tie_group_id?: string | null;
  score?: number | null;
  tie_order?: number | null;
  metadata?: { source?: string; provider?: string; externalId?: string; contentType?: string; previewUrl?: string | null; appleMusicUrl?: string | null; spotifyUrl?: string | null; payload?: unknown };
};
type CommentItem = { id: string; body: string; created_at: string; author_id: string; author_name?: string; author_avatar_url?: string | null };
type RevisionItem = { id: string; version: number; c¶»§q«^