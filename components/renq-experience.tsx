"use client";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowRight,Check,Clock3,Play,RotateCcw,Swords,XCircle,Trophy} from "lucide-react";
import {RenqMusicActions,RenqRankHeading,RenqSortableList,getRenqRankPositions} from "@/components/renq-ranking-ui";
import {RumixLyricsDisclosure} from "@/components/rumix-lyrics-disclosure";
import { highQualityImageUrl } from "@/lib/image-quality";
import { useConfirmDialog } from "@/components/confirm-dialog";
import { createClient } from "@/lib/supabase/client";

type Item=import("@/components/renq-ranking-ui").RenqItem;
type Ranking=import("@/components/renq-ranking-ui").RenqRanking;
type MultiplayerContext={mode:"COLLABORATIVE"|"COMPETITIVE";status:string;progressStatus:string;deadlineAt:string|null;personalProgress?:{items?:Array<Record<string,unknown>>;battle?:{pairs:{a:string;b:string}[];cursor:number;wins:Record<string,number>;tiePairs:{a:string;b:string}[]};speedDeadlineAt?:string}|null;sharedState?:{battle?:{pairs:{a:string;b:string}[];cursor:number;wins:Record<string,number>;tiePairs:{a:string;b:string}[];status:string;rankPositions?:Record<string,number>;tieGroups?:Record<string,string>};speed?:{deadlineAt:string;durationSeconds:number}}|null};

export function RenqExperience({ranking,items:initialItems,multiplayer,isOwner=true}:{ranking:Ranking;items:Item[];multiplayer?:MultiplayerContext|null;isOwner?:boolean}){
 const router=useRouter();const {confirm,dialog}=useConfirmDialog();const [items,setItems]=useState(initialItems.map(item=>({...item,image_url:highQualityImageUrl(item.image_url)})));const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [sessionId,setSessionId]=useState(multiplayer?.mode==="COLLABORATIVE"?(multiplayer.sharedState?.battle?"shared":multiplayer.sharedState?.speed?"shared-speed":""):(multiplayer?.personalProgress?.battle?"local":multiplayer?.personalProgress?.speedDeadlineAt?"local-speed":""...[truncated]