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
    const [{ data: pokemonRankings }, { data: pokemonPreferences }, { data: blockedRows }] = await Promise....[truncated]