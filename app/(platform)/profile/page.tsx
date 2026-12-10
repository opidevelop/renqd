import { createClient } from "@/lib/supabase/server";
import { ProfileDashboard } from "@/components/profile-dashboard";
import { getProfileMediaUrl } from "@/lib/supabase/profile-media";
import { PokemonProfileArchive } from "@/components/pokemon/profile-archive";
import { PokemonProgressSummary } from "@/components/pokemon/progress-summary";
import { PokemonNameEmAllPreferences } from "@/components/pokemon/preferences";
import { DragRaceProfileArchive } from "@/components/drag-race/profile-archive";
import { SoundcheckProfileSection } from "@/components/soundcheck/profile-section";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const { section } = await searchParams;
  const activeSection = ["collections", "renq", "pokemon", "drag-race", "soundcheck"].includes(section ?? "") ? section : "renq";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: account } = await supabase.from("profiles").select("username").eq("id", user.id).maybeSingle();
  if (!account?.username) return null;
  let { data: profile } = await supabase.from("public_profiles").select("*").eq("user_id", user.id).maybeSingle();
  if (!profile) {
    const { data: created } = await supabase.from("public_profiles").insert({ user_id: user.id, username: account.username, display_name: account.username }).select("*").single();
    profile = created;
  }
  if (!profile) return <div className="profile-page"><h1>Profilo non disponibile</h1><p>Riprova tra qualche istante.</p></div>;
  // Load only the active game archive. Profile tabs navigate through the URL so
  // the server can stream just the data needed by the selected section.
  const pokemonSectionPromise = activeSection === "pokemon" ? (async () => {
    const [{ data: pokemonRankings }, { data: pokemonPreferences }, { data: blockedRows }] = await Promise.all([
      supabase.from("rankings").select("id,title,public_slug,mode,status,updated_at,settings")
        .eq("user_id", user.id).in("mode", ["POKEMON_ULTIMATE_FAVOURITE", "POKEMON_NAME_EM_ALL"])
        .is("deleted_at", null).order("updated_at", { ascending: false }).limit(500),
      supabase.from("pokemon_name_em_all_preferences").select("default_visibility,notify_likes,notify_comments,highest_level,maestro_achieved_at").eq("user_id", user.id).maybeSingle(),
      supabase.rpc("renqd_list_blocked_users"),
    ]);
    const blockedUsers = await Promise.all((blockedRows ?? []).map(async (row: { user_id: string; username: string; display_name: string; avatar_url: string | null }) => ({
      userId: row.user_id, username: row.username, displayName: row.display_name || row.username,
      avatarUrl: await getProfileMediaUrl(supabase, row.avatar_url),
    })));
    const [{ data: pokemonExperience }, { data: pokemonStreak }, { data: pokemonRewards }] = await Promise.all([
      supabase.from("pokemon_experience").select("total_xp").eq("user_id", user.id).maybeSingle(),
      supabase.from("pokemon_player_streaks").select("current_streak,longest_streak").eq("user_id", user.id).maybeSingle(),
      supabase.from("pokemon_user_rewards").select("reward_key,reward_kind").eq("user_id", user.id).order("unlocked_at", { ascending: true }),
    ]);
    return <>
      <PokemonProgressSummary totalXp={Number(pokemonExperience?.total_xp ?? 0)} currentStreak={pokemonStreak?.current_streak ?? 0} longestStreak={pokemonStreak?.longest_streak ?? 0} rewards={pokemonRewards ?? []} />
      <PokemonProfileArchive items={(pokemonRankings ?? []) as Array<{ id: string; title: string; public_slug: string | null; mode: string; status: string; updated_at: string; settings: Record<string, unknown> | null }>}
        referenceNow={0} persistentHighestLevel={pokemonPreferences?.highest_level ?? null} maestroAchievedAt={pokemonPreferences?.maestro_achieved_at ?? null} />
      <PokemonNameEmAllPreferences defaultVisibility={(pokemonPreferences?.default_visibility ?? "PUBLIC") as "PUBLIC" | "PRIVATE"}
        notifyLikes={pokemonPreferences?.notify_likes ?? true} notifyComments={pokemonPreferences?.notify_comments ?? true} blockedUsers={blockedUsers} />
    </>;
  })() : Promise.resolve(null);

  const soundcheckSectionPromise = activeSection === "soundcheck" ? (async () => {
    const [{ data: soundcheckStats }, { data: soundcheckBadges }, { data: soundcheckAchievements }] = await Promise.all([
      supabase.rpc("renqd_soundcheck_get_my_stats"),
      supabase.rpc("renqd_soundcheck_get_my_badges"),
      supabase.rpc("renqd_soundcheck_get_profile_achievements", { p_username: account.username }),
    ]);
    return <SoundcheckProfileSection badges={(soundcheckBadges ?? []) as Parameters<typeof SoundcheckProfileSection>[0]["badges"]}
      unlockedAchievements={(soundcheckAchievements ?? []) as Array<{ code: string; unlockedAt: string }>}
      stats={(soundcheckStats ?? {}) as NonNullable<Parameters<typeof SoundcheckProfileSection>[0]["stats"]>} />;
  })() : Promise.resolve(null);

  const dragRaceSectionPromise = activeSection === "drag-race" ? (async () => {
    const [{ data: dragRaceStats }, { data: dragRaceSessions }, { data: dragRaceResults }, { data: dragRaceSavedSeasons }, { data: rateAQueenRows }] = await Promise.all([
      supabase.from("drag_race_user_stats").select("*").eq("user_id", user.id).order("last_played_at", { ascending: false }),
      supabase.from("drag_race_sessions").select("id,mode,status,config,state,summary,created_at,completed_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
      supabase.from("drag_race_results").select("id,session_id,mode,score,wins,losses,errors,hints,duration_seconds,accuracy,summary,completed_at").eq("user_id", user.id).order("completed_at", { ascending: false }).limit(100),
      supabase.from("drag_race_saved_seasons").select("id,title,created_at,statistics").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(100),
      supabase.from("rankings").select("id,title,public_slug,mode,settings,status,completed_at").eq("user_id", user.id).eq("status", "COMPLETED").is("deleted_at", null).order("completed_at", { ascending: false }).limit(500),
    ]);
    const historyQueenIds = [...new Set((dragRaceSessions ?? []).flatMap((session: { state: unknown }) => {
      const state = session.state && typeof session.state === "object" ? session.state as Record<string, unknown> : {};
      return Array.isArray(state.queue) ? state.queue.filter((id): id is string => typeof id === "string") : [];
    }))];
    const [{ data: historyQueens }, { data: historySeasons }, { data: historyFranchises }] = await Promise.all([
      historyQueenIds.length ? supabase.from("drag_race_queens").select("id,name,appearances").in("id", historyQueenIds) : Promise.resolve({ data: [] as Array<{ id: string; name: string; appearances: unknown[] }> }),
      supabase.from("drag_race_seasons").select("id,name,franchise_code,season_number"),
      supabase.from("drag_race_franchises").select("code,name"),
    ]);
    const historySeasonMap = new Map((historySeasons ?? []).map(season => [season.id, season]));
    const historyFranchiseMap = new Map((historyFranchises ?? []).map(franchise => [franchise.code, franchise.name]));
    const historyFlags: Record<string, string> = { US: "🇺🇸", AS: "🇺🇸", UK: "🇬🇧", UKVTW: "🌍", DE: "🇩🇪", FR: "🇫🇷", NL: "🇳🇱", BE: "🇧🇪", SE: "🇸🇪", ES: "🇪🇸", ESAS: "🇪🇸", GAS: "🌍", CA: "🇨🇦", CVTW: "🌍", CAS: "🇨🇦", DU: "🇦🇺🇳🇿", TH: "🇹🇭", PH: "🇵🇭", PHSR: "🇵🇭", IT: "🇮🇹", BR: "🇧🇷", MX: "🇲🇽", FRAS: "🇫🇷" };
    const queenHistoryCatalog = Object.fromEntries((historyQueens ?? []).map(queen => [queen.id, {
      name: queen.name,
      appearances: (Array.isArray(queen.appearances) ? queen.appearances : []).map((appearance: { seasonId?: string; placement?: number }) => {
        const season = appearance.seasonId ? historySeasonMap.get(appearance.seasonId) : null;
        const code = season?.franchise_code ?? "";
        return { seasonName: season?.name ?? appearance.seasonId ?? "Stagione", franchiseName: historyFranchiseMap.get(code) ?? (code || "Drag Race"), franchiseFlag: historyFlags[code] ?? "🌍", placement: typeof appearance.placement === "number" ? appearance.placement : null };
      }),
    }]));
    const rateAQueenRankings = (rateAQueenRows ?? []).filter(item => {
      const settings = (item.settings as Record<string, unknown> | null) ?? {};
      return settings.contentType === "Rate-A-Queen" && Boolean(settings.savedAt);
    });
    return <DragRaceProfileArchive username={profile.username}
      stats={(dragRaceStats ?? []) as Parameters<typeof DragRaceProfileArchive>[0]["stats"]}
      sessions={(dragRaceSessions ?? []) as Parameters<typeof DragRaceProfileArchive>[0]["sessions"]}
      results={(dragRaceResults ?? []) as Parameters<typeof DragRaceProfileArchive>[0]["results"]}
      savedSeasons={(dragRaceSavedSeasons ?? []) as Parameters<typeof DragRaceProfileArchive>[0]["savedSeasons"]}
      queenCatalog={queenHistoryCatalog}
      rateAQueenRankings={rateAQueenRankings as Parameters<typeof DragRaceProfileArchive>[0]["rateAQueenRankings"]} />;
  })() : Promise.resolve(null);

  const profileForUi = {
    ...profile,
    avatar_display_url: await getProfileMediaUrl(supabase, profile.avatar_url),
    banner_display_url: await getProfileMediaUrl(supabase, profile.banner_url),
  };
  const { data: rows } = await supabase.from("rankings").select("id,title,public_slug,mode,settings,status,completed_at").eq("user_id", user.id).eq("status", "COMPLETED").is("deleted_at",null).order("completed_at", { ascending: false });
  const rankings = (rows ?? []).filter(item => item.mode !== "POKEMON_ULTIMATE_FAVOURITE" && item.mode !== "POKEMON_NAME_EM_ALL" && Boolean((item.settings as Record<string, unknown> | null)?.savedAt));
  const { data: collections } = await supabase.from("profile_collections").select("id,title,slug,description,banner_url,visibility,is_featured,sort_order").eq("owner_id", user.id).order("is_featured", { ascending: false }).order("sort_order").order("created_at", { ascending: false });
  const collectionIds = (collections ?? []).map(item => item.id);
  const { data: collectionItems } = collectionIds.length ? await supabase.from("profile_collection_items").select("collection_id,ranking_id,position,rankings!inner(deleted_at)").in("collection_id", collectionIds).is("rankings.deleted_at",null).order("position", { ascending: true }) : { data: [] };
  const collectionRankingIds = [...new Set((collectionItems ?? []).map(row => row.ranking_id))];
  const { data: collectionRankings } = collectionRankingIds.length
    ? await supabase.from("rankings").select("id,title,public_slug").in("id", collectionRankingIds)
    : { data: [] };
  const enrichedCollections = await Promise.all((collections ?? []).map(async item => {
    const links = (collectionItems ?? []).filter(row => row.collection_id === item.id).sort((a,b) => a.position - b.position);
    return {
      ...item,
      banner_display_url: await getProfileMediaUrl(supabase, item.banner_url),
      item_count: links.length,
      item_ids: links.map(row => row.ranking_id),
      item_titles: links.map(row => {
        const ranking = (collectionRankings ?? []).find(value => value.id === row.ranking_id);
        return { id: row.ranking_id, title: ranking?.title ?? "Renq", public_slug: ranking?.public_slug ?? row.ranking_id };
      }),
    };
  }));
  const { count: followerCount } = await supabase.from("user_follows").select("follower_id", { count: "exact", head: true }).eq("followed_id", user.id).eq("status", "ACCEPTED");
  const { count: followingCount } = await supabase.from("user_follows").select("followed_id", { count: "exact", head: true }).eq("follower_id", user.id).eq("status", "ACCEPTED");
  const [{ data: followerRelations }, { data: followingRelations }] = await Promise.all([
    supabase.from("user_follows").select("follower_id,created_at").eq("followed_id", user.id).eq("status", "ACCEPTED").order("created_at", { ascending: false }).limit(100),
    supabase.from("user_follows").select("followed_id,created_at").eq("follower_id", user.id).eq("status", "ACCEPTED").order("created_at", { ascending: false }).limit(100),
  ]);
  const followProfileIds = [...new Set([...(followerRelations ?? []).map(row => row.follower_id), ...(followingRelations ?? []).map(row => row.followed_id)])];
  const { data: followProfiles } = followProfileIds.length
    ? await supabase.from("public_profiles").select("user_id,username,display_name,avatar_url").in("user_id", followProfileIds)
    : { data: [] };
  const followProfileEntries = await Promise.all((followProfiles ?? []).map(async item => ({
    userId: item.user_id,
    username: item.username,
    displayName: item.display_name || item.username,
    avatarUrl: await getProfileMediaUrl(supabase, item.avatar_url),
  })));
  const mapFollowEntries = (ids: string[]) => ids.map(id => followProfileEntries.find(item => item.userId === id) ?? ({
    userId: id, username: null, displayName: "Profilo privato", avatarUrl: null,
  }));
  const { data: likedRows } = await supabase.from("ranking_likes").select("ranking_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(24);
  const likedIds = (likedRows ?? []).map(item => item.ranking_id);
  const { data: likedRankings } = likedIds.length ? await supabase.from("rankings").select("id,title,public_slug,mode,settings").in("id", likedIds).eq("status", "COMPLETED").eq("visibility", "LIVE").is("deleted_at",null).not("mode","in","(POKEMON_ULTIMATE_FAVOURITE,POKEMON_NAME_EM_ALL)").filter("settings->>access", "eq", "public") : { data: [] };
  const favorites = likedIds.flatMap(id => { const match = (likedRankings ?? []).find(item => item.id === id); return match ? [match] : []; });
  const rankingIds = rankings.map(item => item.id);
  const { count: likeCount } = rankingIds.length ? await supabase.from("ranking_likes").select("ranking_id", { count: "exact", head: true }).in("ranking_id", rankingIds) : { count: 0 };
  const [pokemonSection, dragRaceSection, soundcheckSection] = await Promise.all([pokemonSectionPromise, dragRaceSectionPromise, soundcheckSectionPromise]);
  const followerProfiles = mapFollowEntries((followerRelations ?? []).map(row => row.follower_id));
  const followingProfiles = mapFollowEntries((followingRelations ?? []).map(row => row.followed_id));
  return <div className="profile-page">
    <ProfileDashboard profile={profileForUi} collections={enrichedCollections} rankings={rankings} favorites={favorites} followerCount={followerCount ?? 0} followingCount={followingCount ?? 0} followerProfiles={followerProfiles} followingProfiles={followingProfiles} likeCount={likeCount ?? 0} pokemonSection={pokemonSection} dragRaceSection={dragRaceSection} soundcheckSection={soundcheckSection}/>
  </div>;
}
