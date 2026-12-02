"use client";
import {useMemo,useRef,useState} from "react";
import {toJpeg,toPng} from "html-to-image";
import Link from "next/link";
import { FranchiseBanner } from "@/components/franchise-banner";
import {createClient} from "@/lib/supabase/client";
import {FranchisePicker} from "@/components/drag-race/franchise-picker";
import { CHALLENGE_DEFINITIONS, DEFAULT_QUEEN_SKILLS, MINI_CHALLENGES, chooseChallenge, getFinaleTarget, getGoldenBeaverEpisodeLimit, getImmunityEpisodeLimit, rankEpisodePerformances, rankLipsyncShowdown, assignRandomChocolateQueen, resolveQueenSkills, resolveRandomFinale, resolveRandomReturningFormat, resolveDoubleOutcome, scoreLipsyncPerformance, scoreAssassinBattle, scoreFameGamesRunway, shouldTriggerReturningFormat, validateSeasonConfig, type ChallengeKind, type FinaleFormat, type QueenSkills, type SeasonSimulatorConfig, SKILL_KEYS } from "@/lib/drag-race/season-simulator-engine";

import { buildEpisodeNarrative, describeMainChallenge, updateRelationshipsAfterEpisode, type EpisodeNarrativeSections } from "@/lib/drag-race/season-simulator-narrative";
import {sortTrackRecordQueens,type TrackRecordPlacementScore} from "@/lib/drag-race/track-record";
import {fetchDynamicLipsyncs,type DynamicLipsync} from "@/lib/drag-race/lipsync-source";
import {AlertTriangle,ArrowLeft,ArrowRight,Check,CheckCircle2,Crown,LoaderCircle,Music2,Plus,RefreshCw,Save,Shuffle,Trash2,Upload} from "lucide-react";

type Queen={id:string;name:string;aliases:string[];image_url:string|nu¶»§q«^