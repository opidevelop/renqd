import Image from "next/image";
import Link from "next/link";

export function AuthPageLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-v4">
      <aside className="auth-v4-aside">
        <Link href="/" aria-label="Torna alla home Renqd">
          <Image src="/brand/renqd-logo.svg" width={132} height={50} alt="Renqd" priority />
        </Link>
        <p>Classifiche, giochi e passioni da condividere.</p>
        <span>Renqd</span>
      </aside>
      <section className="auth-v4-panel">
        <Link className="auth-v4-mobile-brand" href="/" aria-label="Torna alla home Renqd">
          <Image src="/brand/renqd-logo.svg" width={122} height={46} alt="Renqd" priority />
        </Link>
        <div className="auth-card">{children}</div>
      </section>
    </main>
  );
}
