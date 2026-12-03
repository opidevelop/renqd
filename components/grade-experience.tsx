"use client";
import {useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {Check,ChevronDown,ChevronUp,CircleDot,Trophy,XCircle} from "lucide-react";
import {useConfirmDialog} from "@/components/confirm-dialog";
import {RenqRankHeading,RenqMusicActions} from "@/components/renq-ranking-ui";
import {RumixLyricsDisclosure} from "@/components/rumix-lyrics-disclosure";
import {createClient} from "@/lib/supabase/client";

type GradeItem={id:string;title:string;title_snapshot:string;sort_order:number;rank_position:number|null;tie_group_id?:string|null;image_url:string|null;description:string|null;preview_url?:string|null;spotify_url?:string|null;apple_music_url?:string|null;lyrics?:string|null;score?:number|null;tie_order?:number|null};
type GradeRanking={id:string;public_slug?:string;title:string;mode:string;status:string;visibility:string;participation_mode:string;allow_ties:boolean;settings:Record<string,unknown>;created_at:string;started_at?:string|null;completed_at?:string|null};
type Label={name:string;min:number;max:number;color:string};
type Config={criterion:"score"|"position";labels:Label[]};
const defaultConfig:Config={criterion:"score",labels:[{name:"Win",min:9.5,max:10,color:"#e58a32"},{name:"High",min:8,max:9.4,color:"#8c72cf"},{name:"Safe",min:6,max:7.9,color:"#4c9b82"},{name:"Low",min:0,max:5.9,color:"#9b9690"}]};
function readConfig(value:unknown):Config{if(!value||typeof value!=="object")return defaultConfig;const raw=value a¶»§q«^