"use server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

async function requestOrigin() {
 const h=await headers(); const host=h.get("x-forwarded-host")??h.get("host");
 const isPreview=Boolean(host&&/^renqd-[a-z0-9-]+-opiteam\.vercel\.app$/.test(host));
 const allowed=host==="renqd.app"||host==="renqd.vercel.app"||host==="localhost:3000"||isPreview;
 const safeHost=allowed&&host?host:"renqd.app"; return (safeHost==="localhost:3000"?"http":"https")+"://"+safeHost;
}
function validPassword(p:string){return p.length>=8&&/[a-z]/.test(p)&&/[A-Z]/.test(p)&&/[0-9]/.test(p)&&/[^A-Za-z0-9]/.test(p);}

async function resolveLoginEmail(identifier: string): Promise<string | null> {
 if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) return identifier;

 const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
 const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
 if (!url || !secretKey) {
  console.error("[Renqd] Username login unavailable: missing server-side Supabase credentials.");
  return null;
 }

 const admin = createSupabaseClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
 });
 const { data, error } = await admin
  .from("profiles")
  .select("email")
  .eq("username", identifier)
  .maybeSingle();

 if (error) {
  console.error("[Renqd] Username lookup failed:", { code: error.code, message: error.message });
  return null;
 }
 return data?.email ?? null;
}

export async function signIn(formData:FormData){
 const identifier=String(formData.get("identifier")??"").trim().toLowerCase(),password=String(formData.get("password")??""),captchaToken=String(formData.get("captchaToken")??"");
 if(!identifier||!password)redirect("/login?error=missing"); if(!captchaToken)redirect("/login?error=captcha");
 const email=await resolveLoginEmail(identifier);
 if(!email)redirect("/login?error=credentials");
 const supabase=await createClient(); const {error}=await supabase.auth.signInWithPassword({email,password,options:{captchaToken}});
 if(error){if(error.code==="captcha_failed")redirect("/login?error=captcha");redirect("/login?error=credentials");}
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login?error=profile");
 const {data:profile,error:profileError}=await supabase.from("profiles").select("status").eq("id",user.id).maybeSingle();
 if(profileError||!profile)redirect("/login?status=profile");
 if(profile.status!=="APPROVED"){
  const status=profile.status==="PENDING"?"pending":profile.status==="REJECTED"?"rejected":"suspended";
  redirect("/login?status="+status);
 }
 redirect("/home");
}
export async function signUp(formData:FormData){
 const email=String(formData.get("email")??"").trim().toLowerCase(),username=String(formData.get("username")??"").trim().toLowerCase(),password=String(formData.get("password")??""),captchaToken=String(formData.get("captchaToken")??"");
 if(!email||!username||!validPassword(password))redirect("/register?error=validation"); if(!captchaToken)redirect("/register?error=captcha"); if(!/^[a-z0-9_]{3,30}$/.test(username))redirect("/register?error=username");
 const supabase=await createClient(),origin=await requestOrigin(); const {error}=await supabase.auth.signUp({email,password,options:{data:{username},emailRedirectTo:origin+"/auth/callback?next=/home",captchaToken}});
 if(error){if(error.code==="captcha_failed")redirect("/register?error=captcha");redirect("/register?error=signup");} redirect("/register?checkEmail=1");
}
export async function requestPasswordReset(formData:FormData){
 const email=String(formData.get("email")??"").trim().toLowerCase(),captchaToken=String(formData.get("captchaToken")??"");
 if(!email)redirect("/forgot-password?error=missing"); if(!captchaToken)redirect("/forgot-password?error=captcha");
 const supabase=await createClient(),origin=await requestOrigin();
 const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:origin+"/auth/callback?next=/reset-password",captchaToken});
 if(error){console.error("[Renqd] Password recovery request failed:",{code:error.code,message:error.message});if(error.code==="captcha_failed")redirect("/forgot-password?error=captcha");if(error.code==="over_email_send_rate_limit"||error.code==="over_request_rate_limit")redirect("/forgot-password?error=rate");redirect("/forgot-password?error=send");}
 redirect("/forgot-password?sent=1");
}
export async function updatePassword(formData:FormData){
 const password=String(formData.get("password")??""); if(!validPassword(password))redirect("/reset-password?error=policy");
 const supabase=await createClient(); const {error}=await supabase.auth.updateUser({password});
 if(error){console.error("[Renqd] Password update failed:",{code:error.code,message:error.message});if(error.code==="same_password")redirect("/reset-password?error=same");if(error.code==="weak_password")redirect("/reset-password?error=policy");if(error.code==="session_not_found"||error.code==="invalid_token")redirect("/reset-password?error=expired");redirect("/reset-password?error=update");}
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect("/login");
 const {data:profile}=await supabase.from("profiles").select("status").eq("id",user.id).maybeSingle();
 if(profile?.status==="APPROVED")redirect("/home");
 const status=profile?.status==="PENDING"?"pending":profile?.status==="REJECTED"?"rejected":"suspended";
 redirect("/login?status="+status);
}
export async function signOut(){const supabase=await createClient();await supabase.auth.signOut();redirect("/login");}
