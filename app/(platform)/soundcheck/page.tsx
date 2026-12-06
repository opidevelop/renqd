import { createClient } from "@/lib/supabase/server";
import { SoundcheckExperience } from "@/components/soundcheck/experience";

export const dynamic = "force-dynamic";

export default async function SoundcheckPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: lobbies }, { data: badges }, { data: challenges }, { data: profile }] = await Promise.all([
    supabase.rpc("renqd_soundcheck_list_lobbies"),
    supabase.rpc("renqd_soundcheck_get_my_badges"),
    supabase.rpc("renqd_soundcheck_list_challenges"),
    user ? supabase.from("public_profiles").select("username").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  return <SoundcheckExperience
    initialLobbies={(lobbies ?? []) as never}
    initialBadges={(badges ?? []) as never}
    initialChallenges={(challenges ?? []) as never}
    currentUserId={user?.id ?? ""}
    username={profile?.username ?? "player"}
  />;
}
