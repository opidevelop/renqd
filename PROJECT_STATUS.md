# Renqd — Stato del progetto

> Snapshot documentale: 10 dicembre 2026.
> Repository: https://github.com/opidevelop/renqd
> Branch di riferimento: `main`
> Commit base di questo aggiornamento: `a0175b3` (`main`).
> Ultimo deployment Production verificato prima di questo aggiornamento: `0b9a305` (`renqd.app`).

## 1. Sintesi

Renqd è una piattaforma web costruita con Next.js App Router, React, TypeScript, Supabase e Vercel. Il prodotto integra funzionalità di ranking, cataloghi, esperienze tematiche, strumenti musicali e aree social/amministrative.

Questo documento fotografa le informazioni disponibili nel repository e nelle verifiche documentate. Non sostituisce controlli live: quando un dato non è stato verificato durante questo aggiornamento viene indicato come storico o da verificare.

## 2. Stack e infrastruttura

| Area | Tecnologia / servizio |
|---|---|
| Applicazione | Next.js App Router, React, TypeScript |
| Database e backend | Supabase: PostgreSQL, Auth, Storage, RPC, Edge Functions |
| Hosting | Vercel |
| Repository | GitHub: `opidevelop/renqd` |
| Cataloghi esterni | Integrazioni musicali e cataloghi tematici, tra cui Spotify, iTunes/MusicBrainz, IGDB e TMDB dove previsti |
| Email | Supabase Auth e integrazione applicativa prevista tramite Resend |
| CAPTCHA | Cloudflare Turnstile |

Le credenziali e i valori segreti non devono essere riportati nella documentazione.

## 3. Aree funzionali presenti nel progetto

Le seguenti aree risultano documentate nel repository. La presenza del codice non equivale automaticamente a collaudo funzionale completo.

### Piattaforma Renq
- Creazione, completamento e modifica di ranking.
- Modalità e flussi di ranking, inclusi Classic, Battle, Speed e altre esperienze dedicate.
- Profili, collezioni, libreria personale, copertine e cataloghi.
- Reveal, medaglie, cronologia e gestione dei contenuti.
- Funzioni social, attività, commenti, reazioni e messaggistica secondo le implementazioni presenti.

### Amministrazione ...[truncated]