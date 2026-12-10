import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

const worlds = [
  { name: "Renqd", className: "landing-v4-world-renqd", image: "/brand/renqd-logo.svg" },
  { name: "Pokémon", className: "landing-v4-world-pokemon", image: "/images/banners/pokemon/pokemon_2.webp" },
  { name: "Drag Race", className: "landing-v4-world-drag", image: "/images/banners/drag-race/dragrace_3.webp" },
  { name: "Soundcheck", className: "landing-v4-world-sound", image: "/images/banners/soundcheck/soundcheck-art.svg" },
];

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/home");

  return (
    <main className="landing-v4">
      <header className="landing-v4-header">
        <Link className="landing-v4-logo" href="/" aria-label="Renqd home">
          <Image src="/brand/renqd-logo.svg" width={132} height={50} alt="Renqd" priority />
        </Link>
        <nav className="landing-v4-nav" aria-label="Account">
          <Link href="/login">Accedi</Link>
          <Link className="landing-v4-register" href="/register">Registrati <ArrowUpRight size={16} /></Link>
        </nav>
      </header>
      <section className="landing-v4-main">
        <div className="landing-v4-copy">
          <h1>Classifiche per le cose che ami.</h1>
          <p>Crea una classifica, scegli i tuoi criteri e condividi le tue scelte.</p>
          <Link className="landing-v4-action" href="/register">Crea un account <ArrowUpRight size={17} /></Link>
        </div>
        <div className="landing-v4-worlds" aria-label="I mondi Renqd">
          {worlds.map((world) => (
            <article className={`landing-v4-world ${world.className}`} key={world.name}>
              <Image src={world.image} alt="" fill sizes="(max-width: 700px) 46vw, 36vw" />
              <strong>{world.name}</strong>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
