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
          <div className="lr-reassurance"><span><Check size={14} /> Le tue regole</span><span><Check size={14} /> Le tue passioni</span><span><Check size={14} /> La tua community</span></div>
        </div>

        <div className="lr-visual" aria-label="Esempi di liste personali">
          <div className="lr-visual-note lr-note-top"><Heart size={15} fill="currentColor" /> Tutto quello che ami</div>
          <div className="lr-list-card">
            <div className="lr-card-head"><span>IL MIO SPAZIO</span><span className="lr-card-dots">•••</span></div>
            <div className="lr-card-title"><div><small>UNA LISTA PERSONALE</small><h2>Le mie ossessioni.</h2></div><span className="lr-card-spark"><Sparkles size={19} /></span></div>
            <div className="lr-list-rows">
              {examples.map((item) => <div className="lr-list-row" key={item.rank}>
                <span className="lr-rank">{item.rank}</span><span className={"lr-list-mark " + item.tone}>{item.mark}</span>
                <span className="lr-list-copy"><strong>{item.name}</strong><small>{item.meta}</small></span><ArrowUpRight size={16} />
              </div>)}
            </div>
            <div className="lr-card-foot"><span>3 LISTE IN EVIDENZA</span><span>CREATE YOUR OWN</span></div>
          </div>
          <div className="lr-visual-note lr-note-bottom"><ListChecks size={16} /> Fatte a modo tuo</div>
          <span className="lr-orbit lr-orbit-one" /><span className="lr-orbit lr-orbit-two" />
        </div>
      </section>

      <section className="lr-manifesto" id="come-funziona">
        <div><span className="lr-section-kicker">NON È SOLO METTERE IN ORDINE</span><h2>È dare un posto<br /><em>a ciò che ti piace.</em></h2></div>
        <p>Una lista può raccontare una passione, accendere una discussione o farti scoprire qualcosa di nuovo. Renqd ti dà gli strumenti per creare il tuo spazio e renderlo tuo.</p>
      </section>

      <section className="lr-pillars">
        <article><span className="lr-pillar-icon"><Plus size={21} /></span><small>01 / CREA</small><h3>Parti da un&apos;idea.</h3><p>Scegli una categoria, aggiungi i tuoi elementi e costruisci una classifica che rispecchia davvero i tuoi gusti.</p></article>
        <article><span className="lr-pillar-icon"><Users size={21} /></span><small>02 / CONFRONTA</small><h3>Scopri altri punti di vista.</h3><p>Invita gli amici, mettete a confronto le vostre scelte e trovate nuove passioni da condividere.</p></article>
        <article><span className="lr-pillar-icon"><Heart size={21} /></span><small>03 / CONDIVIDI</small><h3>Le liste sono più belle insieme.</h3><p>Conserva le tue classifiche e porta le conversazioni fuori da Renqd, con chi vuoi.</p></article>
      </section>

      <section className="lr-bottom-cta">
        <span className="lr-section-kicker">IL TUO SPAZIO TI ASPETTA</span>
        <h2>Hai già in mente<br /><em>la prima lista?</em></h2>
        <p>Comincia da quello che ami. Al resto pensiamo insieme.</p>
        <Link href="/register" className="lr-primary">Crea il tuo account <ArrowRight size={17} /></Link>
      </section>

      <footer className="lr-footer">
        <Link className="lr-footer-brand" href="/">renqd<span>.</span></Link>
        <span>Io Amo le Liste!</span>
        <div><Link href="/login">Accedi</Link><Link href="/register">Registrati</Link></div>
      </footer>
    </main>
  );
}
