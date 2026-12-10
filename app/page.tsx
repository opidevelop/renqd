import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, Heart, ListChecks, Plus, Sparkles, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const examples = [
  { rank: "01", name: "Pokémon che non dimenticherò", meta: "Il mio mondo Pokémon", tone: "lavender", mark: "✳" },
  { rank: "02", name: "Album per ogni stagione", meta: "La mia collezione musicale", tone: "peach", mark: "♫" },
  { rank: "03", name: "Film da vedere almeno una volta", meta: "La lista infinita", tone: "mint", mark: "▣" },
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/home");

  return (
    <main className="landing-reimagined">
      <header className="lr-header">
        <Link className="lr-brand" href="/" aria-label="Renqd home">
          <img src="/brand/renqd-logo.svg" alt="Renqd" />
          <span>Io Amo le Liste!</span>
        </Link>
        <nav aria-label="Navigazione principale">
          <Link className="lr-login" href="/login">Accedi</Link>
          <Link className="lr-signup" href="/register">Crea il tuo spazio <ArrowUpRight size={16} /></Link>
        </nav>
      </header>

      <section className="lr-hero">
        <div className="lr-hero-copy">
          <span className="lr-kicker"><i /> IL POSTO GIUSTO PER OGNI TUA PASSIONE</span>
          <h1>Le cose che ami,<br /><em>una lista alla volta.</em></h1>
          <p>Raccogli i tuoi preferiti, crea classifiche con le tue regole e condividi il tuo modo di vedere le cose. Qui ogni lista parla di te.</p>
          <div className="lr-actions">
            <Link href="/register" className="lr-primary">Inizia gratis <ArrowRight size={17} /></Link>
            <Link href="#come-funziona" className="lr-text-link">Scopri Renqd <ArrowDownRight size={16} /></Link>
          </div>
          <div classNam...[truncated]