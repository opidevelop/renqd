import { redirect } from "next/navigation";

export default async function LegacyPublicSoundcheckProfile({params}:{params:Promise<{username:string}>}) {
  const {username}=await params;
  redirect("/u/"+encodeURIComponent(username)+"?section=soundcheck");
}
