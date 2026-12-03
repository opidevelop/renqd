# Renqd â€” Stato dell'arte

> **Documento operativo:** aggiornare questo file dopo ogni gruppo significativo di modifiche.
>
> Per le decisioni vincolanti consultare prima `PROJECT_DECISIONS.md`. Se questo documento descrive uno stato tecnico che contraddice una decisione, prevale `PROJECT_DECISIONS.md`.
>
> **Aggiornato:** 2 dicembre 2026
> **Repository:** https://github.com/opidevelop/renqd
> **Branch operativo:** `main`
> **Ultimo commit applicativo analizzato su main:** `7d0b64fce17f947a56b2ff082695b76ae37a995b`

## 1. Sintesi esecutiva

- Il progetto Ã¨ sviluppato con Next.js App Router, React, TypeScript strict, Supabase e Vercel.
- Il lavoro viene svolto esclusivamente su `main`.
- Renqd Ã¨ una piattaforma chiusa: le pagine e i contenuti interni richiedono autenticazione e approvazione quando prevista.
- Le fasi di amministrazione, lifecycle dei dati, motore Renq e profilo/cataloghi/collezioni hanno ricevuto implementazioni sostanziali. La verifica funzionale end-to-end complessiva Ã¨ ancora da eseguire.
- Verifiche locali aggiornate al 23 novembre: TypeScript, ESLint e Production Build superati sul commit pubblicato e ripetuti dopo l'hardening della cancellazione account. ESLint mantiene warning preesistenti non bloccanti; la Edge Function Ã¨ stata verificata anche con `deno check`.
- **Produzione Vercel:** `renqd.app` Ã¨ associato al deployment Production `READY` del commit `162f3749f65ebc55f2ac32c13db083f9af0c1be6` (23 novembre 2026). Non Ã¨ stato creato un ulterio¶»§q«^