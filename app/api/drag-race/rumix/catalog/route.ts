import { NextResponse } from "next/server";
import { getRumixAccess } from "@/lib/drag-race/rumix-access";
import { fetchAllRows } from "@/lib/drag-race/rumix-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await getRumixAccess(["OWNER", "ADMIN", "MODERATOR", "USER"]);
  if ("response" in access) return access.response;
  const { supabase } = access;
  try {
    const [songs, verses, franchises, seasons, queens, participations] = await Promise.all([
      fetchAllRows((from,to)=>supabase.from("drag_race_rumix_songs").select("id,song_code,title,version_label,franchise_id,season_id,year,audio_status,duration_seconds").is("deleted_at",null).order("title").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_rumix_verses").select("id,song_id,queen_id,start_seconds,end_seconds,lyrics,created_at").is("deleted_at",null).order("created_at",{ascending:false}).range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_franchises").select("id,name,country_code,flag_emoji").order("name").range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_seasons").select("id,name,season_number,year,franchise_id").order("year",{ascending:false}).range(from,to)),
      fetchAllRows((from,to)=>supabase.from("drag_race_catalog_queens").select("id,name,aliases,image_url,identity_status").eq("identity_status","VERIFIED").order("name").range(from,to)),
      fetchAllRows((from,to)=>supabase.from(¶»§q«^