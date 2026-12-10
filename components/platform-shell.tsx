"use client";

import { useEffect, useRef, useState } from "react";
import { BannerArtProvider, type BannerArtSettings } from "@/components/banner-art-editor";
import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";
import { usePathname } from "next/navigation";
import { RenqdWheel } from "@/components/renqd-wheel";
import { House, Compass, Inbox, Plus, UserRound, FileText, LogOut, Trophy, ChevronDown, ShieldCheck, Gamepad2, Crown, Music2 } from "lucide-react";
import { NotificationMenu } from "@/components/notification-menu";

const nav = [
  { href: "/home", label: "Home", icon: House }, { href: "/explore", label: "Scopri", icon: Compass },
  { href: "/create", label: "Crea", icon: Plus }, { href: "/rankings", label: "Renq", icon: Trophy },
  { href: "/pokemon", label: "Pokémon", icon: Gamepad2 }, { href: "/soundcheck", label: "Soundcheck", icon: Music2 },
  { href: "/drag-race", label: "Drag Race", icon: Crown }, { href: "/notes", label: "Appunti", icon: FileText },
  { href: "/inbox", label: "Attività", icon: Inbox }, { href: "/profile", label: "Profilo", icon: UserRound },
];
const mobileNav = [nav[0], nav[1], nav[8], nav[9]];
const worldNav = [nav[2], nav[4], nav[6], nav[5]];

export function PlatformShell({ children, avatarUrl, avatarPosition = { x: 50, y: 50 }, avatarZoom = 100, initialBannerSettings, displayName, username, role, userId }: {
  children: React.ReactNode; avatarUrl: string | null; avatarPosition?: { x: number; y: number }; avatarZoom?: number;
  initialBannerSettings: BannerArtSettings; displayName: string; username: string; role: string; userId: string;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileWorldsOpen, setMobileWorldsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isStaff = role === "OWNER" || role === "ADMIN" || role === "MODERATOR";
  const groups = [
    { label: "PRINCIPALE", items: nav.slice(0, 4) },
    { label: "I TUOI MONDI", items: nav.slice(4, 7) },
    { label: "SPAZIO PERSONALE", items: nav.slice(7, 10) },
    ...(isStaff ? [{ label: "GESTIONE", items: [{ href: "/admin", label: "Dashboard", icon: ShieldCheck }] }] : []),
  ];
  const active = (href: string) => pathname === href || (href !== "/home" && pathname.startsWith(href + "/")) || (href === "/rankings" && (pathname.startsWith("/r/") || pathname.startsWith("/renq/")));

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: PointerEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [menuOpen]);

  useEffect(() => {
    if (!mobileWorldsOpen) return;
    const close = (event: PointerEvent) => { if (!(event.target as Element).closest(".renqd-mobile-dock")) setMobileWorldsOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileWorldsOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, [mobileWorldsOpen]);

  return <BannerArtProvider canEdit={role === "OWNER" || role === "ADMIN"} initialSettings={initialBannerSettings}>
    <div className="platform-frame">
      <aside className="platform-sidebar">
        <Link className="platform-sidebar-brand" href="/home" aria-label="Renqd Home"><img src="/brand/renqd-logo.svg" alt="Renqd" /></Link>
        <nav className="platform-nav" aria-label="Navigazione principale">{groups.map(group => <div className="platform-nav-group" key={group.label}>
          <span className="platform-nav-label">{group.label}</span>{group.items.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={`platform-nav-link ${active(href) ? "is-active" : ""} ${href === "/create" ? "nav-create" : ""}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></Link>)}
        </div>)}</nav>
        <div className="platform-sidebar-foot"><span className="sidebar-avatar">{avatarUrl ? <img src={avatarUrl} alt="" style={{ objectPosition: `${avatarPosition.x}% ${avatarPosition.y}%`, transform: `scale(${avatarZoom / 100})` }} /> : (displayName || username).slice(0, 1).toUpperCase()}</span><span className="sidebar-account-copy"><strong>{displayName || username}</strong><small>@{username}</small></span><Link href="/profile" aria-label="Apri il profilo"><UserRound size={17} /></Link></div>
      </aside>
      <div className="platform-main">
        <header className="platform-topbar"><Link className="platform-header-logo" href="/home" aria-label="Renqd Home"><img src="/brand/renqd-logo.svg" alt="Renqd" /></Link><span className="topbar-context">{nav.find(item => active(item.href))?.label || "Renqd"}</span>
          <div className="topbar-profile-menu" ref={menuRef}><NotificationMenu userId={userId} /><button type="button" className="topbar-avatar" aria-label="Apri menu profilo" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => { setMenuOpen(value => !value); setMobileWorldsOpen(false); }}>{avatarUrl ? <span className="topbar-avatar-image"><img src={avatarUrl} alt="" style={{ objectPosition: `${avatarPosition.x}% ${avatarPosition.y}%`, transform: `scale(${avatarZoom / 100})` }} /></span> : <span>{(displayName || username).slice(0, 1).toUpperCase()}</span>}<ChevronDown size={13} /></button>
            {menuOpen && <div className="topbar-dropdown" role="menu"><div className="topbar-dropdown-identity"><strong>{displayName || username}</strong><small>@{username}</small></div><Link role="menuitem" href="/profile" onClick={() => setMenuOpen(false)}><UserRound size={16} /> Profilo</Link>{isStaff && <Link role="menuitem" href="/admin" onClick={() => setMenuOpen(false)}><ShieldCheck size={16} /> Dashboard</Link>}<Link role="menuitem" href="/soundcheck" onClick={() => setMenuOpen(false)}><Music2 size={16} /> Soundcheck</Link><Link role="menuitem" href="/rankings" onClick={() => setMenuOpen(false)}><Trophy size={16} /> Renq</Link><Link role="menuitem" href="/notes" className="topbar-mobile-only" onClick={() => setMenuOpen(false)}><FileText size={16} /> Appunti</Link><Link role="menuitem" href="/inbox" onClick={() => setMenuOpen(false)}><Inbox size={16} /> Messaggi</Link><form action={signOut}><button role="menuitem" type="submit"><LogOut size={16} /> Logout</button></form></div>}
          </div>
        </header>
        <main className="platform-content">{children}</main>
      </div>
      <div className={`renqd-mobile-dock ${mobileWorldsOpen ? "is-expanded" : ""}`}>
        <div className="renqd-mobile-world-panel" id="renqd-mobile-world-panel" aria-hidden={!mobileWorldsOpen}><div className="renqd-mobile-world-grid">{worldNav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} tabIndex={mobileWorldsOpen ? 0 : -1} className="renqd-mobile-world-item" onClick={() => setMobileWorldsOpen(false)}><Icon size={19} /><strong>{label}</strong></Link>)}</div></div>
        <nav className="platform-mobile-nav" aria-label="Navigazione mobile">{mobileNav.slice(0, 2).map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-label={label} aria-current={active(href) ? "page" : undefined} className={`mobile-nav-link ${active(href) ? "is-active" : ""}`}><Icon size={21} /></Link>)}<button type="button" className={`mobile-nav-link mobile-worlds-trigger ${mobileWorldsOpen ? "is-open" : ""}`} aria-label={mobileWorldsOpen ? "Chiudi i mondi" : "Apri i mondi"} aria-expanded={mobileWorldsOpen} aria-controls="renqd-mobile-world-panel" onClick={() => setMobileWorldsOpen(value => !value)}><Plus size={25} /></button>{mobileNav.slice(2).map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-label={label} aria-current={active(href) ? "page" : undefined} className={`mobile-nav-link ${active(href) ? "is-active" : ""}`}><Icon size={21} /></Link>)}</nav>
      </div>
      <RenqdWheel />
    </div>
  </BannerArtProvider>;
}
